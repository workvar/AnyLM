"""Learning rate by step: optional linear warmup, then constant or cosine."""
import math


def learning_rate(step: int, total: int, peak: float, warmup: int, kind: str) -> float:
    if warmup and step < warmup:
        return peak * (step + 1) / warmup
    if kind != "cosine":
        return peak
    progress = (step - warmup) / max(1, total - warmup)
    return peak * 0.5 * (1 + math.cos(math.pi * min(1.0, progress)))
