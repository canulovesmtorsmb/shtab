# Целостность Материалов: индекс, темы, банки, ключи, оформление текста.
import json, re, sys, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / "materials"
bad, items = [], 0
idx = json.load(open(R / "index.json", encoding="utf8"))
used = set()
for g in idx["grades"]:
    d = json.load(open(R / f"g{g['g']}.json", encoding="utf8"))
    if len(d["topics"]) != g["n"]: bad.append(f"g{g['g']}: в индексе {g['n']}, в файле {len(d['topics'])}")
    ids = [t["id"] for t in d["topics"]]
    if len(ids) != len(set(ids)): bad.append(f"g{g['g']}: повтор id темы")
    for t in d["topics"]:
        if t.get("bank"):
            used.add(t["bank"])
            for k in t.get("tasks", []):
                n = len(k.get("items") or [])
                if n > 1 and k.get("a") and len(re.split(r";\s*", k["a"])) not in (1, n): bad.append(f"{t['id']}: ответов не столько, сколько пунктов – {k['t'][:50]}")
for f in sorted((R / "bank").glob("*.json")):
    d = json.load(open(f, encoding="utf8")); seen = set()
    if f.stem not in used: bad.append(f"{f.name}: на банк никто не ссылается")
    for x in d["items"]:
        items += 1
        i, kind, block, lv, q, opt, a, e = x
        if i in seen: bad.append(f"{f.name} {i}: повтор id")
        seen.add(i)
        if not (0 <= block < len(d["blocks"])) or lv not in (1, 2, 3): bad.append(f"{f.name} {i}: раздел или уровень")
        if kind == "c" and not (isinstance(a, int) and 0 <= a < len(opt) and len(set(opt)) == len(opt)): bad.append(f"{f.name} {i}: варианты и ключ")
        if kind != "c" and not str(a).strip(): bad.append(f"{f.name} {i}: пустой ключ")
        if kind == "g" and not re.search(r"\.\.|\(|_", q): bad.append(f"{f.name} {i}: нет пропуска")
        if re.search(r"[—·]|undefined|NaN|<[a-z/]", json.dumps(x, ensure_ascii=False)): bad.append(f"{f.name} {i}: лишние знаки")
for u in used:
    if not (R / "bank" / f"{u}.json").exists(): bad.append(f"нет банка {u}")
print(f"Материалы: заданий {items}, банков {len(used)}, замечаний {len(bad)}")
print("\n".join(bad[:40])); sys.exit(1 if bad else 0)
