"""Masked next-token loss for PyTorch, matching the MLX trainer's."""
import torch
import torch.nn.functional as F


def batch_loss(model, rows, spans, where: str):
    batch = torch.tensor(rows, device=where)
    inputs, targets = batch[:, :-1], batch[:, 1:]
    logits = model(input_ids=inputs).logits.float()
    steps = torch.arange(1, targets.shape[1] + 1, device=where)
    span = torch.tensor(spans, device=where)
    mask = (steps >= span[:, 0:1]) & (steps <= span[:, 1:2])
    losses = F.cross_entropy(logits.reshape(-1, logits.shape[-1]), targets.reshape(-1), reduction="none")
    tokens = mask.sum()
    return (losses * mask.reshape(-1)).sum() / tokens.clamp(min=1), int(tokens)


@torch.no_grad()
def average_loss(model, encoded, batch_size: int, max_len: int, where: str, limit: int = 10_000) -> tuple:
    from .data import batches

    total, count = 0.0, 0
    for i, (rows, spans) in enumerate(batches(encoded, max(1, min(batch_size, len(encoded))), max_len, 0, False)):
        if i >= limit:
            break
        loss, tokens = batch_loss(model, rows, spans, where)
        total, count = total + loss.item() * tokens, count + tokens
    return total / max(count, 1), count
