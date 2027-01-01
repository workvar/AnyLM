"""One JSON object per line on stdout, which the app reads as progress."""
import json
import signal
import sys
import time

_stop = {"asked": False}


def emit(event: str, **data) -> None:
    data["event"] = event
    data["at"] = time.time()
    sys.stdout.write(json.dumps(data, default=float) + "\n")
    sys.stdout.flush()


def log(text: str) -> None:
    emit("log", text=str(text))


def _ask_stop(*_args) -> None:
    _stop["asked"] = True


def watch_for_stop() -> None:
    """Stop asks for a clean end: the script saves a checkpoint, then exits."""
    signal.signal(signal.SIGTERM, _ask_stop)
    signal.signal(signal.SIGINT, _ask_stop)


def stop_asked() -> bool:
    return _stop["asked"]


def read_config() -> dict:
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        return json.load(f)


def run(main) -> None:
    """Reports a failure as an event, so the app can show it in plain words."""
    try:
        main()
    except Exception as e:  # noqa: BLE001 - every failure must reach the app
        emit("error", text=f"{type(e).__name__}: {e}")
        sys.exit(1)
