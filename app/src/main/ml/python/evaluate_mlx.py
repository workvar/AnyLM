"""Scores a model on a dataset split with MLX: loss, perplexity and sample replies."""
import math

import mlx.core as mx
from mlx_lm import generate
from mlx_lm.tuner.trainer import default_loss

from anylm_ml import data, events
from anylm_ml.mlx_model import hf_tokenizer, load_trained
from anylm_ml.samples import overlap, prompt_and_reference, shown_prompt


def average_loss(model, encoded, cfg) -> tuple:
    total, count = 0.0, 0
    size = max(1, min(cfg.get("batch_size", 4), len(encoded)))
    for rows, spans in data.batches(encoded, size, cfg.get("max_seq_length", 2048), 0, False):
        loss, toks = default_loss(model, mx.array(rows), mx.array(spans))
        mx.eval(loss, toks)
        total, count = total + loss.item() * toks.item(), count + toks.item()
    return total / max(count, 1), int(count)


def main():
    cfg = events.read_config()
    model, tokenizer, _ = load_trained(cfg["model"], cfg.get("adapter"))
    hf = hf_tokenizer(tokenizer)
    examples = data.read_split(cfg["data_dir"], cfg.get("split", "test"))
    if not examples:
        raise ValueError(f"the dataset has no {cfg.get('split', 'test')} split")
    events.emit("start", total=min(len(examples), cfg.get("samples", 8)))
    loss, tokens = average_loss(model, data.encode_all(examples, hf, True), cfg)
    samples = []
    for i, example in enumerate(examples[: cfg.get("samples", 8)]):
        messages, text, reference = prompt_and_reference(example)
        prompt = text if messages is None else hf.apply_chat_template(messages, add_generation_prompt=True, tokenize=False)
        reply = generate(model, tokenizer, prompt=prompt, max_tokens=cfg.get("max_tokens", 200))
        samples.append({"prompt": shown_prompt(messages, text), "reference": reference, "reply": reply, "overlap": overlap(reply, reference)})
        events.emit("progress", done=i + 1)
    events.emit("result", loss=loss, perplexity=math.exp(min(loss, 50)), tokens=tokens, samples=samples)


if __name__ == "__main__":
    events.run(main)
