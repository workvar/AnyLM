"""Builds the model to train or use with PyTorch, Transformers and PEFT."""
import json
import os

import torch
from transformers import AutoConfig, AutoModelForCausalLM, AutoTokenizer

from .scratch import scratch_config


def device() -> str:
    if torch.cuda.is_available():
        return "cuda"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def _dtype(where: str):
    if where == "cuda":
        return torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    return torch.float32


def _lora(cfg: dict, use_dora: bool):
    from peft import LoraConfig

    return LoraConfig(
        r=int(cfg.get("lora_rank", 8)), lora_alpha=float(cfg.get("lora_alpha", 16)),
        lora_dropout=float(cfg.get("lora_dropout", 0.0)), target_modules="all-linear",
        use_dora=use_dora, task_type="CAUSAL_LM",
    )


def build(cfg: dict):
    """The model ready to train and its tokenizer, per the method."""
    where, method = device(), cfg["method"]
    tokenizer = AutoTokenizer.from_pretrained(cfg["base"])
    if method == "scratch":
        base = AutoConfig.from_pretrained(cfg["base"]).to_dict()
        config = AutoConfig.for_model(**scratch_config(base, cfg.get("scratch_size", "tiny"), cfg["max_seq_length"]))
        return AutoModelForCausalLM.from_config(config).to(where), tokenizer
    kwargs = {"dtype": _dtype(where)}
    if method == "qlora":
        if where != "cuda":
            raise ValueError("QLoRA needs an NVIDIA GPU here. Choose LoRA instead.")
        from transformers import BitsAndBytesConfig

        kwargs["quantization_config"] = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=kwargs["dtype"])
    model = AutoModelForCausalLM.from_pretrained(cfg["base"], **kwargs)
    if method != "qlora":
        model = model.to(where)
    if cfg.get("grad_checkpoint"):
        model.gradient_checkpointing_enable()
    if method == "full":
        return model, tokenizer
    from peft import get_peft_model, prepare_model_for_kbit_training

    if method == "qlora":
        model = prepare_model_for_kbit_training(model)
    return get_peft_model(model, _lora(cfg, use_dora=method == "dora")), tokenizer


def trainable_count(model) -> tuple:
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    return trainable, sum(p.numel() for p in model.parameters())


def save(model, tokenizer, folder: str) -> None:
    os.makedirs(folder, exist_ok=True)
    model.save_pretrained(folder, safe_serialization=True)
    tokenizer.save_pretrained(folder)


def load_trained(base: str, adapter: str | None):
    where = device()
    tokenizer = AutoTokenizer.from_pretrained(adapter or base)
    model = AutoModelForCausalLM.from_pretrained(base, dtype=_dtype(where)).to(where)
    if adapter:
        from peft import PeftModel

        model = PeftModel.from_pretrained(model, adapter).to(where)
    model.eval()
    return model, tokenizer


def is_adapter(folder: str) -> bool:
    return os.path.exists(os.path.join(folder, "adapter_config.json"))


def base_of(adapter: str) -> str:
    with open(os.path.join(adapter, "adapter_config.json")) as f:
        return json.load(f).get("base_model_name_or_path", "")
