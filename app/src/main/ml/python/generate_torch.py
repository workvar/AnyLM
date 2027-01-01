"""Streams one reply from a trained model with PyTorch, for trying it out."""
from threading import Thread

import torch
from transformers import TextIteratorStreamer

from anylm_ml import events
from anylm_ml.torch_model import device, load_trained


def main():
    cfg = events.read_config()
    where = device()
    model, tokenizer = load_trained(cfg["model"], cfg.get("adapter"))
    if getattr(tokenizer, "chat_template", None):
        ids = tokenizer.apply_chat_template(cfg["messages"], add_generation_prompt=True, return_tensors="pt", return_dict=True)["input_ids"]
    else:
        ids = tokenizer(cfg["messages"][-1]["content"], return_tensors="pt").input_ids
    ids = ids.to(where)
    streamer = TextIteratorStreamer(tokenizer, skip_prompt=True, skip_special_tokens=True)
    temperature = float(cfg.get("temperature", 0.7))
    options = dict(input_ids=ids, attention_mask=torch.ones_like(ids), max_new_tokens=cfg.get("max_tokens", 300), streamer=streamer,
                   do_sample=temperature > 0, pad_token_id=tokenizer.pad_token_id or tokenizer.eos_token_id)
    if temperature > 0:
        options["temperature"] = temperature
    events.emit("start", total=cfg.get("max_tokens", 300))
    Thread(target=model.generate, kwargs=options, daemon=True).start()
    for text in streamer:
        if text:
            events.emit("token", text=text)
    events.emit("done")


if __name__ == "__main__":
    events.run(main)
