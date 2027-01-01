"""Prompts and reference answers taken from a split, for side-by-side tests."""
from .data import messages_of


def prompt_and_reference(example: dict) -> tuple:
    messages = messages_of(example)
    if messages is None:
        words = str(example["text"]).split()
        half = max(1, len(words) // 2)
        return None, " ".join(words[:half]), " ".join(words[half:])
    if messages[-1].get("role") == "assistant":
        return messages[:-1], None, messages[-1]["content"]
    return messages, None, ""


def shown_prompt(messages, text) -> str:
    if messages is None:
        return text
    return next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")


def overlap(reply: str, reference: str) -> float:
    """Token F1 between a reply and the reference, from 0 to 1."""
    a, b = reply.lower().split(), reference.lower().split()
    if not a or not b:
        return 1.0 if a == b else 0.0
    common = sum(min(a.count(w), b.count(w)) for w in set(a))
    if not common:
        return 0.0
    precision, recall = common / len(a), common / len(b)
    return 2 * precision * recall / (precision + recall)
