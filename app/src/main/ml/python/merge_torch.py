"""Folds an adapter into its base model and writes a standard safetensors folder."""
import os

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

from anylm_ml import events


def main():
    cfg = events.read_config()
    events.emit("start", total=1)
    # Merge in full precision on the CPU, so the result does not lose accuracy.
    model = AutoModelForCausalLM.from_pretrained(cfg["model"], dtype=torch.float16 if cfg.get("half") else torch.float32)
    tokenizer = AutoTokenizer.from_pretrained(cfg.get("adapter") or cfg["model"])
    if cfg.get("adapter"):
        from peft import PeftModel

        model = PeftModel.from_pretrained(model, cfg["adapter"]).merge_and_unload()
    model.save_pretrained(cfg["out"], safe_serialization=True)
    tokenizer.save_pretrained(cfg["out"])
    events.emit("done", path=os.path.abspath(cfg["out"]))


if __name__ == "__main__":
    events.run(main)
