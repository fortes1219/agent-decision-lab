"""Export the dashboard's public data from results/, datasets/ and configs/.

    uv run --no-sync python -m src.dashboard.export
    uv run --no-sync python -m src.dashboard.export --check

Writes dashboard/public/data/: every file in BUILDERS, guide.json, one cases/<split>/<item_id>.json per item,
one traces/<trace_id>.json per recorded agent run, and manifest.json last. The same inputs give the
same bytes: keys keep a fixed order, nothing records the time or an absolute path. Any missing or
inconsistent source stops the export before anything is written. --check builds into memory and
compares with what is on disk, taking the commit fields from the manifest on disk.
"""

import argparse
import json
import shutil
import sys
import tempfile
from collections.abc import Callable
from pathlib import Path

from pydantic import BaseModel, ValidationError

from src.dashboard import contract as K
from src.dashboard.build import (
    Context,
    case_documents,
    confusion,
    datasets,
    experiments,
    format_errors,
    guide,
    resources,
    runs,
    training,
    training_examples,
)
from src.dashboard.findings import FindingsConfig, build_findings
from src.dashboard.sources import (
    FINDINGS,
    ROOT,
    Reader,
    SourceError,
    git_head,
    sha256_bytes,
)
from src.dashboard.traces import trace_documents

OUT = Path("dashboard/public/data")

BUILDERS: dict[str, Callable[[Context], BaseModel]] = {
    "experiments.json": experiments,
    "format_errors.json": format_errors,
    "confusion.json": confusion,
    "training.json": training,
    "resources.json": resources,
    "runs.json": runs,
    "training-examples.json": training_examples,
}


def dump(model: BaseModel) -> bytes:
    data = model.model_dump(mode="json")
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")


def build_all(reader: Reader, head: tuple[str, bool] | None = None) -> dict[str, bytes]:
    """Every output file's path under the output directory, and its bytes. head is (commit,
    uncommitted changes); by default it is read from git."""
    ctx = Context(reader)
    models: dict[str, BaseModel] = {name: build(ctx) for name, build in BUILDERS.items()}
    cases = case_documents(ctx)
    models |= cases
    models["guide.json"] = guide(ctx, cases["cases/index.json"])
    documents = {name: models[name].model_dump(mode="json") for name in (*BUILDERS, "cases/index.json")}
    findings_config = reader.model(FINDINGS, FindingsConfig)
    models["findings.json"] = build_findings(findings_config, documents)
    traces, entries = trace_documents(reader)
    models |= traces
    files = {name: dump(model) for name, model in sorted(models.items())}
    commit, dirty = head or git_head(reader.root)
    manifest = K.Manifest(
        schema_version=K.SCHEMA_VERSION,
        exporter_commit=commit,
        uncommitted_changes=dirty,
        repository=ctx.config.repository,
        datasets=datasets(ctx),
        sources=[K.FileHash(path=path, sha256=sha) for path, sha in sorted(reader.hashes.items())],
        outputs=[K.FileHash(path=name, sha256=sha256_bytes(data)) for name, data in files.items()],
        traces=entries,
    )
    return files | {"manifest.json": dump(manifest)}


def write(files: dict[str, bytes], out: Path) -> None:
    """Replaces out with exactly these files; a failed write leaves the old directory in place.
    Only a directory holding a previous export's manifest.json is replaced."""
    if out.exists() and not (out / "manifest.json").is_file():
        raise SourceError(f"{out.as_posix()} exists and is not a previous export (no manifest.json); not replacing it")
    out.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix="dashboard-data-", dir=out.parent))
    try:
        for name, data in files.items():
            path = staging / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        if out.exists():
            shutil.rmtree(out)
        staging.rename(out)
    finally:
        if staging.exists():
            shutil.rmtree(staging)


def on_disk(out: Path) -> dict[str, bytes]:
    return {path.relative_to(out).as_posix(): path.read_bytes() for path in sorted(out.rglob("*")) if path.is_file()}


def recorded_head(existing: dict[str, bytes]) -> tuple[str, bool] | None:
    """The commit fields of the manifest on disk. Committing the export moves HEAD, so --check takes
    them from there; a missing or broken manifest leaves git's, and the manifest then differs."""
    try:
        manifest = K.Manifest.model_validate_json(existing["manifest.json"])
    except (KeyError, ValidationError):
        return None
    return manifest.exporter_commit, manifest.uncommitted_changes


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--out", type=Path, default=None, help="default: dashboard/public/data under --root")
    parser.add_argument("--check", action="store_true", help="compare with the files on disk instead of writing")
    args = parser.parse_args(argv)
    out = args.out or args.root / OUT
    try:
        if args.check:
            existing = on_disk(out)
            files = build_all(Reader(args.root), recorded_head(existing))
            differ = sorted(set(files) ^ set(existing) | {n for n, d in files.items() if existing.get(n) != d})
            print(f"{len(files)} files; {len(differ)} differ from {out.as_posix()}")
            sys.exit(1 if differ else 0)
        files = build_all(Reader(args.root))
        write(files, out)
    except SourceError as error:
        sys.exit(f"export stopped: {error}")
    print(f"{len(files)} files written to {out.as_posix()}")


if __name__ == "__main__":
    main()
