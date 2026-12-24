# Целостность Материалов: индекс, темы, банки, ключи, оформление текста.
import json, re, sys, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / "materials"
bad, items = [], 0
idx = json.load(open(R / "index.json", encoding="utf8"))
used = set(); kits = set()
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
                if n > 1 and k.get("a") and not t.get("full") and len(re.split(r";\s*", k["a"])) not in (1, n): bad.append(f"{t['id']}: ответов не столько, сколько пунктов – {k['t'][:50]}")
        else: bad.append(f"g{g['g']} {t['id']}: нет банка")
        if not (t.get("theory") or {}).get("rule"): bad.append(f"g{g['g']} {t['id']}: нет правила")
        for k in t.get("kits", []): kits.add(k["k"])
        if re.search(r"[—·]|undefined|NaN", json.dumps(t, ensure_ascii=False)): bad.append(f"g{g['g']} {t['id']}: лишние знаки в теме")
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
        if kind not in ("g", "c", "s", "p", "t"): bad.append(f"{f.name} {i}: вид {kind}")
        if kind == "g" and not re.search(r"\.\.|\(|_", q): bad.append(f"{f.name} {i}: нет пропуска")
        if re.search(r"[—·]|undefined|NaN|<[a-z/]", json.dumps(x, ensure_ascii=False)): bad.append(f"{f.name} {i}: лишние знаки")
for u in used:
    if not (R / "bank" / f"{u}.json").exists(): bad.append(f"нет банка {u}")
# готовые комплекты: у каждого презентация и листы, ключей столько же, сколько заданий
pos = 0
for k in sorted(kits):
    if not (R / "kits" / f"{k}.html").exists() or not (R / "kits" / f"{k}.json").exists(): bad.append(f"нет файлов комплекта {k}"); continue
    d = json.load(open(R / "kits" / f"{k}.json", encoding="utf8"))
    for a in ("cw", "hw"):
        L, A = d.get(a) or [], (d.get("a") or {}).get(a) or []
        if len(L) != len(A): bad.append(f"комплект {k}: ключей {a} {len(A)}, заданий {len(L)}")
        for x, y in zip(L, A):
            n = len(x.get("items") or []); pos += n or 1
            if isinstance(y, list) and n > 1 and len(y) != n: bad.append(f"комплект {k}: пунктов {n}, ответов {len(y)} – {x['t'][:50]}")
    if re.search(r"[—·]|undefined|NaN", json.dumps(d, ensure_ascii=False)): bad.append(f"комплект {k}: лишние знаки")
for f in (R / "kits").glob("*.json"):
    if f.stem not in kits: bad.append(f"комплект {f.stem} ни к чему не привязан")
print(f"Комплекты: {len(kits)}, позиций в готовых листах {pos}")
print(f"Материалы: заданий {items}, банков {len(used)}, замечаний {len(bad)}")
print("\n".join(bad[:40])); sys.exit(1 if bad else 0)
