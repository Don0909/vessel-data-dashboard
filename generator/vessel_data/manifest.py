"""A list of every generated file and its SHA-256 hash.

The generated data is not kept in git (hundreds of trip files would bloat the
history). Instead git keeps this manifest: CI regenerates the data with the same
seed and checks that every file hashes the same, so the published demo is
exactly what the code produces.
"""

import hashlib
import json
from pathlib import Path


def compute(out: Path) -> dict[str, str]:
    """Hash of every JSON file under `out`, keyed by its path relative to `out`."""
    files = sorted(p for p in out.rglob("*.json") if p.is_file())
    return {p.relative_to(out).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}


def write(manifest: dict[str, str], path: Path) -> None:
    text = json.dumps(manifest, indent=2, sort_keys=True) + "\n"
    path.write_bytes(text.encode("utf-8"))


def differences(expected: dict[str, str], actual: dict[str, str]) -> list[str]:
    """Human-readable list of files that were added, removed or changed."""
    found = []
    for name in sorted(expected.keys() - actual.keys()):
        found.append(f"missing: {name}")
    for name in sorted(actual.keys() - expected.keys()):
        found.append(f"new: {name}")
    for name in sorted(expected.keys() & actual.keys()):
        if expected[name] != actual[name]:
            found.append(f"changed: {name}")
    return found


def read(path: Path) -> dict[str, str]:
    return json.loads(path.read_text(encoding="utf-8"))
