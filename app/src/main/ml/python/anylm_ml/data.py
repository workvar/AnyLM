"""Reads dataset splits and turns them into token batches for either backend.

Each line of a split is one example in one of three shapes:
  {"messages": [{"role": ..., "content": ...}, ...]}   chat
  {"prompt": ..., "completion": ...}                   instruction
  {"text": ...}                                        plain text
"""
import json
import os
import random


def read_split(data_dir: str, name: str) -> list:
    path = os.path.join(data_dir, f"{name}.jsonl")
    if not os.path.exists(path):
        return []
    with open(path, "r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def _chat(tokenizer, messages, add_generation_prompt=False) -> list:
    if getattr(tokenizer, "chat_template", None):
        out = tokenizer.apply_chat_template(
            messages, add_generation_prompt=add_generation_prompt, return_dict=False
        )
        return list(out["input_ids"] if isinstance(out, dict) else out)
    # Models trained from scratch may have no template; use a plain one.
    text = "".join(f"<|{m['role']}|>\n{m['content']}\n" for m in messages)
    if add_generation_prompt:
        text += "<|assistant|>\n"
    return tokenizer.encode(text)


def messages_of(example: dict) -> list | None:
    if "messages" in example:
        return example["messages"]
    if "prompt" in example and "completion" in example:
        return [
            {"role": "user", "content": str(example["prompt"])},
            {"role": "assistant", "content": str(example["completion"])},
        ]
    return None


def encode(example: dict, tokenizer, mask_prompt: bool) -> tuple:
    """Tokens, and how many leading tokens the loss should skip."""
    messages = messages_of(example)
    if messages is None:
        tokens = tokenizer.encode(str(example["text"]))
        if tokenizer.eos_token_id is not None and tokens[-1:] != [tokenizer.eos_token_id]:
            tokens.append(tokenizer.eos_token_id)
        return tokens, 0
    tokens = _chat(tokenizer, messages)
    if not mask_prompt or messages[-1].get("role") != "assistant":
        return tokens, 0
    return tokens, len(_chat(tokenizer, messages[:-1], add_generation_prompt=True))


def encode_all(examples: list, tokenizer, mask_prompt: bool) -> list:
    return [encode(e, tokenizer, mask_prompt) for e in examples]


def batches(encoded: list, batch_size: int, max_len: int, seed: int, loop: bool):
    """Batches of similar length, as (padded rows, [(skip, length)])."""
    if len(encoded) < batch_size:
        raise ValueError(
            f"the split has {len(encoded)} examples, fewer than the batch size {batch_size}"
        )
    order = sorted(range(len(encoded)), key=lambda i: len(encoded[i][0]))
    groups = [order[i : i + batch_size] for i in range(0, len(order) - batch_size + 1, batch_size)]
    rng = random.Random(seed)
    while True:
        rng.shuffle(groups)
        for group in groups:
            rows = [encoded[i][0][:max_len] for i in group]
            width = min(max_len, 1 + 32 * ((max(len(r) for r in rows) + 31) // 32))
            padded = [r + [0] * (width - len(r)) for r in rows]
            spans = [(min(encoded[i][1], len(r)), len(r)) for i, r in zip(group, rows)]
            yield padded, spans
        if not loop:
            return


def count_tokens(encoded: list) -> int:
    return sum(len(t) for t, _ in encoded)
