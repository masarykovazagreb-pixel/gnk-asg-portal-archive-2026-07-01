#!/usr/bin/env python3
"""Preuzima rezultate audita objavljene kroz check-run izlaz (gzip+base64).

Radi u okruženju koje vidi samo api.github.com (artefakti i logovi se ne mogu preuzeti).
Upotreba: python3 read-checkruns.py <run_id> <out_dir> [repo]
"""
import base64
import gzip
import json
import pathlib
import subprocess
import sys

run_id, out_arg = sys.argv[1], sys.argv[2]
repo = sys.argv[3] if len(sys.argv) > 3 else "masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01"
out = pathlib.Path(out_arg)
out.mkdir(parents=True, exist_ok=True)


def gh(path):
    res = subprocess.run(["gh", "api", path], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(f"gh api failed: {path}\n{res.stderr[:400]}")
    return json.loads(res.stdout)


sha = gh(f"repos/{repo}/actions/runs/{run_id}")["head_sha"]
runs = gh(f"repos/{repo}/commits/{sha}/check-runs?per_page=100")["check_runs"]
parts = {}
for cr in runs:
    name = cr["name"]
    if not name.startswith("AKTUAL201 "):
        continue
    fname, part = name[len("AKTUAL201 "):].rsplit(" ", 1)
    parts.setdefault(fname, {})[part] = cr["id"]
for fname, by_part in sorted(parts.items()):
    buf = []
    for part in sorted(by_part, key=lambda p: int(p.split("/")[0])):
        text = gh(f"repos/{repo}/check-runs/{by_part[part]}").get("output", {}).get("text") or ""
        buf.append(text)
    data = gzip.decompress(base64.b64decode("".join(buf)))
    target = out / fname
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    print(f"{fname:28s} {len(data):9d} B  dijelova: {len(by_part)}")
