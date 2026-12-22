"use strict";

/* ==========================================================
   1. CONFIG
   ========================================================== */
const SCHEMA_VERSION = 2;   // v2 adds target/start weight and closed days; the storage key stays
const STORAGE_KEY = "winterArc.v1";
const GYM_GOAL = 3;
const DEFAULT_SETTINGS = { startDate: "2027-01-01", duration: 90, readingGoal: 100, stepGoal: 10000, targetWeight: 85, startWeight: null };
const LIMITS = {
  weight: [30, 300], steps: [0, 100000], pages: [0, 2000],
  duration: [1, 730], readingGoal: [1, 10000], stepGoal: [1, 100000]
};
/* To add a yes/no habit, add one line here. */
const HABITS = [
  { key: "deficit",   label: "Deficyt / białko dowiezione" },
  { key: "sleep",     label: "Sen 7h+" },
  { key: "hydration", label: "Nawodnienie / suple" }
];

/* ==========================================================
   2. STATE
   ========================================================== */
const State = {
  data: null,          // loaded in init()
  today: null,
  selected: null,
  tab: "today",
  pendingImport: null,
  week: null,          // Monday of the reviewed week; null = current week
  chartMode: "goal",
  heatDate: null,
  historyLimit: 14,
  confirmClose: false,

  day(date) { return State.data.days[date] || {}; },

  put(date, day) {
    if (day.closed || hasData(day)) State.data.days[date] = { closed: false, closedAt: null, ...day };
    else delete State.data.days[date];
    Storage.save(State.data);
  },

  /* value === null removes the field. Closed days are read-only here, not only in the UI. */
  setField(date, key, value) {
    const day = { ...State.day(date) };
    if (day.closed) return;
    if (value === null) delete day[key]; else day[key] = value;
    State.confirmClose = false;
    State.put(date, day);
  },

  setClosed(date, closed) {
    const now = new Date();
    const time = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    State.confirmClose = false;
    State.put(date, { ...State.day(date), closed, closedAt: closed ? time : null });
  },

  setSetting(key, value) {
    State.data.settings[key] = value;
    Storage.save(State.data);
  }
};

/* ==========================================================
   3. STORAGE
   ========================================================== */
const Storage = {
  problem: "",
  locked: false,   // true = never overwrite what is already stored

  defaults() {
    return { schemaVersion: SCHEMA_VERSION, settings: { ...DEFAULT_SETTINGS }, days: {}, meta: { lastExport: null } };
  },

  /* Returns clean data or throws. Used for both loading and import. */
  normalize(raw) {
    const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
    if (!isObj(raw) || !isObj(raw.days) || !Number.isInteger(raw.schemaVersion)) throw new Error("format");
    if (raw.schemaVersion > SCHEMA_VERSION) throw new Error("newer");
    // v1 -> v2 needs no conversion: missing fields get defaults, missing "closed" means open.
    const data = Storage.defaults();
    const s = isObj(raw.settings) ? raw.settings : {};
    if (Dates.isValid(s.startDate)) data.settings.startDate = s.startDate;
    for (const key of ["duration", "readingGoal", "stepGoal"]) {
      const v = clean(s[key], LIMITS[key], 0);
      if (v !== null) data.settings[key] = v;
    }
    const target = clean(s.targetWeight, LIMITS.weight, 1);
    if (target !== null) data.settings.targetWeight = target;
    data.settings.startWeight = clean(s.startWeight, LIMITS.weight, 1);
    for (const [date, day] of Object.entries(raw.days)) {
      if (!Dates.isValid(date) || !isObj(day)) continue;
      const out = {};
      const w = clean(day.weight, LIMITS.weight, 1);
      const st = clean(day.steps, LIMITS.steps, 0);
      const p = clean(day.pages, LIMITS.pages, 0);
      if (w !== null) out.weight = w;
      if (st !== null) out.steps = st;
      if (p !== null) out.pages = p;
      if (day.gym === true) out.gym = true;
      for (const h of HABITS) if (typeof day[h.key] === "boolean") out[h.key] = day[h.key];
      out.closed = day.closed === true;
      out.closedAt = out.closed && /^([01]\d|2[0-3]):[0-5]\d$/.test(day.closedAt) ? day.closedAt : null;
      if (out.closed || hasData(out)) data.days[date] = out;
    }
    if (isObj(raw.meta) && Dates.isValid(raw.meta.lastExport)) data.meta.lastExport = raw.meta.lastExport;
    return data;
  },

  load() {
    let text = null;
    try { text = localStorage.getItem(STORAGE_KEY); }
    catch (e) { Storage.locked = true; Storage.problem = "Pamięć przeglądarki jest niedostępna. Wpisy nie zostaną zapisane."; }
    if (text === null) return Storage.defaults();
    try {
      const raw = JSON.parse(text);
      const data = Storage.normalize(raw);
      if (raw.schemaVersion === 1) {
        try { localStorage.setItem(STORAGE_KEY + ".v1backup", text); } catch (e) { /* best-effort */ }
      }
      return data;
    }
    catch (e) {
      Storage.locked = true;
      Storage.problem = e.message === "newer"
        ? "Dane pochodzą z nowszej wersji aplikacji. Zaktualizuj ją — nic nie zostało nadpisane."
        : "Nie udało się odczytać zapisanych danych. Nic nie zostało nadpisane. Zaimportuj kopię zapasową w zakładce Progres.";
      return Storage.defaults();
    }
  },

  save(data) {
    if (Storage.locked) return false;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; }
    catch (e) { Storage.problem = "Nie udało się zapisać danych. Wyeksportuj kopię zapasową."; renderAlert(); return false; }
  },

  /* Import: keep a copy of whatever was there before, then replace it. */
  replace(data) {
    try {
      const old = localStorage.getItem(STORAGE_KEY);
      if (old !== null) localStorage.setItem(STORAGE_KEY + ".backup", old);
    } catch (e) { /* the backup copy is best-effort */ }
    Storage.locked = false;
    Storage.problem = "";
    return Storage.save(data);
  }
};

