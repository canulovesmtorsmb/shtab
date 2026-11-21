// «Заменить базу» – всё или ничего: если запись из файла не удалось сохранить,
// база остаётся такой, какой была до замены.
const { chromium } = require("playwright"); const fs = require("fs");
let fails = 0; const ok = (c, m) => { console.log((c ? "  OK   " : "  FAIL ") + m); if (!c) fails++; };
async function replaceWith(p, file) {
  await p.setInputFiles("#import-file", file);
  await p.waitForSelector("text=Подтверждение"); await p.locator("button", { hasText: /^Дальше$/i }).click();
  await p.waitForTimeout(300); await p.keyboard.type("ЗАМЕНИТЬ");
  const dlP = p.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await p.locator("button", { hasText: /^(ОК|OK|Готово|Применить)$/i }).last().click().catch(async () => { await p.keyboard.press("Enter"); });
  await dlP; await p.waitForTimeout(3000);
}
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  const errs = [], dialogs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", async (d) => { dialogs.push(d.message()); await d.dismiss(); });
  await p.goto("http://127.0.0.1:8000/index.html");
  await p.waitForFunction(() => localStorage.getItem("shtab-base-202606") === "1" && typeof db !== "undefined" && db); await p.waitForTimeout(4000);
  await p.evaluate(async () => { await dbPut("students", { id: "keep-1", name: "Было до замены", updatedAt: Date.now() }); await dbPut("lessons", { id: "keep-l1", studentId: "keep-1", date: "2026-11-20", time: "10:00", status: "done", updatedAt: Date.now() }); state.cache.students = await dbAll("students"); render(); });
  const before = await p.evaluate(async () => ({ s: (await dbAll("students")).length, l: (await dbAll("lessons")).length }));

  console.log("1. В файле запись, которую IndexedDB не примет (ключ-объект): база не меняется");
  fs.writeFileSync(__dirname + "/broken.json", JSON.stringify({ app: "shtab", data: { students: [{ id: "new-1", name: "Из файла", updatedAt: 1 }], lessons: [{ id: { bad: 1 }, date: "2026-11-21" }] } }));
  await replaceWith(p, "broken.json");
  const after = await p.evaluate(async () => { const st = await dbAll("students"); return { s: st.length, l: (await dbAll("lessons")).length, names: st.map((x) => x.name) }; });
  ok(after.names.includes("Было до замены") && !after.names.includes("Из файла"), "ученики не тронуты: " + after.names.length);
  ok(after.s === before.s && after.l === before.l, `число записей не изменилось: ученики ${before.s}→${after.s}, занятия ${before.l}→${after.l}`);
  ok(dialogs.length === 0, "нет нативных окон alert: " + dialogs.join("|"));

  console.log("2. JSON без данных ШТАБа ({}) не стирает базу");
  fs.writeFileSync(__dirname + "/empty.json", "{}");
  await replaceWith(p, "empty.json");
  const afterE = await p.evaluate(async () => ({ s: (await dbAll("students")).length, l: (await dbAll("lessons")).length }));
  ok(afterE.s === before.s && afterE.l === before.l, "после {} база на месте: " + JSON.stringify(afterE));
  console.log("3. Испорченный JSON: база не меняется, понятное сообщение");
  fs.writeFileSync(__dirname + "/notjson.json", "{ это не json");
  await replaceWith(p, "notjson.json");
  const after2 = await p.evaluate(async () => (await dbAll("students")).map((x) => x.name));
  ok(after2.includes("Было до замены"), "после битого файла ученики на месте");
  ok(dialogs.length === 0, "нет нативных окон alert");
  ok(errs.length === 0, "ошибок страницы: " + errs.length + " " + errs.join("|"));
  await b.close(); console.log(fails ? "ПРОВАЛОВ: " + fails : "ЗАМЕНА БАЗЫ АТОМАРНА"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
