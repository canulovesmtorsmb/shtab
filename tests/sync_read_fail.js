// Если запись не удалось прочитать из IndexedDB (база закрыта другой вкладкой, сбой Safari),
// синхронизация не должна отправлять на сервер удаление вместо данных.
const { chromium } = require("playwright");
const APP = "http://127.0.0.1:8000/index.html", WORKER = "http://127.0.0.1:8787";
const KEY = "ReadFail_" + Math.random().toString(36).slice(2, 10) + "_abcdefgh";
let fails = 0; const ok = (c, m) => { console.log((c ? "  OK   " : "  FAIL ") + m); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ timezoneId: "Asia/Bishkek" }); const page = await ctx.newPage(); const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  const sent = []; let down = false;
  await page.route(WORKER + "/v2/push**", async (r) => {
    if (down) return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"down"}' });
    try { sent.push(...JSON.parse(r.request().postData() || "[]")); } catch (e) {}
    return r.continue();
  });
  await page.goto(APP);
  await page.waitForFunction(() => localStorage.getItem("shtab-base-202606") === "1" && localStorage.getItem("shtab-fresh-202606") === "1", null, { timeout: 60000 });
  await sleep(4000);
  const c = await page.evaluate(async ({ key, url }) => { const c = syncCfg(); c.key = key; c.url = url; syncSave(c); await syncJoin(key, true); await syncNow(); return { err: window._syncState.err }; }, { key: KEY, url: WORKER });
  ok(!c.err, "подключено к пространству");

  console.log("1. Сервер недоступен: новая запись остаётся в очереди");
  down = true;
  await page.evaluate(async () => { const o = { id: "rf-1", name: "Очередь Проверка", rate: 1000, createdAt: Date.now(), updatedAt: Date.now() }; await dbPut("students", o); });
  await sleep(2500);
  ok(await page.evaluate(() => !!(syncDirty().m.students && syncDirty().m.students["rf-1"])), "запись в очереди неотправленных");

  console.log("2. База закрыта, сервер снова доступен: удаление не уходит");
  down = false; sent.length = 0;
  await page.evaluate(async () => { db.close(); await syncPush(); });
  await sleep(1000);
  const tomb = sent.filter((x) => x.s === "students" && String(x.i) === "rf-1" && x.x);
  ok(tomb.length === 0, "на сервер не ушло удаление записи: " + JSON.stringify(sent.filter((x) => String(x.i) === "rf-1")));
  ok(await page.evaluate(() => !!(syncDirty().m.students && syncDirty().m.students["rf-1"])), "запись осталась в очереди");

  console.log("3. После перезагрузки запись уходит с данными");
  sent.length = 0;
  await page.reload();
  await page.waitForFunction(() => typeof db !== "undefined" && db, null, { timeout: 30000 }); await sleep(3000);
  await page.evaluate(async () => { await syncNow(); });
  const up = sent.filter((x) => x.s === "students" && String(x.i) === "rf-1");
  ok(up.length >= 1 && up.every((x) => !x.x && x.d && x.d.name === "Очередь Проверка"), "запись отправлена с данными: " + up.length);
  const st = await (await fetch(`${WORKER}/v2/stats?space=${KEY}`)).json();
  ok((st.counts.students || 0) >= 1, "на сервере есть ученик: " + JSON.stringify(st.counts));
  ok(errs.length === 0, "ошибок страницы: " + errs.length + " " + errs.join("|"));
  await b.close(); console.log(fails ? "ПРОВАЛОВ: " + fails : "ОШИБКА ЧТЕНИЯ НЕ СТАНОВИТСЯ УДАЛЕНИЕМ"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
