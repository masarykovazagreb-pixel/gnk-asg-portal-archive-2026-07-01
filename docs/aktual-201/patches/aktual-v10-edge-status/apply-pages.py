#!/usr/bin/env python3
"""Dodaje stranicu /aktual/status u aktual-v10-edge/pages.json (datoteka je u jednom retku).

Upotreba: python3 apply-pages.py putanja/do/aktual-v10-edge/pages.json
Ne mijenja nijedan drugi ključ. Nakon izmjene provjerava da se JSON ispravno čita
i da je broj ključeva porastao za točno jedan.
"""
import json, sys, pathlib

path = pathlib.Path(sys.argv[1])
raw = path.read_text(encoding="utf-8")
before = json.loads(raw)
key, target = "/aktual/status", "/status.html"
if key in before:
    print("već prisutno:", key, "->", before[key])
    sys.exit(0)
assert raw.lstrip().startswith("{"), "očekivan JSON objekt"
entry = json.dumps({key: target}, ensure_ascii=False, separators=(",", ":"))
insert = entry[1:-1] + ","  # bez vanjskih vitičastih zagrada
i = raw.index("{") + 1
updated = raw[:i] + insert + raw[i:]
after = json.loads(updated)
assert len(after) == len(before) + 1, (len(before), len(after))
assert after[key] == target
assert all(after[k] == v for k, v in before.items()), "postojeći ključevi moraju ostati nepromijenjeni"
path.write_text(updated, encoding="utf-8")
print(f"dodano: {key} -> {target}; ključeva {len(before)} -> {len(after)}")
