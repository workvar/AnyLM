"""Folds an adapter into its base model and writes a standard safetensors folder."""
import os
from pathlib import Path

from mlx_lm.utils import save

from anylm_ml import events
from anylm_ml.mlx_model import fuse, load_trained


def main():
    cfg = events.read_config()
    events.emit("start", total=1)
    model, tokenizer, config = load_trained(cfg["model"], cfg.get("adapter"))
    fuse(model)
    config.pop("quantization", None)
    config.pop("quantization_config", None)
    save(Path(cfg["out"]), cfg["model"], model, tokenizer, config, donate_model=False)
    events.emit("done", path=os.path.abspath(cfg["out"]))


if __name__ == "__main__":
    events.run(main)
