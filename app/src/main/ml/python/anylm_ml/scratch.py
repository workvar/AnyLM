"""The model shape for training from scratch, from a base model's config."""

SIZES = {
    # hidden, layers, heads, intermediate
    "tiny": (256, 4, 4, 768),
    "small": (512, 8, 8, 1536),
    "medium": (768, 12, 12, 2304),
}


def scratch_config(base: dict, size: str, context: int) -> dict:
    hidden, layers, heads, intermediate = SIZES.get(size, SIZES["tiny"])
    config = dict(base)
    for key in ("quantization", "quantization_config", "head_dim", "layer_types", "auto_map"):
        config.pop(key, None)
    config.update(
        hidden_size=hidden,
        num_hidden_layers=layers,
        num_attention_heads=heads,
        num_key_value_heads=heads,
        intermediate_size=intermediate,
        max_position_embeddings=context,
        tie_word_embeddings=True,
    )
    if "max_window_layers" in config:
        config["max_window_layers"] = layers
    return config