/* ==========================================================
   4. DATES  (local calendar days as YYYY-MM-DD)
   ========================================================== */
const Dates = {
  iso(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  },
  parse(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); },
  isValid(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && Dates.iso(Dates.parse(s)) === s; },
  today() { return Dates.iso(new Date()); },
  add(s, n) { const d = Dates.parse(s); d.setDate(d.getDate() + n); return Dates.iso(d); },
  diff(a, b) { return Math.round((Dates.parse(b) - Dates.parse(a)) / 86400000); },
  monday(s) { return Dates.add(s, -((Dates.parse(s).getDay() + 6) % 7)); },
  week(monday) { return Array.from({ length: 7 }, (_, i) => Dates.add(monday, i)); },
  format(s, opts) { return new Intl.DateTimeFormat("pl-PL", opts).format(Dates.parse(s)); },
  short(s) { return Dates.format(s, { day: "numeric", month: "short" }); }
};

/* ==========================================================
   5. CALCULATIONS
   ========================================================== */
function clean(value, [min, max], decimals) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const n = Number(String(value).replace(/[\s\u00a0]/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}
const fmtInt = n => Math.round(n).toLocaleString("pl-PL");
const fmtKg = n => n.toFixed(1).replace(".", ",");
const hasData = d => ["weight", "steps", "pages"].some(k => d[k] !== undefined) ||
  d.gym === true || HABITS.some(h => typeof d[h.key] === "boolean");
const statusOf = d => d.closed ? ["closed", "Zatwierdzony"] : hasData(d) ? ["open", "Otwarty"] : ["none", "Brak wpisu"];
const tenths = v => Math.round(v * 10);
const average = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
const pct = (v, goal) => Math.min(100, goal > 0 ? v / goal * 100 : 0) + "%";

/* [{date, kg}] of logged weights up to today, oldest first */
function weights() {
  return Object.keys(State.data.days).sort()
    .filter(d => d <= State.today && State.data.days[d].weight !== undefined)
    .map(date => ({ date, kg: State.data.days[date].weight }));
}

/* An unfinished today does not break the streak. */
function streak() {
  let date = State.day(State.today).closed ? State.today : Dates.add(State.today, -1), n = 0;
  while (State.day(date).closed) { n++; date = Dates.add(date, -1); }
  return n;
}

function weekStats(monday) {
  const days = Dates.week(monday).map(State.day);
  const nums = key => days.map(d => d[key]).filter(v => typeof v === "number");
  const weights = nums("weight"), steps = nums("steps");
  return {
    gym: days.filter(d => d.gym).length,
    pages: nums("pages").reduce((a, b) => a + b, 0),
    weight: average(weights), weightDays: weights.length,
    steps: average(steps), stepDays: steps.length,
    deficit: days.filter(d => d.deficit === true).length,
    closed: days.filter(d => d.closed).length,
    drafts: days.filter(d => !d.closed && hasData(d)).length
  };
}

function habitScore(date) {
  const d = State.day(date);
  return (d.steps >= State.data.settings.stepGoal) + !!d.gym + (d.pages > 0) +
         HABITS.filter(h => d[h.key] === true).length;
}

/* ==========================================================
   6. UI RENDER
   ========================================================== */
const badge = d => { const [c, label] = statusOf(d); return `<span class="badge ${c}">${label}</span>`; };

const $ = id => document.getElementById(id);

/* Never rewrite the field the user is typing in. */
function setInput(el, value) { if (document.activeElement !== el) el.value = value; }

function renderAlert() {
  $("storageAlert").hidden = !Storage.problem;
  $("storageAlert").textContent = Storage.problem;
}

function renderHeader() {
  const { startDate, duration } = State.data.settings;
  const n = Dates.diff(startDate, State.selected) + 1;
  const startText = Dates.format(startDate, { day: "numeric", month: "long", year: "numeric" });
  if (n < 1) {
    const left = 1 - n;
    $("dayTitle").textContent = "Przed startem";
    $("daySub").textContent = `Do startu ${left} ${left === 1 ? "dzień" : "dni"} · ${startText}`;
  } else if (n > duration) {
    $("dayTitle").textContent = "Po wyzwaniu";
    $("daySub").textContent = `${duration} dni zakończone ${Dates.short(Dates.add(startDate, duration - 1))}`;
  } else {
    $("dayTitle").textContent = `Dzień ${n} / ${duration}`;
    $("daySub").textContent = "Winter Arc";
  }
}

function renderToday() {
  const date = State.selected, day = State.day(date), s = State.data.settings;
  const offset = Dates.diff(date, State.today);
  renderHeader();

  $("dateMain").textContent = Dates.format(date, { weekday: "long", day: "numeric", month: "long" });
  $("dateRel").textContent = offset === 0 ? "Dzisiaj" : offset === 1 ? "Wczoraj" : `${offset} dni temu`;
  $("nextDay").disabled = offset <= 0;
  $("goToday").hidden = offset === 0;

  const locked = !!day.closed;
  $("dayStatus").innerHTML = locked
    ? `<span class="badge closed">Zatwierdzony</span>${day.closedAt ? `<span>Zamknięty o ${day.closedAt}</span>` : ""}`
    : '<span class="badge open">Otwarty</span>';
  $("dayForm").classList.toggle("locked", locked);
  document.querySelectorAll("#dayForm input, #dayForm button").forEach(el => el.disabled = locked);
  $("closeDay").hidden = locked || State.confirmClose;
  $("closeConfirm").hidden = locked || !State.confirmClose;
  $("reopenDay").hidden = !locked;

  const known = weights().filter(w => w.date <= date).pop();
  if (!known) $("goalHint").textContent = `Cel: ${fmtKg(s.targetWeight)} kg`;
  else {
    const left = tenths(known.kg) - tenths(s.targetWeight);
    $("goalHint").textContent = (left > 0 ? `Do celu: ${fmtKg(left / 10)} kg` : "Cel osiągnięty") +
      (known.date === date ? "" : ` · wg wagi z ${Dates.short(known.date)}`);
  }

  const previous = Object.keys(State.data.days)
    .filter(k => k < date && State.data.days[k].weight !== undefined).sort().pop();
  setInput($("weight"), day.weight !== undefined ? fmtKg(day.weight) : "");
  $("weight").placeholder = locked ? "—" : previous ? fmtKg(State.data.days[previous].weight) : "0,0";
  $("weightHint").textContent = previous ? `Ostatnio: ${fmtKg(State.data.days[previous].weight)} kg` : "";

  setInput($("steps"), day.steps !== undefined ? day.steps : "");
  $("steps").placeholder = locked ? "—" : "0";
  $("pages").placeholder = locked ? "—" : "Strony w tym dniu";
  $("stepsHint").textContent = `${fmtInt(day.steps || 0)} / ${fmtInt(s.stepGoal)}`;
  $("stepsBar").style.width = pct(day.steps || 0, s.stepGoal);

  const gym = $("gym");
  gym.classList.toggle("on", !!day.gym);
  gym.setAttribute("aria-pressed", String(!!day.gym));
  gym.textContent = day.gym ? "Siłownia zaliczona"
    : offset === 0 ? "Zaliczyłem siłownię dziś" : "Zaliczyłem siłownię tego dnia";

  const week = weekStats(Dates.monday(date));
  setInput($("pages"), day.pages !== undefined ? day.pages : "");
  $("readHint").textContent = `Tydzień: ${week.pages} / ${s.readingGoal} str.`;
  $("readBar").style.width = pct(week.pages, s.readingGoal);

  document.querySelectorAll("#toggles button").forEach(b => {
    const on = day[b.dataset.habit] === (b.dataset.value === "1");
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
}

function dayRow(date, withMonth) {
  const d = State.day(date), future = date > State.today;
  const name = Dates.format(date, withMonth
    ? { weekday: "short", day: "numeric", month: "short", year: "numeric" }
    : { weekday: "short", day: "numeric", month: "short" });
  const habits = HABITS.filter(h => d[h.key] === true).length;
  return `<button type="button" class="dayrow" data-open="${date}"${future ? " disabled" : ""}>
    <span class="top"><span>${name}</span>${badge(d)}</span>
    <span class="meta">
      <span>${d.weight !== undefined ? fmtKg(d.weight) : "—"} kg</span>
      <span>${d.steps !== undefined ? fmtInt(d.steps) : "—"} kroków</span>
      <span><i class="dot${d.gym ? " on" : ""}"></i>${d.gym ? "siłownia" : "bez siłowni"}</span>
      <span>${d.pages !== undefined ? d.pages : "—"} str.</span>
      <span>nawyki ${habits}/${HABITS.length}</span>
    </span></button>`;
}

function renderWeek() {
  const current = Dates.monday(State.today), monday = State.week || current, s = State.data.settings;
  const cur = weekStats(monday), prev = weekStats(Dates.add(monday, -7));
  $("weekRange").textContent = `${Dates.short(monday)} – ${Dates.short(Dates.add(monday, 6))} ${Dates.parse(Dates.add(monday, 6)).getFullYear()}` +
    (monday === current ? " · bieżący" : "");
  $("nextWeek").disabled = monday >= current;
  $("wClosed").textContent = `Dni zatwierdzone: ${cur.closed} / 7`;
  $("wDrafts").textContent = cur.drafts ? `Statystyki obejmują wpisy robocze, w tym ${cur.drafts} niezatw.` : "";
  $("weekDays").innerHTML = Dates.week(monday).map(d => dayRow(d, false)).join("");
  const left = cur.weight === null ? null : tenths(cur.weight) - tenths(s.targetWeight);
  $("wGoal").textContent = `Cel: ${fmtKg(s.targetWeight)} kg · ` +
    (left === null ? "Pozostało: —" : left > 0 ? `Pozostało: ${fmtKg(left / 10)} kg` : "Cel osiągnięty");

  $("wGym").innerHTML = `${cur.gym} <small>/ ${GYM_GOAL} treningi</small>`;
  $("wGymBlocks").innerHTML = Array.from({ length: GYM_GOAL }, (_, i) => `<i class="${i < cur.gym ? "on" : ""}"></i>`).join("");

  $("wRead").innerHTML = `${cur.pages} <small>/ ${s.readingGoal} str.</small>`;
  $("wReadBar").style.width = pct(cur.pages, s.readingGoal);

  $("wWeight").innerHTML = cur.weight === null ? "—" : `${fmtKg(cur.weight)} <small>kg</small>`;
  $("wWeightCount").textContent = `Pomiary: ${cur.weightDays} / 7`;
  if (cur.weight === null) $("wDelta").textContent = "Brak pomiarów w tym tygodniu.";
  else if (prev.weight === null) $("wDelta").textContent = "Brak danych z poprzedniego tygodnia.";
  else {
    // difference of the rounded averages, so it matches what is on screen
    const d = (Math.round(cur.weight * 10) - Math.round(prev.weight * 10)) / 10;
    const sign = d > 0 ? "+" : d < 0 ? "−" : "±";
    $("wDelta").textContent = `${sign}${fmtKg(Math.abs(d))} kg vs poprzedni tydzień`;
  }

  $("wSteps").innerHTML = cur.steps === null ? "—" : `${fmtInt(cur.steps)} <small>/ ${fmtInt(s.stepGoal)}</small>`;
  $("wStepsCount").textContent = `Dni z wpisem: ${cur.stepDays} / 7`;
  $("wStepsBar").style.width = pct(cur.steps || 0, s.stepGoal);

  $("wDeficit").innerHTML = `${cur.deficit} <small>/ 7 dni</small>`;
  $("wDeficitBar").style.width = pct(cur.deficit, 7);
}

function renderGoal() {
  const { targetWeight: target, startWeight } = State.data.settings;
  const all = weights();
  const start = startWeight ?? (all.length ? all[0].kg : null);
  let current = null, fromWeek = false;
  if (all.length) {
    const monday = Dates.monday(all[all.length - 1].date);
    current = tenths(weekStats(monday).weight) / 10;
    fromWeek = monday === Dates.monday(State.today);
  }
  const kg = v => v === null ? "—" : `${fmtKg(v)} kg`;
  let share = 0, change = null, left = null, reached = false;
  if (current !== null) {
    left = Math.max(0, tenths(current) - tenths(target)) / 10;
    reached = left === 0;
    change = (tenths(start) - tenths(current)) / 10;
    if (reached) share = 1;
    else if (start > target) share = Math.min(1, Math.max(0, (start - current) / (start - target)));
  }
  const enough = all.length >= 2 || (startWeight !== null && all.length >= 1);
  $("goalPct").textContent = reached ? "Cel osiągnięty" : current !== null && enough ? `${Math.round(share * 100)}%` : "";
  const fact = (label, value) => `<div><span>${label}</span><b>${value}</b></div>`;
  $("goal").innerHTML =
    `<div class="bar" style="margin-top:0" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(share * 100)}"><i style="width:${share * 100}%"></i></div>
     <div class="facts">` +
    fact("Start", kg(start)) +
    fact(fromWeek ? "Śr. tygodnia" : "Ostatnia śr.", kg(current)) +
    fact("Cel", kg(target)) +
    fact(change !== null && change < 0 ? "Przybyło" : "Zrzucone", change === null ? "—" : kg(Math.abs(change))) +
    fact("Pozostało", kg(left)) + "</div>" +
    (!all.length ? '<p class="note">Dodaj pierwszy pomiar wagi w zakładce „Dziś”.</p>'
      : !enough ? '<p class="note">Postęp pojawi się po drugim pomiarze lub po wpisaniu wagi startowej.</p>' : "");
}

function renderChart() {
  const target = State.data.settings.targetWeight, withGoal = State.chartMode === "goal";
  document.querySelectorAll("[data-mode]").forEach(b => {
    const on = b.dataset.mode === State.chartMode;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  const mondays = [...new Set(weights().map(w => Dates.monday(w.date)))].slice(-26);
  if (!mondays.length) {
    $("chart").innerHTML = '<p class="empty">Brak pomiarów. Wpisz wagę w zakładce „Dziś”.</p>';
    $("chartHint").textContent = "";
    return;
  }
  const points = mondays.map(m => ({ monday: m, kg: weekStats(m).weight }));
  const first = points[0], last = points[points.length - 1];
  const domain = points.map(p => p.kg).concat(withGoal ? [target] : []);
  const min = Math.min(...domain), max = Math.max(...domain);
  const pad = Math.max(0.3, (max - min) * 0.08);
  const lo = Math.floor(min - pad), hi = Math.ceil(max + pad);

  const W = 330, H = 180, L = 30, R = 8, T = 14, B = 22;
  const span = Dates.diff(first.monday, last.monday);
  const x = p => span ? L + Dates.diff(first.monday, p.monday) / span * (W - L - R) : L + (W - L - R) / 2;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);

  const grid = [hi, (hi + lo) / 2, lo].map(v =>
    `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#262629"/>` +
    `<text x="0" y="${y(v) + 4}">${String(v).replace(".", ",")}</text>`).join("");
  const goal = target >= lo && target <= hi
    ? `<line x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}" stroke="#8A8A8F" stroke-dasharray="4 4"/>` +
      `<text x="${L + 2}" y="${y(target) - 5}">Cel ${fmtKg(target)} kg</text>`
    : "";
  const line = points.length > 1
    ? `<polyline fill="none" stroke="#6B9080" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${points.map(p => x(p).toFixed(1) + "," + y(p.kg).toFixed(1)).join(" ")}"/>`
    : "";
  const dots = points.map(p => `<circle cx="${x(p).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="3" fill="#6B9080"/>`).join("");
  const labels = points.length > 1
    ? `<text x="${L}" y="${H - 4}">${Dates.short(first.monday)}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${Dates.short(last.monday)}</text>`
    : `<text x="${x(first)}" y="${H - 4}" text-anchor="middle">${Dates.short(first.monday)}</text>`;

  $("chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Wykres średniej wagi tygodniowej w kilogramach, cel ${fmtKg(target)} kg">${grid}${goal}${line}${dots}${labels}</svg>`;
  $("chartHint").textContent = `Ostatnio: ${fmtKg(last.kg)} kg`;
}

function renderHeatmap() {
  const WEEKS = 14;
  const startMonday = Dates.monday(State.data.settings.startDate);
  let from = Dates.add(Dates.monday(State.today), -7 * (WEEKS - 1));
  // once the challenge is running, begin the grid at its first week
  if (State.today >= State.data.settings.startDate && startMonday > from) from = startMonday;

  let html = "";
  for (let i = 0; i < WEEKS * 7; i++) {
    const date = Dates.add(from, i);
    if (date > State.today) { html += '<button type="button" class="future" disabled aria-hidden="true"></button>'; continue; }
    const day = State.day(date), score = habitScore(date);
    const cls = [
      day.closed ? (score <= 2 ? "l1" : score <= 4 ? "l2" : "l3") : hasData(day) ? "open" : "",
      date === State.today ? "today" : "",
      date === State.heatDate ? "sel" : ""
    ].join(" ");
    html += `<button type="button" class="${cls}" data-date="${date}" aria-label="${Dates.short(date)}: ${statusOf(day)[1]}"></button>`;
  }
  $("heat").innerHTML = html;
  $("heatFrom").textContent = Dates.short(from);
  $("heatTo").textContent = Dates.short(Dates.add(from, WEEKS * 7 - 1));
  const n = streak();
  $("streak").textContent = `Seria: ${n} ${n === 1 ? "dzień" : "dni"}`;
  renderHeatDetail();
}

function renderHeatDetail() {
  const date = State.heatDate;
  $("heatDetail").hidden = !date;
  if (!date) return;
  const d = State.day(date);
  const fact = (label, value) => `<div><span>${label}</span><b>${value}</b></div>`;
  const yesNo = v => v === undefined ? "—" : v ? "Tak" : "Nie";
  $("heatDetail").innerHTML =
    `<div class="top"><span>${Dates.format(date, { weekday: "short", day: "numeric", month: "long" })}</span>${badge(d)}</div>
     <div class="facts">` +
    fact("Waga", d.weight !== undefined ? fmtKg(d.weight) + " kg" : "—") +
    fact("Kroki", d.steps !== undefined ? fmtInt(d.steps) : "—") +
    fact("Siłownia", d.gym ? "Tak" : "—") +
    fact("Strony", d.pages ?? "—") +
    fact("Deficyt", yesNo(d.deficit)) +
    fact("Sen 7h+", yesNo(d.sleep)) +
    fact("Nawodnienie", yesNo(d.hydration)) +
    `</div><button type="button" class="wide" data-open="${date}">Otwórz dzień</button>`;
}

function renderHistory() {
  const dates = Object.keys(State.data.days).filter(d => d <= State.today).sort().reverse();
  $("history").innerHTML = dates.length
    ? dates.slice(0, State.historyLimit).map(d => dayRow(d, true)).join("")
    : '<p class="empty">Brak zapisanych dni.</p>';
  $("more").hidden = dates.length <= State.historyLimit;
}

function renderProgress() {
  const s = State.data.settings, last = State.data.meta.lastExport;
  renderGoal();
  renderChart();
  renderHeatmap();
  renderHistory();
  setInput($("sTarget"), fmtKg(s.targetWeight));
  setInput($("sStartWeight"), s.startWeight === null ? "" : fmtKg(s.startWeight));
  const first = weights()[0];
  $("sStartWeight").placeholder = first ? `Pierwszy pomiar: ${fmtKg(first.kg)}` : "Pierwszy pomiar";
  setInput($("sStart"), s.startDate);
  setInput($("sDuration"), s.duration);
  setInput($("sReading"), s.readingGoal);
  setInput($("sSteps"), s.stepGoal);
  $("backupStatus").textContent = last
    ? `Ostatni eksport: ${Dates.format(last, { day: "numeric", month: "long", year: "numeric" })}`
    : "Nie masz jeszcze kopii zapasowej.";
}

function render() {
  renderAlert();
  ({ today: renderToday, week: renderWeek, progress: renderProgress })[State.tab]();
}

/* ==========================================================
   7. EVENTS
   ========================================================== */
async function exportData() {
  const previous = State.data.meta.lastExport;
  State.data.meta.lastExport = State.today;
  const name = `winter-arc-${State.today}.json`;
  const blob = new Blob([JSON.stringify(State.data, null, 2)], { type: "application/json" });
  try {
    const file = new File([blob], name, { type: "application/json" });
    const touch = navigator.maxTouchPoints > 0;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });   // iOS share sheet → "Zachowaj w Plikach"
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    Storage.save(State.data);
    render();
  } catch (e) {
    State.data.meta.lastExport = previous;
    if (e.name !== "AbortError") $("backupStatus").textContent = "Eksport się nie udał. Spróbuj ponownie.";
  }
}

async function readImport(file) {
  State.pendingImport = null;
  $("importConfirm").hidden = true;
  try {
    const data = Storage.normalize(JSON.parse(await file.text()));
    State.pendingImport = data;
    const count = Object.keys(data.days).length;
    $("importInfo").textContent =
      `Plik zawiera dni z wpisami: ${count}. Obecnie w aplikacji: ${Object.keys(State.data.days).length}. Import zastąpi wszystkie dane i ustawienia.`;
    $("importConfirm").hidden = false;
  } catch (e) {
    $("backupStatus").textContent = e.message === "newer"
      ? "Ten plik pochodzi z nowszej wersji aplikacji."
      : "To nie jest poprawna kopia Winter Arc. Nic nie zmieniono.";
  }
}

function finishImport(accept) {
  const data = State.pendingImport;
  State.pendingImport = null;
  $("importConfirm").hidden = true;
  if (!accept || !data) return;
  const ok = Storage.replace(data);
  if (ok) State.data = data;
  render();
  $("backupStatus").textContent = ok ? "Dane zaimportowane." : "Import się nie udał. Dane bez zmian.";
}

function selectDate(date) {
  if (document.activeElement) document.activeElement.blur();  // commit the old day first
  State.selected = date > State.today ? State.today : date;
  State.confirmClose = false;
  render();
}

function bindNumber(id, key, decimals) {
  const el = $(id);
  let before = null;
  el.addEventListener("focus", () => { before = State.day(State.selected)[key] ?? null; });
  el.addEventListener("input", () => {
    const value = clean(el.value, LIMITS[key], decimals);
    // half-typed or out-of-range text falls back to the value from before editing
    State.setField(State.selected, key, value !== null || el.value.trim() === "" ? value : before);
    renderToday();
  });
  el.addEventListener("blur", renderToday);  // show the last valid value
}

function bindSetting(id, key) {
  $(id).addEventListener("change", e => {
    const text = e.target.value.trim();
    let value;
    if (key === "startDate") value = Dates.isValid(text) ? text : null;
    else value = clean(text, key.endsWith("Weight") ? LIMITS.weight : LIMITS[key], key.endsWith("Weight") ? 1 : 0);
    // start weight is the only setting that may be cleared
    if (value !== null || (key === "startWeight" && text === "")) State.setSetting(key, value);
    const saved = State.data.settings[key];
    e.target.value = saved === null ? "" : key.endsWith("Weight") ? fmtKg(saved) : saved;
    render();
  });
}

function showTab(tab) {
  if (document.activeElement) document.activeElement.blur();
  State.tab = tab;
  State.confirmClose = false;
  document.querySelectorAll("nav button").forEach(o => o.setAttribute("aria-selected", String(o.dataset.tab === tab)));
  for (const t of ["today", "week", "progress"]) $("tab-" + t).hidden = t !== tab;
  render();
  window.scrollTo(0, 0);
}

function openDay(date) {
  selectDate(date);
  showTab("today");
}

/* Moves to the new day if the app stayed open past midnight. */
function refreshToday() {
  const now = Dates.today();
  if (now === State.today) return;
  const followed = State.selected === State.today;
  if (document.activeElement) document.activeElement.blur();
  State.today = now;
  if (followed || State.selected > now) State.selected = now;
  render();
}

function init() {
  State.data = Storage.load();
  State.today = State.selected = Dates.today();

  $("toggles").innerHTML = HABITS.map(h => `
    <div class="toggle" role="group" aria-label="${h.label}">
      <span>${h.label}</span>
      <div class="seg">
        <button type="button" data-habit="${h.key}" data-value="1">Tak</button>
        <button type="button" class="no" data-habit="${h.key}" data-value="0">Nie</button>
      </div>
    </div>`).join("");

  $("toggles").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const value = b.dataset.value === "1";
    const current = State.day(State.selected)[b.dataset.habit];
    State.setField(State.selected, b.dataset.habit, current === value ? null : value);  // tap again to clear
    renderToday();
  });

  bindNumber("weight", "weight", 1);
  bindNumber("steps", "steps", 0);
  bindNumber("pages", "pages", 0);

  document.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => {
    $("pages").blur();
    const total = Math.min(LIMITS.pages[1], (State.day(State.selected).pages || 0) + Number(b.dataset.add));
    State.setField(State.selected, "pages", total);
    renderToday();
  }));

  $("gym").addEventListener("click", () => {
    State.setField(State.selected, "gym", State.day(State.selected).gym ? null : true);
    renderToday();
  });

  $("prevDay").addEventListener("click", () => selectDate(Dates.add(State.selected, -1)));
  $("nextDay").addEventListener("click", () => selectDate(Dates.add(State.selected, 1)));
  $("goToday").addEventListener("click", () => selectDate(State.today));

  document.querySelectorAll("nav button").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));

  $("closeDay").addEventListener("click", () => {
    if (document.activeElement) document.activeElement.blur();
    if (hasData(State.day(State.selected))) State.setClosed(State.selected, true);
    else State.confirmClose = true;
    renderToday();
  });
  $("closeYes").addEventListener("click", () => { State.setClosed(State.selected, true); renderToday(); });
  $("closeNo").addEventListener("click", () => { State.confirmClose = false; renderToday(); });
  $("reopenDay").addEventListener("click", () => { State.setClosed(State.selected, false); renderToday(); });

  const moveWeek = step => {
    const current = Dates.monday(State.today);
    const next = Dates.add(State.week || current, 7 * step);
    State.week = next >= current ? null : next;
    renderWeek();
  };
  $("prevWeek").addEventListener("click", () => moveWeek(-1));
  $("nextWeek").addEventListener("click", () => moveWeek(1));

  document.querySelector("main").addEventListener("click", e => {
    const open = e.target.closest("[data-open]");
    if (open) { openDay(open.dataset.open); return; }
    const cell = e.target.closest("[data-date]");
    if (cell) {
      State.heatDate = State.heatDate === cell.dataset.date ? null : cell.dataset.date;
      renderHeatmap();
    }
  });
  $("more").addEventListener("click", () => { State.historyLimit += 14; renderHistory(); });
  document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => {
    State.chartMode = b.dataset.mode;
    renderChart();
  }));

  bindSetting("sTarget", "targetWeight");
  bindSetting("sStartWeight", "startWeight");
  bindSetting("sStart", "startDate");
  bindSetting("sDuration", "duration");
  bindSetting("sReading", "readingGoal");
  bindSetting("sSteps", "stepGoal");

  $("exportBtn").addEventListener("click", exportData);
  $("importBtn").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) readImport(file);
  });
  $("importYes").addEventListener("click", () => finishImport(true));
  $("importNo").addEventListener("click", () => finishImport(false));

  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") e.target.blur();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshToday(); });
  window.addEventListener("pageshow", refreshToday);
  setInterval(refreshToday, 60000);

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  registerServiceWorker();
}

/* Offline support. Skipped for file:// and sandboxed previews, where it cannot work. */
function registerServiceWorker() {
  try {
    const local = ["localhost", "127.0.0.1"].includes(location.hostname);
    if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || local)) return;
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(reg => {
      // a Home Screen app can stay in memory for days, so check again on resume
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) reg.update().catch(() => {});
      });
    }).catch(() => {});
  } catch (e) { /* the app works without it */ }
}

init();
