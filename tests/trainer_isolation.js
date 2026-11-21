// Тренажёр, открытый «В новой вкладке», работает, но не видит ключ пространства, токен и базу приложения.
const { chromium } = require("playwright");
let fails = 0; const ok = (c, m) => { console.log((c ? "  OK   " : "  FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("http://127.0.0.1:8000/index.html");
  await p.waitForFunction(() => typeof db !== "undefined" && db, null, { timeout: 60000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => localStorage.setItem("shtab-test-secret", "SECRET-SPACE-KEY-123456"));
  const html = '<!doctype html><title>start</title><body><p id="t">Тренажёр работает</p><script>'
    + 'var ls="blocked",idb="blocked";try{ls=localStorage.getItem("shtab-test-secret")||"empty";}catch(e){}'
    + 'function done(){document.title="LS="+ls+" | IDB="+idb;}'
    + 'try{var r=indexedDB.open("shtab");r.onsuccess=function(){try{idb="open:"+r.result.objectStoreNames.length;}catch(e){}done();};r.onerror=function(){done();};}catch(e){done();}'
    + "</script>";
  const [tab] = await Promise.all([ctx.waitForEvent("page"), p.evaluate((h) => openTrainer({ id: "x", title: "Проверка", html: h, size: h.length }), html)]);
  await tab.waitForLoadState("load"); await tab.waitForTimeout(1500);
  const child = tab.frames().find((f) => f !== tab.mainFrame());
  const target = child || tab.mainFrame();
  await target.waitForFunction(() => document.title.startsWith("LS="), null, { timeout: 8000 }).catch(() => {});
  const title = await target.evaluate(() => document.title);
  const text = await target.evaluate(() => (document.getElementById("t") || {}).textContent || "");
  ok(text === "Тренажёр работает" && title.startsWith("LS="), "тренажёр открылся и его скрипт выполнился: " + title);
  ok(!/SECRET/.test(title), "тренажёр не прочитал localStorage приложения");
  ok(!/IDB=open/.test(title), "тренажёр не открыл базу приложения");
  console.log("2. Одна вкладка на один вызов; тренажёр с localStorage без try/catch работает");
  let opened = 0; ctx.on("page", () => opened++);
  const html2 = '<!doctype html><title>s</title><body><p id="t">ok</p><script>localStorage.setItem("x","1");document.title="LS="+localStorage.getItem("x");</script>';
  const [tab3] = await Promise.all([ctx.waitForEvent("page"), p.evaluate((h) => openTrainer({ id: "z", title: "Хранилище", html: h, size: h.length }), html2)]);
  await tab3.waitForLoadState("load"); await tab3.waitForTimeout(1500);
  ok(opened === 1, "открылась одна вкладка: " + opened);
  const fr3 = tab3.frames().find((f) => f !== tab3.mainFrame()) || tab3.mainFrame();
  ok((await fr3.evaluate(() => document.title)) === "LS=1", "тренажёр с localStorage запустился: " + (await fr3.evaluate(() => document.title)));
  ok(await p.evaluate(() => localStorage.getItem("x") === null), "в хранилище ШТАБа он ничего не записал");
  ok(/allow-downloads/.test(await tab3.evaluate(() => document.querySelector("iframe").getAttribute("sandbox"))), "тренажёр может сохранить файл (allow-downloads)");
  console.log("3. Кавычки в названии не ломают обёртку");
  const evil = '" onload="document.title=\'HACKED\'" x="';
  const [tab2] = await Promise.all([ctx.waitForEvent("page"), p.evaluate(({ h, t }) => openTrainer({ id: "y", title: t, html: h, size: h.length }), { h: html, t: evil })]);
  await tab2.waitForLoadState("load"); await tab2.waitForTimeout(1000);
  ok((await tab2.title()) !== "HACKED" && (await tab2.title()).includes("onload"), "название показано как текст: " + (await tab2.title()).slice(0, 40));
  ok(errs.length === 0, "ошибок страницы: " + errs.length + " " + errs.join("|"));
  await b.close(); console.log(fails ? "ПРОВАЛОВ: " + fails : "ТРЕНАЖЁР В НОВОЙ ВКЛАДКЕ ИЗОЛИРОВАН"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
