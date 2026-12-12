"""Uploads data/train.csv to Adaption and (optionally) starts an AutoScientist training run.

    .venv-adaption/Scripts/python -I scripts/adaption_train.py upload
    .venv-adaption/Scripts/python -I scripts/adaption_train.py train [model] [voucher]
    .venv-adaption/Scripts/python -I scripts/adaption_train.py status

State (dataset id, run id) is kept in data/adaption.json so steps can be re-run safely.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from adaption_env import load_key  # noqa: E402

load_key()
from adaption import Adaption  # noqa: E402

STATE = Path("data/adaption.json")
client = Adaption()


def state() -> dict:
    return json.loads(STATE.read_text()) if STATE.exists() else {}


def save(**kw) -> None:
    STATE.write_text(json.dumps({**state(), **kw}, indent=2))


def upload() -> None:
    ds = client.datasets.upload_file(
        "data/train.csv",
        name="yojana-saathi-profile-extraction",
        processing_mode="raw",
        column_mapping={"prompt": "prompt", "completion": "completion"},
    )
    # A new dataset starts a fresh history: forget the previous run.
    old = state()
    STATE.write_text(json.dumps({"dataset_id": ds.dataset_id, "previous": old}, indent=2))
    print("uploaded, dataset", ds.dataset_id)
    while True:
        st = client.datasets.get_status(ds.dataset_id)
        if st.status == "failed":
            raise SystemExit(f"ingestion failed: {st.error_data}")
        if st.row_count is not None:
            print("rows:", st.row_count)
            return
        time.sleep(5)


def train(model: str, voucher: str | None) -> None:
    s = state()
    if "run_id" in s:
        raise SystemExit(f"run already started: {s['run_id']}")
    kwargs = dict(
        dataset_id=s["dataset_id"],
        model=model,
        training_method="instruction",
        max_iterations=2,
        idempotency_key=f"yojana-saathi-{s['dataset_id']}",
    )
    if voucher:
        kwargs["voucher"] = voucher
    run = client.autoscientist.create(**kwargs)
    save(run_id=run.id, model=model)
    print("run", run.id, run.status)


def status() -> None:
    s = state()
    run = client.autoscientist.get(s["run_id"])
    print(json.dumps({k: str(v) for k, v in run.model_dump().items() if v is not None}, indent=2)[:3000])


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    if cmd == "upload":
        upload()
    elif cmd == "train":
        train(sys.argv[2] if len(sys.argv) > 2 else "Qwen/Qwen3.5-2B", sys.argv[3] if len(sys.argv) > 3 else None)
    else:
        status()
