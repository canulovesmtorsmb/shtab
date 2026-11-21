// Репозиторий публичный: всё, что в нём лежит, раздаёт GitHub Pages.
// Проверка падает, если в репозиторий попали архивы, резервные копии базы, встроенная база
// или контакты (телефоны, email, Telegram, ссылки Zoom-встреч).
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const SKIP_DIRS = new Set([".git", "node_modules", ".work", ".wrangler"]);
const ZOOM_EXAMPLES = new Set(["0000000000", "8412345678"]); // заглушки из кода и README
const rules = [
  ["телефон", /(?:\+7|\+996|\+373|\b8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b/g],
  ["email", /[\w.+-]+@[\w-]+\.[a-z]{2,}(?:\.[a-z]{2,})?/gi],
  ["Telegram", /t\.me\/[A-Za-z0-9_]{4,}/g],
  ["Zoom-встреча", /zoom\.us\/j\/(\d{6,})/g],
];
let fails = 0; const ok = (c, m) => { console.log((c ? "  OK   " : "  FAIL ") + m); if (!c) fails++; };
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), out); }
    else out.push(path.join(dir, e.name));
  }
  return out;
}
const files = walk(ROOT, []).filter((f) => !f.startsWith(path.join(ROOT, "tests") + path.sep) || /\.(json|html|md|txt)$/i.test(f));
const problems = [];
for (const f of files) {
  const rel = path.relative(ROOT, f), buf = fs.readFileSync(f);
  const head = buf.subarray(0, 6).toString("latin1");
  if (head.startsWith("PK\x03\x04") || head.startsWith("Rar!") || head.startsWith("7z\xbc\xaf")) { problems.push(`${rel}: архив`); continue; }
  const text = buf.toString("utf8");
  if (/\.json$/i.test(f) && /"app"\s*:\s*"shtab"/.test(text) && /"data"\s*:/.test(text)) problems.push(`${rel}: резервная копия базы`);
  for (const m of text.matchAll(/<script[^>]*id=["']ena-seed["'][^>]*>([\s\S]*?)<\/script>/g)) if (m[1].trim() !== "{}" && m[1].trim() !== "") problems.push(`${rel}: встроенная база ena-seed (${m[1].length} символов)`);
  for (const [name, re] of rules) {
    const hits = [...text.matchAll(re)].filter((m) => !(name === "Zoom-встреча" && ZOOM_EXAMPLES.has(m[1])));
    if (hits.length) problems.push(`${rel}: ${name} – ${hits.length}`); // сами значения не печатаем
  }
}
console.log("Проверено файлов: " + files.length);
ok(problems.length === 0, "личных данных и архивов нет" + (problems.length ? ":\n        " + problems.join("\n        ") : ""));
console.log(fails ? "ПРОВАЛОВ: " + fails : "В РЕПОЗИТОРИИ НЕТ ЛИЧНЫХ ДАННЫХ"); process.exit(fails ? 1 : 0);
