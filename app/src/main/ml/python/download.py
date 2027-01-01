"""Downloads a base model from Hugging Face: weights, config and tokenizer only."""
import fnmatch
import os

from huggingface_hub import HfApi, snapshot_download

from anylm_ml import events

PATTERNS = ["*.json", "*.safetensors", "tokenizer*", "*.model", "*.tiktoken", "*.txt", "*.jinja", "*.py"]


def main():
    cfg = events.read_config()
    repo, out = cfg["repo"], cfg["out"]
    info = HfApi().model_info(repo, files_metadata=True)
    files = [s for s in info.siblings if any(fnmatch.fnmatch(s.rfilename, p) for p in PATTERNS)]
    if not any(s.rfilename.endswith(".safetensors") for s in files):
        raise ValueError(f"{repo} has no safetensors weights, so it cannot be trained here")
    events.emit("start", total=sum(s.size or 0 for s in files))
    snapshot_download(repo, local_dir=out, allow_patterns=PATTERNS)
    events.emit("done", path=os.path.abspath(out))


if __name__ == "__main__":
    events.run(main)
