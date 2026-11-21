// Мелкие правки по аудиту 21.11.2026: повтор «ежемесячно» с конца месяца, «долг» только у проведённых занятий,
// напоминания не повторяются ночью, вкладка оплат подписана по-русски.
const { chromium } = require("playwright");
let fails = 0; const ok = (c, m) => { console.log((c ? "  OK   " : "  FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ timezoneId: "Asia/Bishkek" }); const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("http://127.0.0.1:8000/index.html");
  await p.waitForFunction(() => typeof db !== "undefined" && db, null, { timeout: 60000 }); await p.waitForTimeout(3000);

  console.log("1. «Ежемесячно» с 31-го: последний день короткого месяца, без сдвига дальше");
  const ev = await p.evaluate(() => expand({ date: "2026-01-31", repeat: "monthly" }, "2026-01-01", "2026-06-30"));
  ok(JSON.stringify(ev) === JSON.stringify(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31", "2026-06-30"]), "события: " + ev.join(", "));
  const ls = await p.evaluate(() => lessonOccurrences("2026-01-31", "2026-05-31", "ежемесячно"));
  ok(JSON.stringify(ls) === JSON.stringify(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]), "серия занятий: " + ls.join(", "));
  const day = await p.evaluate(() => ({ a: expand({ date: "2026-01-15", repeat: "monthly" }, "2026-03-15", "2026-03-15"), b: expand({ date: "2026-01-31", repeat: "monthly" }, "2026-02-28", "2026-02-28") }));
  ok(day.a.join() === "2026-03-15" && day.b.join() === "2026-02-28", "в дневном виде повтор виден: " + JSON.stringify(day));
  const ev15 = await p.evaluate(() => expand({ date: "2026-01-15", repeat: "monthly" }, "2026-01-01", "2026-03-31"));
  ok(JSON.stringify(ev15) === JSON.stringify(["2026-01-15", "2026-02-15", "2026-03-15"]), "с 15-го как раньше: " + ev15.join(", "));

  console.log("2. «Долг» только у проведённых неоплаченных занятий");
  const chips = await p.evaluate(async () => {
    const t = lessonTodayIso(), fut = isoAddDays(t, 5), past = isoAddDays(t, -5);
    await dbPut("students", { id: "dbt-s", name: "Долг Проверка", updatedAt: Date.now() });
    await dbPut("lessons", { id: "dbt-f", studentId: "dbt-s", date: fut, time: "10:00", status: "planned", cost: 1500, updatedAt: Date.now() });
    await dbPut("lessons", { id: "dbt-p", studentId: "dbt-s", date: past, time: "10:00", status: "done", cost: 1500, updatedAt: Date.now() });
    await loadAll(); go("lessons"); await new Promise((r) => setTimeout(r, 400));
    return Array.from(document.querySelectorAll(".chip")).map((c) => c.textContent).filter((x) => /1\s?500/.test(x));
  });
  ok(chips.some((x) => /долг/.test(x)), "у проведённого неоплаченного есть «долг»: " + chips.join(" | "));
  ok(chips.filter((x) => /долг/.test(x)).length === 1, "у будущего занятия «долга» нет");

  console.log("3. Напоминания: ключ дня по МСК не стирается после полуночи по Бишкеку");
  await p.clock.setSystemTime(new Date("2026-10-29T19:30:00Z")); // 01:30 по Бишкеку уже 30.10, по МСК ещё 29.10
  const days = await p.evaluate(() => ({ local: todayIso(), msk: lessonTodayIso() }));
  ok(days.local !== days.msk, "проверка идёт в окне, где даты расходятся: " + JSON.stringify(days));
  const kept = await p.evaluate(() => { const k = "shtab-rem-" + lessonTodayIso(); localStorage.setItem(k, '{"x":1}'); localStorage.setItem("shtab-rem-2000-01-01", "{}"); cleanOldKeys(); return { msk: localStorage.getItem(k) !== null, old: localStorage.getItem("shtab-rem-2000-01-01") !== null }; });
  ok(kept.msk && !kept.old, "ключ МСК-дня остался, старый удалён: " + JSON.stringify(kept));

  console.log("4. Вкладка оплат подписана по-русски");
  ok(await p.evaluate(() => modLabel("payments")) !== "payments", "modLabel(payments): " + (await p.evaluate(() => modLabel("payments"))));
  console.log("5. Кнопка «Копировать ссылку календаря» выдаёт ссылку без ключа пространства");
  await p.clock.setSystemTime(new Date("2026-10-29T09:30:00Z"));
  const KEY = "CalLink_" + Math.random().toString(36).slice(2, 10) + "_abcdefgh";
  const link = await p.evaluate(async (key) => { const c = syncCfg(); c.key = key; c.url = "http://127.0.0.1:8787"; syncSave(c); await syncJoin(key, true); await syncNow(); return syncIcsLink(false); }, KEY);
  ok(/\/ics\?cal=cal_[0-9a-f]{48}$/.test(link) && !link.includes(KEY), "ссылка: " + link.replace(/cal_[0-9a-f]+/, "cal_…"));
  // общий для всех тестов лимит Worker – 240 запросов в минуту с одного IP; при 429 ждём и повторяем
  let resp = await fetch(link);
  for (let i = 0; i < 4 && resp.status === 429; i++) { await new Promise((r) => setTimeout(r, 20000)); resp = await fetch(link); }
  const body = await resp.text();
  ok(body.startsWith("BEGIN:VCALENDAR"), "по ссылке отдаётся календарь (" + resp.status + ") " + (resp.status !== 200 ? body.slice(0, 200) : ""));
  ok(errs.length === 0, "ошибок страницы: " + errs.length + " " + errs.join("|"));
  await b.close(); console.log(fails ? "ПРОВАЛОВ: " + fails : "МЕЛКИЕ ПРАВКИ НА МЕСТЕ"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
