#!/usr/bin/env python3
"""Ispravlja atom:link rel="self" u rss.xml kolumni na GitHub Pagesu.

Upotreba (iz korijena repozitorija kolumne-nermina-sefica):
    python3 fix-rss-self-link.py [rss.xml]
Datoteka je u jednom retku, pa se izmjena radi zamjenom niza, a ne zakrpom.
"""
import pathlib
import sys

path = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'rss.xml')
OLD = 'https://aktual-media.pages.dev/aktual/rss/kolumne.xml'
NEW = 'https://masarykovazagreb-pixel.github.io/kolumne-nermina-sefica/rss.xml'
text = path.read_text(encoding='utf-8')
count = text.count(OLD)
if count != 1:
    raise SystemExit(f'očekivana točno jedna pojava stare adrese, nađeno: {count}')
path.write_text(text.replace(OLD, NEW), encoding='utf-8')
print(f'{path}: self-link sada {NEW}')
