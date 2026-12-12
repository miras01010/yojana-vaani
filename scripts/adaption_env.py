"""Loads ADAPTION_API_KEY from .env.local without printing it."""
import os
from pathlib import Path

def load_key() -> None:
    for line in Path(".env.local").read_text(encoding="utf-8").splitlines():
        if line.startswith("ADAPTION_API_KEY="):
            os.environ["ADAPTION_API_KEY"] = line.split("=", 1)[1].strip().strip('"')
