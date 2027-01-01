"""Builds the model to train or use with MLX, with or without adapters."""
import json
import os
from pathlib import Path

import mlx.core as mx
import mlx.nn as nn
from mlx.utils import tree_flatten
from mlx_lm.tuner.utils import linear_to_lora_layers
from mlx_lm.utils import _get_classes, load, load_config, load_tokenizer, quantize_model

from .scratch import scratch_config

ADAPTER_FILE = "adapters.safetensors"


def hf_tokenizer(tokenizer):
    return getattr(tokenizer, "_tokenizer", tokenizer)


def _from_scratch(cfg: dict):
    base = Path(cfg["base"])
    config = scratch_config(load_config(base), cfg.get("scratch_size", "tiny"), cfg["max_seq_length"])
    model_class, args_class = _get_classes(config=config)
    model = model_class(args_class.from_dict(config))
    mx.eval(model.parameters())
    return model, load_tokenizer(base), config


def lora_settings(cfg: dict) -> dict:
    rank = int(cfg.get("lora_rank", 8))
    return {"rank": rank, "scale": float(cfg.get("lora_alpha", 16)) / rank, "dropout": float(cfg.get("lora_dropout", 0.0))}


def build(cfg: dict):
    """The model ready to train, its tokenizer and config, per the method."""
    method = cfg["method"]
    if method == "scratch":
        return _from_scratch(cfg)
    model, tokenizer, config = load(cfg["base"], return_config=True)
    if method == "qlora" and "quantization" not in config:
        model, config = quantize_model(model, config, 64, 4)
    model.freeze()
    if method == "full":
        model.unfreeze()
    else:
        linear_to_lora_layers(model, int(cfg.get("num_layers", 16)), lora_settings(cfg), use_dora=method == "dora")
    return model, tokenizer, config


def trainable_count(model) -> tuple:
    count = lambda params: sum(v.size for _, v in tree_flatten(params))
    return count(model.trainable_parameters()), count(model.parameters())


def save_adapter(model, cfg: dict, folder: str) -> None:
    os.makedirs(folder, exist_ok=True)
    mx.save_safetensors(os.path.join(folder, ADAPTER_FILE), dict(tree_flatten(model.trainable_parameters())))
    meta = {
        "fine_tune_type": "dora" if cfg["method"] == "dora" else "lora",
        "num_layers": int(cfg.get("num_layers", 16)),
        "lora_parameters": lora_settings(cfg),
        "quantized_base": cfg["method"] == "qlora",
        "base": cfg["base"],
    }
    with open(os.path.join(folder, "adapter_config.json"), "w") as f:
        json.dump(meta, f, indent=2)


def save_full(model, tokenizer, config: dict, folder: str) -> None:
    from mlx_lm.utils import save_config, save_model

    os.makedirs(folder, exist_ok=True)
    save_model(Path(folder), model, donate_model=False)
    save_config(config, config_path=Path(folder) / "config.json")
    hf_tokenizer(tokenizer).save_pretrained(folder)


def load_trained(base: str, adapter: str | None):
    """A base model with a finished adapter on it, for testing or merging."""
    model, tokenizer, config = load(base, return_config=True)
    if adapter:
        with open(os.path.join(adapter, "adapter_config.json")) as f:
            meta = json.load(f)
        if meta.get("quantized_base") and "quantization" not in config:
            model, config = quantize_model(model, config, 64, 4)
        model.freeze()
        linear_to_lora_layers(model, meta["num_layers"], meta["lora_parameters"], use_dora=meta["fine_tune_type"] == "dora")
        model.load_weights(list(mx.load(os.path.join(adapter, ADAPTER_FILE)).items()), strict=False)
    model.eval()
    return model, tokenizer, config


def fuse(model) -> None:
    fused = [(n, m.fuse(dequantize=True)) for n, m in model.named_modules() if hasattr(m, "fuse")]
    if fused:
        from mlx.utils import tree_unflatten

        model.update_modules(tree_unflatten(fused))
    model_has_quant = any(isinstance(m, (nn.QuantizedLinear, nn.QuantizedEmbedding)) for _, m in model.named_modules())
    if model_has_quant:
        from mlx_lm.utils import dequantize_model

        dequantize_model(model)
