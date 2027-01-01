"""Uploads a model folder to a Hugging Face repository, private unless asked."""
from huggingface_hub import HfApi

from anylm_ml import events


def main():
    cfg = events.read_config()
    api = HfApi()
    events.emit("start", total=1)
    url = api.create_repo(cfg["repo"], private=bool(cfg.get("private", True)), exist_ok=True)
    api.upload_folder(repo_id=cfg["repo"], folder_path=cfg["folder"], commit_message="Upload from AnyLM")
    events.emit("done", url=str(url))


if __name__ == "__main__":
    events.run(main)
