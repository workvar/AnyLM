"""Streams one reply from a trained model with MLX, for trying it out."""
from mlx_lm import stream_generate
from mlx_lm.sample_utils import make_sampler

from anylm_ml import events
from anylm_ml.mlx_model import hf_tokenizer, load_trained


def main():
    cfg = events.read_config()
    model, tokenizer, _ = load_trained(cfg["model"], cfg.get("adapter"))
    hf = hf_tokenizer(tokenizer)
    if getattr(hf, "chat_template", None):
        prompt = hf.apply_chat_template(cfg["messages"], add_generation_prompt=True, tokenize=False)
    else:
        prompt = cfg["messages"][-1]["content"]
    sampler = make_sampler(temp=float(cfg.get("temperature", 0.7)))
    events.emit("start", total=cfg.get("max_tokens", 300))
    for piece in stream_generate(model, tokenizer, prompt, max_tokens=cfg.get("max_tokens", 300), sampler=sampler):
        events.emit("token", text=piece.text)
    events.emit("done")


if __name__ == "__main__":
    events.run(main)
