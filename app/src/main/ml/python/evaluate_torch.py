"""Scores a model on a dataset split with PyTorch: loss, perplexity and sample replies."""
import math

import torch

from anylm_ml import data, events
from anylm_ml.samples import overlap, prompt_and_reference, shown_prompt
from anylm_ml.torch_loss import average_loss
from anylm_ml.torch_model import device, load_trained


@torch.no_grad()
def reply_to(model, tokenizer, messages, text, max_tokens, where) -> str:
    if messages is None or not getattr(tokenizer, "chat_template", None):
        prompt = text if messages is None else messages[-1]["content"]
        ids = tokenizer(prompt, return_tensors="pt").input_ids
    else:
        ids = tokenizer.apply_chat_template(messages, add_generation_prompt=True, return_tensors="pt", return_dict=True)["input_ids"]
    ids = ids.to(where)
    out = model.generate(input_ids=ids, attention_mask=torch.ones_like(ids), max_new_tokens=max_tokens, do_sample=False,
                         pad_token_id=tokenizer.pad_token_id or tokenizer.eos_token_id)
    return tokenizer.decode(out[0, ids.shape[1]:], skip_special_tokens=True)


def main():
    cfg = events.read_config()
    where = device()
    model, tokenizer = load_trained(cfg["model"], cfg.get("adapter"))
    examples = data.read_split(cfg["data_dir"], cfg.get("split", "test"))
    if not examples:
        raise ValueError(f"the dataset has no {cfg.get('split', 'test')} split")
    events.emit("start", total=min(len(examples), cfg.get("samples", 8)))
    encoded = data.encode_all(examples, tokenizer, True)
    loss, tokens = average_loss(model, encoded, cfg.get("batch_size", 4), cfg.get("max_seq_length", 2048), where)
    samples = []
    for i, example in enumerate(examples[: cfg.get("samples", 8)]):
        messages, text, reference = prompt_and_reference(example)
        reply = reply_to(model, tokenizer, messages, text, cfg.get("max_tokens", 200), where)
        samples.append({"prompt": shown_prompt(messages, text), "reference": reference, "reply": reply, "overlap": overlap(reply, reference)})
        events.emit("progress", done=i + 1)
    events.emit("result", loss=loss, perplexity=math.exp(min(loss, 50)), tokens=tokens, samples=samples)


if __name__ == "__main__":
    events.run(main)
