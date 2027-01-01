"""Fine-tunes or trains a model with MLX on Apple Silicon. Config: a JSON file."""
import json
import os
import time

import mlx.core as mx
import mlx.nn as nn
import mlx.optimizers as optim
from mlx.utils import tree_flatten, tree_unflatten
from mlx_lm.tuner.trainer import default_loss

from anylm_ml import data, events
from anylm_ml.mlx_model import build, hf_tokenizer, save_adapter, save_full, trainable_count
from anylm_ml.schedule import learning_rate


def save(model, tokenizer, config, optimizer, cfg, folder, step):
    if cfg["method"] in ("full", "scratch"):
        save_full(model, tokenizer, config, folder)
    else:
        save_adapter(model, cfg, folder)
    mx.save_safetensors(os.path.join(folder, "optimizer.safetensors"), dict(tree_flatten(optimizer.state)))
    with open(os.path.join(folder, "state.json"), "w") as f:
        json.dump({"step": step}, f)


def resume(model, optimizer, folder) -> int:
    weights = "model.safetensors" if os.path.exists(os.path.join(folder, "model.safetensors")) else "adapters.safetensors"
    model.load_weights(list(mx.load(os.path.join(folder, weights)).items()), strict=False)
    optimizer.state = tree_unflatten(list(mx.load(os.path.join(folder, "optimizer.safetensors")).items()))
    with open(os.path.join(folder, "state.json")) as f:
        return int(json.load(f)["step"])


def validate(model, encoded, cfg) -> float:
    total, count = 0.0, 0
    batch_size = min(cfg["batch_size"], len(encoded))
    for i, (rows, spans) in enumerate(data.batches(encoded, batch_size, cfg["max_seq_length"], 0, False)):
        if i >= cfg.get("val_batches", 25):
            break
        loss, toks = default_loss(model, mx.array(rows), mx.array(spans))
        mx.eval(loss, toks)
        total += loss.item() * toks.item()
        count += toks.item()
    return total / max(count, 1)


def main():
    cfg = events.read_config()
    events.watch_for_stop()
    mx.random.seed(cfg.get("seed", 0))
    model, tokenizer, config = build(cfg)
    hf = hf_tokenizer(tokenizer)
    train = data.encode_all(data.read_split(cfg["data_dir"], "train"), hf, cfg.get("mask_prompt", True))
    valid = data.encode_all(data.read_split(cfg["data_dir"], "valid"), hf, cfg.get("mask_prompt", True))
    optimizer = optim.AdamW(learning_rate=cfg["learning_rate"], weight_decay=cfg.get("weight_decay", 0.0))
    out, total = cfg["out_dir"], int(cfg["iters"])
    step = resume(model, optimizer, cfg["resume"]) if cfg.get("resume") else 0
    trainable, params = trainable_count(model)
    events.emit("start", total=total, step=step, trainable=trainable, parameters=params,
                examples=len(train), tokens=data.count_tokens(train), device=f"MLX {mx.default_device()}")
    loss_and_grad = nn.value_and_grad(model, default_loss)
    accum = max(1, int(cfg.get("grad_accum", 1)))
    every, report = int(cfg.get("eval_every", 50)), int(cfg.get("report_every", 5))
    grads, losses, toks_seen, tic = None, [], 0, time.perf_counter()
    model.train()
    for rows, spans in data.batches(train, cfg["batch_size"], cfg["max_seq_length"], cfg.get("seed", 0) + step, True):
        if step >= total or events.stop_asked():
            break
        (loss, toks), g = loss_and_grad(model, mx.array(rows), mx.array(spans))
        grads = g if grads is None else tree_unflatten([(k, a + b) for (k, a), (_, b) in zip(tree_flatten(grads), tree_flatten(g))])
        mx.eval(loss, toks, grads)
        losses.append(loss.item())
        toks_seen += toks.item()
        if len(losses) % accum:
            continue
        optimizer.learning_rate = learning_rate(step, total, cfg["learning_rate"], cfg.get("warmup", 0), cfg.get("schedule", "constant"))
        optimizer.update(model, tree_unflatten([(k, v / accum) for k, v in tree_flatten(grads)]))
        mx.eval(model.parameters(), optimizer.state)
        grads, step = None, step + 1
        if step % report == 0 or step == total:
            spent = time.perf_counter() - tic
            events.emit("metric", step=step, loss=sum(losses) / len(losses), lr=float(optimizer.learning_rate),
                        tokens_per_second=toks_seen / max(spent, 1e-9), peak_memory_gb=mx.get_peak_memory() / 1e9)
            losses, toks_seen, tic = [], 0, time.perf_counter()
        if valid and (step % every == 0 or step == total):
            events.emit("val", step=step, val_loss=validate(model, valid, cfg))
            model.train()
        if step % int(cfg.get("save_every", 100)) == 0 and step < total:
            folder = os.path.join(out, "checkpoints", f"step-{step:06d}")
            save(model, tokenizer, config, optimizer, cfg, folder, step)
            events.emit("checkpoint", step=step, path=folder)
    final = os.path.join(out, "checkpoints", f"step-{step:06d}")
    save(model, tokenizer, config, optimizer, cfg, final, step)
    events.emit("checkpoint", step=step, path=final)
    if step < total:
        events.emit("stopped", step=step, path=final)
        return
    result = os.path.join(out, "model" if cfg["method"] in ("full", "scratch") else "adapter")
    save(model, tokenizer, config, optimizer, cfg, result, step)
    events.emit("done", step=step, path=result)


if __name__ == "__main__":
    events.run(main)
