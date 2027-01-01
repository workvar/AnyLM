"""Fine-tunes or trains a model with PyTorch (NVIDIA, Apple MPS or CPU)."""
import json
import os
import time

import torch

from anylm_ml import data, events
from anylm_ml.schedule import learning_rate
from anylm_ml.torch_loss import average_loss, batch_loss
from anylm_ml.torch_model import build, device, save, trainable_count


def checkpoint(model, tokenizer, optimizer, folder, step):
    save(model, tokenizer, folder)
    torch.save(optimizer.state_dict(), os.path.join(folder, "optimizer.pt"))
    with open(os.path.join(folder, "state.json"), "w") as f:
        json.dump({"step": step}, f)


def resume(model, optimizer, folder) -> int:
    from safetensors.torch import load_file

    name = "adapter_model.safetensors" if os.path.exists(os.path.join(folder, "adapter_model.safetensors")) else "model.safetensors"
    weights = load_file(os.path.join(folder, name))
    if name.startswith("adapter"):
        from peft import set_peft_model_state_dict

        set_peft_model_state_dict(model, weights)
    else:
        model.load_state_dict(weights, strict=False)
    optimizer.load_state_dict(torch.load(os.path.join(folder, "optimizer.pt"), weights_only=True))
    with open(os.path.join(folder, "state.json")) as f:
        return int(json.load(f)["step"])


def main():
    cfg = events.read_config()
    events.watch_for_stop()
    torch.manual_seed(cfg.get("seed", 0))
    where = device()
    model, tokenizer = build(cfg)
    train = data.encode_all(data.read_split(cfg["data_dir"], "train"), tokenizer, cfg.get("mask_prompt", True))
    valid = data.encode_all(data.read_split(cfg["data_dir"], "valid"), tokenizer, cfg.get("mask_prompt", True))
    params = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(params, lr=cfg["learning_rate"], weight_decay=cfg.get("weight_decay", 0.0))
    out, total, max_len = cfg["out_dir"], int(cfg["iters"]), cfg["max_seq_length"]
    step = resume(model, optimizer, cfg["resume"]) if cfg.get("resume") else 0
    trainable, count = trainable_count(model)
    events.emit("start", total=total, step=step, trainable=trainable, parameters=count,
                examples=len(train), tokens=data.count_tokens(train), device=f"PyTorch {where}")
    accum = max(1, int(cfg.get("grad_accum", 1)))
    every, report = int(cfg.get("eval_every", 50)), int(cfg.get("report_every", 5))
    losses, seen, tic, micro = [], 0, time.perf_counter(), 0
    model.train()
    for rows, spans in data.batches(train, cfg["batch_size"], max_len, cfg.get("seed", 0) + step, True):
        if step >= total or events.stop_asked():
            break
        loss, tokens = batch_loss(model, rows, spans, where)
        (loss / accum).backward()
        losses.append(loss.item())
        seen, micro = seen + tokens, micro + 1
        if micro % accum:
            continue
        for group in optimizer.param_groups:
            group["lr"] = learning_rate(step, total, cfg["learning_rate"], cfg.get("warmup", 0), cfg.get("schedule", "constant"))
        torch.nn.utils.clip_grad_norm_(params, 1.0)
        optimizer.step()
        optimizer.zero_grad(set_to_none=True)
        step += 1
        if step % report == 0 or step == total:
            memory = torch.cuda.max_memory_allocated() / 1e9 if where == "cuda" else None
            events.emit("metric", step=step, loss=sum(losses) / len(losses), lr=optimizer.param_groups[0]["lr"],
                        tokens_per_second=seen / max(time.perf_counter() - tic, 1e-9), peak_memory_gb=memory)
            losses, seen, tic = [], 0, time.perf_counter()
        if valid and (step % every == 0 or step == total):
            model.eval()
            events.emit("val", step=step, val_loss=average_loss(model, valid, cfg["batch_size"], max_len, where, cfg.get("val_batches", 25))[0])
            model.train()
        if step % int(cfg.get("save_every", 100)) == 0 and step < total:
            folder = os.path.join(out, "checkpoints", f"step-{step:06d}")
            checkpoint(model, tokenizer, optimizer, folder, step)
            events.emit("checkpoint", step=step, path=folder)
    final = os.path.join(out, "checkpoints", f"step-{step:06d}")
    checkpoint(model, tokenizer, optimizer, final, step)
    events.emit("checkpoint", step=step, path=final)
    if step < total:
        events.emit("stopped", step=step, path=final)
        return
    result = os.path.join(out, "model" if cfg["method"] in ("full", "scratch") else "adapter")
    checkpoint(model, tokenizer, optimizer, result, step)
    events.emit("done", step=step, path=result)


if __name__ == "__main__":
    events.run(main)
