import { readFile, writeFile } from "node:fs/promises";
import { normalizeHeadlines } from "../src/source-headlines.mjs";

const input = process.argv[2];
if (!input) throw Error("Usage: node refresh-source-headlines.mjs <news.json>");

const raw = JSON.parse(await readFile(input, "utf8"));
const rows = normalizeHeadlines(Array.isArray(raw) ? raw : raw?.items);
if (rows.length < 50) throw Error("Insufficient fresh headlines; preserving previous snapshot");

const target = new URL("../src/index.mjs", import.meta.url);
const old = await readFile(target, "utf8");
const marker = /^const legacyHeadlines=.*;$/m;
if (!marker.test(old)) throw Error("Snapshot marker missing");

const next = old.replace(marker, () => "const legacyHeadlines=" + JSON.stringify(rows) + ";");
if (next !== old) await writeFile(target, next);
console.log(JSON.stringify({ count: rows.length, changed: next !== old }));
