"use strict";

/* ==========================================================
   1. PLAN  (fixed; edit here to change it)
   ========================================================== */
const STORAGE_KEY = "gym_tracker_state_v1";
const LEGACY_KEY = "winterArc.v1";       // older app: body weights are copied once, never deleted
const SCHEMA_VERSION = 1;

const M = { quad: "Czworogłowy", glute: "Pośladki", ham: "Dwugłowy", abs: "Brzuch", chest: "Klatka piersiowa",
  delts: "Barki", tri: "Triceps", back: "Plecy", bi: "Biceps", fore: "Przedramiona" };
const muscles = (primary, secondary = []) =>
  Object.fromEntries([...primary.map(k => [M[k], 1]), ...secondary.map(k => [M[k], 0.5])]);

/* type: reps | dist | bw */
const ex = (name, type, min, max, step, mus, extra = {}) => ({ name, type, min, max, step, muscles: mus, perHand: false, side: "", ...extra });
const EXERCISES = {
  squat_barbell: ex("Przysiad ze sztangą", "reps", 5, 6, 5, muscles(["quad", "glute"], ["ham", "abs"])),
  incline_bench_barbell: ex("Wyciskanie na skosie (sztanga)", "reps", 8, 10, 2.5, muscles(["chest"], ["delts", "tri"])),
  tbar_row: ex("Wiosłowanie T-Bar", "reps", 8, 10, 2.5, muscles(["back"], ["bi", "delts"])),
  walking_lunges_db: ex("Wykroki chodzone (hantle)", "reps", 8, 10, 2.5, muscles(["quad", "glute"], ["ham", "abs"]), { perHand: true, side: "na nogę" }),
  lateral_raise_db: ex("Wznosy bokiem (hantle)", "reps", 12, 15, 2.5, muscles(["delts"]), { perHand: true }),
  pallof_press: ex("Pallof Press", "reps", 12, 12, 2.5, muscles(["abs"], ["delts"]), { side: "na stronę" }),
  deadlift_trap_bar: ex("Martwy ciąg (Trap Bar)", "reps", 5, 6, 5, muscles(["glute", "quad"], ["ham", "back", "fore"])),
  ohp_barbell: ex("OHP (wyciskanie żołnierskie)", "reps", 6, 8, 2.5, muscles(["delts"], ["tri", "abs"])),
  lat_pulldown_wide: ex("Ściąganie drążka (Lat Pulldown)", "reps", 8, 10, 2.5, muscles(["back"], ["bi", "delts"])),
  hip_thrust: ex("Hip Thrust", "reps", 10, 10, 5, muscles(["glute"], ["ham", "quad"])),
  triceps_pushdown: ex("Prostowanie ramion (Triceps Pushdown)", "reps", 10, 12, 2.5, muscles(["tri"])),
  cable_bicep_curl: ex("Uginanie ramion na wyciągu", "reps", 10, 12, 2.5, muscles(["bi"])),
  farmers_walk: ex("Spacer farmera", "dist", 30, 40, 2.5, muscles(["fore", "back"], ["abs", "delts", "glute"]), { perHand: true }),
  light_squat_barbell: ex("Lżejszy przysiad", "reps", 6, 8, 2.5, muscles(["quad", "glute"], ["ham", "abs"])),
  incline_bench_db: ex("Wyciskanie na skosie (hantle)", "reps", 10, 12, 2.5, muscles(["chest"], ["delts", "tri"]), { perHand: true }),
  lat_pulldown_close: ex("Ściąganie drążka wąsko", "reps", 8, 10, 2.5, muscles(["back"], ["bi", "delts"])),
  face_pull: ex("Face Pull", "reps", 12, 15, 2.5, muscles(["delts"], ["back"])),
  suitcase_carry: ex("Suitcase Carry", "dist", 30, 30, 2.5, muscles(["abs", "fore"], ["back", "glute"]), { side: "na stronę", singleHand: true }),
  hanging_leg_raise: ex("Wznosy nóg w zwisie", "bw", 0, 0, 2.5, muscles(["abs"], ["fore"]))
};
/* [exercise id, warmup sets, working sets] */
const SPLITS = [
  { id: "A", name: "SPLIT A", items: [["squat_barbell",4,4], ["incline_bench_barbell",3,3], ["tbar_row",2,3], ["walking_lunges_db",0,3], ["lateral_raise_db",0,3], ["pallof_press",0,3]] },
  { id: "B", name: "SPLIT B", items: [["deadlift_trap_bar",4,4], ["ohp_barbell",1,3], ["lat_pulldown_wide",1,3], ["hip_thrust",1,3], ["triceps_pushdown",0,3], ["cable_bicep_curl",0,3], ["farmers_walk",0,3]] },
  { id: "C", name: "SPLIT C", items: [["light_squat_barbell",4,3], ["incline_bench_db",1,3], ["lat_pulldown_close",1,3], ["face_pull",0,3], ["lateral_raise_db",0,4], ["suitcase_carry",0,3], ["hanging_leg_raise",0,3]] }
];

/* ==========================================================
   2. DATES AND FORMATTING  (local calendar days)
   ========================================================== */
const Dates = {
  iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); },
  parse(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); },
  isValid(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && Dates.iso(Dates.parse(s)) === s; },
  today() { return Dates.iso(new Date()); },
  format(s, opts) { return new Intl.DateTimeFormat("pl-PL", opts).format(Dates.parse(s)); },
  short(s) { return Dates.format(s, { day: "numeric", month: "short" }); },
  long(s) { return Dates.format(s, { day: "numeric", month: "short", year: "numeric" }); },
  time(ms) { const d = new Date(ms); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
};
const num = (v, max = 2) => v.toLocaleString("pl-PL", { maximumFractionDigits: max });
const kg1 = v => v.toLocaleString("pl-PL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signed = v => (v > 0 ? "+" : v < 0 ? "−" : "±") + kg1(Math.abs(v));
const mmss = sec => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* "92,4" and "92.4" are both accepted. Returns null when empty, invalid or out of range. */
function parseNum(value, min, max, decimals) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const n = Number(String(value).replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

/* ==========================================================
   3. PROGRESSION AND CALCULATIONS  (pure functions)
   ========================================================== */
const Progression = (() => {
  const tidy = v => Math.round(v * 100) / 100;
  const roundToStep = (x, step) => Math.round((Math.round(x / step) * step) * 10) / 10;
  /* A real plate or dumbbell weight (multiple of 0.5 kg, e.g. 12 or 52.5) is kept as lifted.
     Only odd values such as 81.25 are snapped to the step. */
  const base = (x, step) => Number.isInteger(tidy(x * 2)) ? x : roundToStep(x, step);

  /* sets: completed working sets [{w, r}] of the previous session */
  function evaluate({ type, sets, required, max, step }) {
    if (!sets || !sets.length) return null;
    const values = sets.map(s => s.r);
    if (type === "bw") return { kind: "bw", values, total: values.reduce((a, b) => a + b, 0) };
    const heaviest = Math.max(...sets.map(s => s.w));
    const top = base(heaviest, step);
    const reason = sets.length < required ? "short"
      : values.some(v => v < max) ? "below"
      : sets.some(s => s.w < heaviest) ? "mixed" : "all";
    return { kind: reason === "all" ? "increase" : "stay", reason, top, next: tidy(top + step), values, step, max, required };
  }

  /* kg volume of one set; carries and bodyweight count as 0 kg */
  const setVolume = (x, s) => x.type !== "reps" ? 0 : s.w * s.r * (x.perHand ? 2 : 1) * (x.side ? 2 : 1);
  const setMeters = (x, s) => x.type !== "dist" ? 0 : s.r * (x.side ? 2 : 1);

  return { roundToStep, evaluate, setVolume, setMeters };
})();

const workingSets = entry => entry.sets.filter(s => !s.warm && s.done && s.r !== null && (EXERCISES[entry.exId].type === "bw" || s.w !== null));

function totals(workout) {
  let volume = 0, meters = 0, sets = 0, reps = 0, allPoints = 0;
  const points = {};
  for (const entry of workout.exercises) {
    const x = EXERCISES[entry.exId];
    for (const s of workingSets(entry)) {
      sets++;
      volume += Progression.setVolume(x, s);
      meters += Progression.setMeters(x, s);
      if (x.type === "bw") reps += s.r;
      for (const [muscle, p] of Object.entries(x.muscles)) { points[muscle] = (points[muscle] || 0) + p; allPoints += p; }
    }
  }
  const muscleShare = Object.entries(points)
    .map(([name, p]) => ({ name, points: p, percent: p / allPoints * 100 }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "pl"));
  return { volume, meters, sets, reps, muscles: muscleShare };
}

/* ----- personal records (completed workouts and completed working sets only) ----- */
const epley1rm = (w, r) => r === 1 ? w : w * (1 + r / 30);

function exerciseStats(exId, workouts) {
  const x = EXERCISES[exId];
  const sessions = workouts
    .map(w => ({ date: w.date, completedAt: w.completedAt, sets: w.exercises.filter(e => e.exId === exId).flatMap(workingSets) }))
    .filter(s => s.sets.length)
    .sort((a, b) => b.date.localeCompare(a.date) || b.completedAt - a.completedAt);     // newest first
  if (!sessions.length) return null;
  const all = sessions.flatMap(s => s.sets.map(set => ({ w: set.w, r: set.r, date: s.date })));
  /* Highest by each score in turn; "all" is newest first, so a full tie keeps the newer set. */
  const best = (list, ...scores) => list.reduce((top, item) => {
    for (const score of scores) {
      const diff = score(item) - score(top);
      if (Math.abs(diff) > 1e-9) return diff > 0 ? item : top;
    }
    return top;
  });
  const out = { type: x.type, recent: sessions.slice(0, 3) };
  if (x.type === "bw") {
    out.bestSet = best(all, s => s.r);
    out.bestTotal = best(sessions.map(s => ({ date: s.date, total: s.sets.reduce((a, v) => a + v.r, 0) })), s => s.total);
    return out;
  }
  out.bestVolume = best(all, s => x.type === "dist" ? s.w * s.r : Progression.setVolume(x, s), s => s.w);
  out.heaviest = best(all, s => s.w, s => s.r);
  const liftable = x.type === "reps" ? all.filter(s => s.w > 0 && s.r >= 1) : [];
  out.best1rm = liftable.length ? best(liftable, s => epley1rm(s.w, s.r), s => -s.r) : null;
  return out;
}

/* ==========================================================
   4. STORAGE
   ========================================================== */
const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);

const Storage = {
  problem: "",
  locked: false,   // true = never overwrite what is already stored

  defaults() {
    return { schemaVersion: SCHEMA_VERSION, app: "moje-treningi", workouts: [], activeWorkout: null,
             bodyWeights: {}, targetWeight: 85, exerciseSteps: {}, lastExport: null };
  },

  cleanWorkout(w, active) {
    if (!isObj(w) || typeof w.id !== "string" || !/^[\w-]{1,60}$/.test(w.id) || !Dates.isValid(w.date) ||
        !SPLITS.some(s => s.id === w.split) || !Array.isArray(w.exercises)) return null;
    const stamp = v => Number.isFinite(v) && v > 0 ? v : null;
    const out = {
      id: w.id, split: w.split, date: w.date, startedAt: stamp(w.startedAt) || Date.now(), completedAt: stamp(w.completedAt),
      exercises: w.exercises.filter(e => isObj(e) && Object.hasOwn(EXERCISES, e.exId) && Array.isArray(e.sets)).map(e => ({
        exId: e.exId,
        mode: e.mode === "increase" || e.mode === "stay" ? e.mode : null,
        sets: e.sets.filter(isObj).map(s => ({
          w: parseNum(s.w, 0, 1000, 2), r: parseNum(s.r, 0, 10000, 0),
          warm: s.warm === true, done: s.done === true, edited: s.edited === true
        }))
      }))
    };
    return active || out.completedAt ? out : null;
  },

  cleanWeights(raw) {
    const out = {};
    for (const [date, value] of Object.entries(isObj(raw) ? raw : {})) {
      const kg = parseNum(value, 30, 300, 1);
      if (Dates.isValid(date) && kg !== null) out[date] = kg;
    }
    return out;
  },

  /* Missing fields get defaults, so older states keep their workouts. Throws on foreign files. */
  normalize(raw) {
    if (!isObj(raw) || !Number.isInteger(raw.schemaVersion) || !Array.isArray(raw.workouts)) throw new Error("format");
    if (raw.schemaVersion > SCHEMA_VERSION) throw new Error("newer");
    const data = Storage.defaults();
    data.workouts = raw.workouts.map(w => Storage.cleanWorkout(w, false)).filter(Boolean);
    data.activeWorkout = Storage.cleanWorkout(raw.activeWorkout, true);
    data.bodyWeights = Storage.cleanWeights(raw.bodyWeights);
    data.targetWeight = parseNum(raw.targetWeight, 30, 300, 1) ?? 85;
    for (const [id, step] of Object.entries(isObj(raw.exerciseSteps) ? raw.exerciseSteps : {})) {
      if (Object.hasOwn(EXERCISES, id) && (step === 2.5 || step === 5)) data.exerciseSteps[id] = step;
    }
    if (Dates.isValid(raw.lastExport)) data.lastExport = raw.lastExport;
    return data;
  },

  /* Body weights and goal from a Winter Arc state or backup. */
  fromLegacy(raw) {
    if (!isObj(raw) || !isObj(raw.days) || !Number.isInteger(raw.schemaVersion)) return null;
    const perDay = Object.fromEntries(Object.entries(raw.days).map(([d, v]) => [d, isObj(v) ? v.weight : null]));
    return { bodyWeights: Storage.cleanWeights(perDay), targetWeight: parseNum(raw.settings && raw.settings.targetWeight, 30, 300, 1) };
  },

  load() {
    let text = null;
    try { text = localStorage.getItem(STORAGE_KEY); }
    catch (e) { Storage.locked = true; Storage.problem = "Pamięć przeglądarki jest niedostępna. Wpisy nie zostaną zapisane."; return Storage.defaults(); }
    if (text !== null) {
      try { return Storage.normalize(JSON.parse(text)); }
      catch (e) {
        Storage.locked = true;
        Storage.problem = "Nie udało się odczytać zapisanych danych. Nic nie zostało nadpisane. Możesz zaimportować kopię w zakładce „Moje treningi”.";
        return Storage.defaults();
      }
    }
    const data = Storage.defaults();
    try {
      const old = Storage.fromLegacy(JSON.parse(localStorage.getItem(LEGACY_KEY)));
      if (old) {
        data.bodyWeights = old.bodyWeights;
        data.targetWeight = old.targetWeight ?? data.targetWeight;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
    } catch (e) { /* no usable older data */ }
    return data;
  },

  save() {
    if (Storage.locked) return false;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
    catch (e) { Storage.problem = "Nie udało się zapisać danych. Wyeksportuj kopię zapasową."; renderAlert(); return false; }
  }
};

/* ==========================================================
   5. STATE AND QUERIES
   ========================================================== */
let state = null;                      // persisted
const ui = {                           // not persisted
  tab: "routines", session: false, detail: null, confirm: null, message: "", hint: null,
  chart: "goal", point: null, formDate: null, formKg: "", weightMsg: "", backupMsg: "", pendingImport: null, howOpen: false
};

const split = id => SPLITS.find(s => s.id === id);
const stepOf = id => state.exerciseSteps[id] || EXERCISES[id].step;
const byTime = (a, b) => a.date.localeCompare(b.date) || a.completedAt - b.completedAt;

/* Latest completed session with a working set of this exercise, strictly before the given point. */
function previousSession(exId, before) {
  const list = [...state.workouts].sort(byTime).reverse();
  for (const w of list) {
    if (before && !(w.date < before.date || (w.date === before.date && w.completedAt < before.completedAt))) continue;
    const sets = w.exercises.filter(e => e.exId === exId).flatMap(workingSets);
    if (sets.length) return { date: w.date, sets };
  }
  return null;
}

function planFor(exId, working, before) {
  const x = EXERCISES[exId], last = previousSession(exId, before);
  const result = last && Progression.evaluate({ type: x.type, sets: last.sets, required: working, max: x.max, step: stepOf(exId) });
  return { last, result };
}

const activeBefore = () => ({ date: state.activeWorkout.date, completedAt: Infinity });
const workingCount = entry => split(state.activeWorkout.split).items.find(i => i[0] === entry.exId)[2];
const entryPlan = entry => planFor(entry.exId, workingCount(entry), activeBefore());
const modeOf = (entry, result) => !result || result.kind === "bw" ? null : entry.mode || result.kind;

/* Fills unchecked, untouched working sets with the chosen target weight. */
function prefill(entry) {
  if (EXERCISES[entry.exId].type === "bw") return;
  const { result } = entryPlan(entry);
  const target = !result ? null : modeOf(entry, result) === "increase" ? result.next : result.top;
  for (const s of entry.sets) if (!s.warm && !s.done && !s.edited) s.w = target;
}

/* ----- text ----- */
const unit = x => x.type === "dist" ? "m" : "powt.";
const rangeText = x => x.type === "bw" ? "MAX" : (x.min === x.max ? `${x.min}` : `${x.min}–${x.max}`) + " " + unit(x);
const sameSets = sets => sets.every(s => s.w === sets[0].w && s.r === sets[0].r);
const setText = (s, x) => x.type === "bw" ? `${s.r}` : `${num(s.w)}×${s.r}${x.type === "dist" ? " m" : ""}`;
const sum = sets => sets.reduce((a, s) => a + s.r, 0);

function lastText(sets, x) {
  if (x.type === "bw") return `${sets.map(s => s.r).join(", ")} (suma ${sum(sets)})`;
  if (sameSets(sets)) return `${sets.length} × ${num(sets[0].w)} kg × ${sets[0].r} ${unit(x)}`;
  return sets.map(s => setText(s, x)).join(", ");
}

function cue(exId, working) {
  const x = EXERCISES[exId], { last, result } = planFor(exId, working);
  if (!result) return "Pierwszy zapis — brak danych";
  const s = last.sets;
  if (x.type === "bw") return `ost. ${s.map(v => v.r).join(", ")} (suma ${result.total}) → cel ≥ ${result.total + 1}`;
  const before = sameSets(s) ? `${s.length}×${num(s[0].w)}×${s[0].r}`
    : s.every(v => v.w === s[0].w) ? `${num(s[0].w)}×${s.map(v => v.r).join(", ")}`
    : s.map(v => setText(v, x)).join(", ");
  return `ost. ${before}${x.type === "dist" ? " m" : ""} → ` +
    (result.kind === "increase" ? `+${num(result.step)} kg (${num(result.next)} kg)` : `zostań na ${num(result.top)} kg`);
}

function reasonText(result, x) {
  const list = result.values.join(", ");
  return {
    all: `Wszystkie serie osiągnęły limit ${result.max} ${unit(x)}`,
    short: `Niepełna liczba serii (${result.values.length} z ${result.required}).`,
    below: `Min. jedna seria poniżej ${result.max} ${unit(x)} (${list})`,
    mixed: `Różne ciężary — wyrównaj wszystkie serie do ${num(result.top)} kg.`
  }[result.reason];
}

/* ==========================================================
   6. UI RENDER
   ========================================================== */
const $ = id => document.getElementById(id);
const btn = (act, label, attrs = "", cls = "") => `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${label}</button>`;
const confirmBox = (text, yes, attrs = "") =>
  `<div class="inline"><p>${text}</p><div class="row2">${btn(yes, "Tak", attrs, "on")}${btn("cancel", "Nie")}</div></div>`;
const summaryCard = (label, value, cls = "") => `<div class="card"><span>${label}</span><b class="${cls}">${value}</b></div>`;

function renderAlert() {
  $("alert").hidden = !Storage.problem;
  $("alert").textContent = Storage.problem;
}

/* ----- exercise artwork ----- */
const STAR = document.querySelector(".apphead .mark").outerHTML;
const empty = text => `<p class="empty">${STAR}<span>${text}</span></p>`;
/* Cells of the 5x4 Gemini sheet, read left to right. */
const SPRITE_FILE = "Gemini_Generated_Image_1cef75083175148d.jpeg";
const SPRITE = ["squat_barbell", "incline_bench_barbell", "tbar_row", "walking_lunges_db", "lateral_raise_db",
  "pallof_press", "deadlift_trap_bar", "ohp_barbell", "lat_pulldown_wide", "hip_thrust",
  "triceps_pushdown", "cable_bicep_curl", "farmers_walk", "light_squat_barbell", "incline_bench_db",
  "lat_pulldown_close", "face_pull", "suitcase_carry", "hanging_leg_raise"];
function renderExerciseArt(exerciseId, sizeClass) {
  const i = SPRITE.indexOf(exerciseId);
  if (i < 0) return "";
  const col = i % 5, row = Math.floor(i / 5);
  const cw = 0.174;                    // szerokość jednego kafelka (ułamek całego obrazka)
  const x0 = 0.031 + col * 0.191;      // lewa krawędź kolumny (krok między kolumnami: 0.191)
  const cy = 0.160 + row * 0.235;      // pionowy środek ilustracji (bez górnego napisu EX-XX)
  return `<span class="art ${sizeClass}" data-ex="${exerciseId}" aria-hidden="true"><img src="./${SPRITE_FILE}" alt="" decoding="async" style="width:${(100 / cw).toFixed(2)}%;transform:translate(${(-x0 * 100).toFixed(3)}%,${(-cy * 100).toFixed(3)}%)"></span>`;
}
let previewOpener = null;

const prCard = (label, value, sub) => `<div class="pr"><span>${label}</span><b>${value}</b><small>${sub}</small></div>`;

function recordsHtml(x, stats) {
  if (!stats) return '<p class="empty">Brak zapisanych serii roboczych dla tego ćwiczenia.</p>';
  const day = s => Dates.long(s.date);
  const side = x.side ? " " + x.side : "";
  if (x.type === "bw") {
    return prCard("Najlepsza seria", `${stats.bestSet.r} powt.`, day(stats.bestSet)) +
      prCard("Najlepsza suma w treningu", `${stats.bestTotal.total} powt.`, day(stats.bestTotal));
  }
  const v = stats.bestVolume, h = stats.heaviest;
  const volumeSet = `${num(v.w)} kg × ${v.r} ${unit(x)}${side}`;
  const counted = [x.perHand ? "obydwie ręce" : "", x.side ? "obie strony" : ""].filter(Boolean).join(", ");
  const volumeSub = x.type === "dist" ? `${num(v.w * v.r, 0)} kg·m · ${day(v)}`
    : `${num(Progression.setVolume(x, v))} kg · ${day(v)}${counted ? " · " + counted : ""}`;
  let html = prCard("Najlepsza objętość", volumeSet, volumeSub) +
    prCard("Największy ciężar", `${num(h.w)} kg${x.perHand ? " <em>na rękę</em>" : ""}`, `× ${h.r} ${unit(x)} · ${day(h)}`);
  if (x.type === "dist") return html + prCard("Najlepszy 1RM", "Nie dotyczy", "Nie liczy się dla ćwiczeń na dystans");
  const m = stats.best1rm;
  if (!m) return html + prCard("Najlepszy 1RM", "—", "Potrzebna seria z ciężarem powyżej 0 kg");
  return html + prCard("Najlepszy 1RM", `${num(epley1rm(m.w, m.r), 1)} kg`,
    (m.r === 1 ? `wykonane bezpośrednio (1 powt.) · ${day(m)}` : `szacowane z: ${num(m.w)} kg × ${m.r} powt. · ${day(m)}`) +
    (m.r > 12 ? "<br>Wynik z wyższego zakresu powtórzeń jest przybliżony." : ""));
}

/* One modal for every entry point. It only reads data, so a running workout is left alone. */
function openExerciseModal(exId, splitId = null, opener = null) {
  const x = EXERCISES[exId];
  const item = splitId && split(splitId) && split(splitId).items.find(i => i[0] === exId);
  const target = item ? `${item[1] ? `${item[1]} rozgrz. + ` : ""}${item[2]} rob. · ${rangeText(x)}` : rangeText(x);
  const tags = [x.perHand ? "na rękę" : "", x.singleHand ? "jedna ręka" : "", x.side].filter(Boolean);
  const stats = exerciseStats(exId, state.workouts);
  const recent = !stats ? "" : `<h3>Ostatnie wyniki</h3><ul class="recent">${stats.recent.map(s =>
    `<li><span>${Dates.long(s.date)}</span><b>${s.sets.map(v => setText(v, x)).join(", ")}</b></li>`).join("")}</ul>`;
  const points = Object.entries(x.muscles).sort((a, b) => b[1] - a[1])
    .map(([name, p]) => `<li><span>${name}</span><b>${kg1(p)} pkt</b></li>`).join("");
  previewOpener = opener;
  $("preview").innerHTML = `<div class="sheet brk" role="dialog" aria-modal="true" aria-labelledby="previewTitle" tabindex="-1">
    ${renderExerciseArt(exId, "large")}
    <h2 id="previewTitle">${esc(x.name)}</h2>
    <p class="sub">${target}</p>
    ${tags.length ? `<div class="tags">${tags.map(v => `<span class="tag">${v}</span>`).join("")}</div>` : ""}
    <h3>Rekordy i wyniki</h3>
    ${recordsHtml(x, stats)}
    ${x.type === "reps" ? '<details><summary>Jak liczony jest 1RM?</summary><p class="note">1RM (wzór Epleya: ciężar × (1 + powt. / 30)) to szacowany ciężar na 1 powtórzenie — nie musi to być ciężar, który już faktycznie podniosłeś.</p></details>' : ""}
    ${recent}
    <h3>Partie mięśniowe</h3>
    <ul class="points">${points}</ul>
    ${btn("closePreview", "Zamknij", "", "wide")}
  </div>`;
  $("preview").hidden = false;
  $("preview").scrollTop = 0;
  document.documentElement.classList.add("locked");
  document.querySelectorAll("main, nav, .activebar").forEach(el => el.inert = true);
  $("preview").querySelector(".sheet").focus({ preventScroll: true });
}

function closePreview() {
  if ($("preview").hidden) return;
  $("preview").hidden = true;
  $("preview").innerHTML = "";
  document.documentElement.classList.remove("locked");
  document.querySelectorAll("main, nav, .activebar").forEach(el => el.inert = false);
  if (previewOpener && previewOpener.isConnected) previewOpener.focus({ preventScroll: true });
  previewOpener = null;
}

/* ----- Moje rutyny ----- */
function viewRoutines() {
  const active = state.activeWorkout;
  return "<h1>Moje rutyny</h1>" + (ui.message ? `<p class="note msg">${ui.message}</p>` : "") + SPLITS.map(s => {
    const warm = s.items.reduce((a, i) => a + i[1], 0), work = s.items.reduce((a, i) => a + i[2], 0);
    const done = state.workouts.filter(w => w.split === s.id).map(w => w.date).sort();
    const running = active && active.split === s.id;
    return `<div class="card brk">
      <div class="head"><h2>${s.name}</h2></div>
      <p class="sub">${s.items.length} ćwiczeń · ${warm} rozgrz. + ${work} rob.</p>
      <p class="sub">${done.length ? "Ostatnio: " + Dates.long(done[done.length - 1]) : "Jeszcze nie wykonano"}</p>
      ${btn(running ? "resume" : "start", running ? "Wróć do treningu" : "Rozpocznij", `data-id="${s.id}"`, "wide on")}
      <ul class="cues">${s.items.map(([id, , working]) => `<li><button type="button" data-act="exInfo" data-id="${id}" data-split="${s.id}">${renderExerciseArt(id, "thumb")}<span class="txt">${esc(EXERCISES[id].name)}<span>${cue(id, working)}</span></span></button></li>`).join("")}</ul>
    </div>`;
  }).join("");
}

/* ----- active workout ----- */
function entryHtml(entry, ei) {
  const x = EXERCISES[entry.exId];
  const { last, result } = entryPlan(entry);
  const warm = entry.sets.filter(s => s.warm).length, working = entry.sets.length - warm;
  const tags = [x.perHand ? "na rękę" : "", x.singleHand ? "jedna ręka" : "", x.side].filter(Boolean);
  const bw = x.type === "bw";

  let directive = "";
  if (result && bw) {
    directive = `<div class="directive"><b>Cel: ≥ ${result.total + 1} powt. łącznie</b><p>Ostatnio: ${result.values.join(", ")} (suma ${result.total})</p></div>`;
  } else if (result) {
    const up = result.kind === "increase", mode = modeOf(entry, result);
    const choice = (v, label) => btn("mode", label, `data-e="${ei}" data-v="${v}" aria-pressed="${mode === v}"`, mode === v ? "on" : "");
    directive = `<div class="directive ${up ? "up" : ""}">
      <b>${up ? `Zwiększ o ${num(result.step)} kg → ${num(result.next)} kg` : `Zostań na ${num(result.top)} kg`}</b>
      <p>${reasonText(result, x)}</p>
      <div class="row2">${choice("increase", `Zwiększ (+${num(result.step)} kg)`)}${choice("stay", `Zostań na ${num(result.top)} kg`)}</div>
    </div>`;
  }
  const stepper = bw ? "" : `<div class="stepper"><span>Skok (kg)</span>${[2.5, 5].map(v =>
    btn("step", num(v), `data-id="${entry.exId}" data-v="${v}" aria-pressed="${stepOf(entry.exId) === v}"`, stepOf(entry.exId) === v ? "sel" : "")).join("")}</div>`;

  let w = 0, k = 0;
  const rows = entry.sets.map((s, si) => {
    const at = `data-e="${ei}" data-s="${si}"`;
    const label = s.warm ? "R" + (++w) : ++k;
    const prev = !s.warm && last ? last.sets[k - 1] : null;
    const input = (key, mode, name, placeholder = "") => `<input type="text" inputmode="${mode}" autocomplete="off" enterkeyhint="done" data-set="${key}" ${at} aria-label="${name}, seria ${label}" placeholder="${placeholder}" value="${s[key] === null ? "" : String(s[key]).replace(".", ",")}">`;
    const hint = ui.hint && ui.hint.e === ei && ui.hint.s === si;
    return `<div class="set ${bw ? "bw" : ""} ${s.done ? "done" : ""}">
      <span class="num ${s.warm ? "warm" : ""}">${label}</span>
      ${prev ? btn("copy", setText(prev, x), at + ' aria-label="Kopiuj poprzednią serię"', "prev") : '<span class="prev">—</span>'}
      ${bw ? "" : input("w", "decimal", "Ciężar w kg")}
      ${input("r", "numeric", x.type === "dist" ? "Metry" : "Powtórzenia", s.warm ? "" : bw ? "MAX" : x.min === x.max ? x.min : `${x.min}–${x.max}`)}
      ${btn("check", "✓", at + ` aria-pressed="${s.done}" aria-label="Seria wykonana"`, s.done ? "on" : "")}
    </div>${hint ? `<p class="note msg">${ui.hint.text}</p>` : ""}`;
  }).join("");

  return `<div class="card">
    <div class="exhead">
      ${btn("gfx", renderExerciseArt(entry.exId, "tile"), `data-id="${entry.exId}" data-split="${state.activeWorkout.split}" aria-label="Szczegóły: ${esc(x.name)}"`, "tilebtn")}
      <div>
        <h3><button type="button" class="titlebtn" data-act="exInfo" data-id="${entry.exId}" data-split="${state.activeWorkout.split}">${esc(x.name)}</button></h3>
        <p class="sub">${warm ? `${warm} rozgrz. + ` : ""}${working} rob. · ${rangeText(x)}</p>
        ${tags.length ? `<div class="tags">${tags.map(t => `<span class="tag">${t}</span>`).join("")}</div>` : ""}
        <p class="sub">${last ? `Ostatnio (${Dates.short(last.date)}): ${lastText(last.sets, x)}` : "Pierwszy zapis — brak danych"}</p>
      </div>
    </div>
    ${directive}${stepper}
    <div class="set header ${bw ? "bw" : ""}"><span>SERIA</span><span>POPRZ.</span>${bw ? "" : "<span>KG</span>"}<span>${x.type === "dist" ? "M" : "POWT."}</span><span>✓</span></div>
    ${rows}
  </div>`;
}

function viewSession() {
  const a = state.activeWorkout;
  const prompts = {
    unchecked: `<div class="inline"><p>Część serii nie jest odhaczona.</p><div class="stack">${btn("saveChecked", "Zapisz tylko odhaczone", "", "on")}${btn("saveFilled", "Oznacz wypełnione jako wykonane")}${btn("cancel", "Wróć do treningu")}</div></div>`,
    empty: '<p class="note msg">Brak wykonanych serii roboczych — nie ma czego zapisać.</p>',
    discard: confirmBox("Anulować trening? Wpisane serie przepadną.", "discardYes")
  };
  return `${btn("list", "‹ Moje rutyny", "", "link")}
    <div class="card brk">
      <div class="sesshead"><h1>${split(a.split).name}</h1><span class="rec"><i class="pulse" aria-hidden="true"></i><b id="elapsed"></b></span></div>
      <label class="field"><span>Data treningu</span><input type="date" id="workoutDate" value="${a.date}" max="${Dates.today()}"></label>
    </div>
    ${a.exercises.map(entryHtml).join("")}
    ${btn("finish", "Zakończ trening", "", "wide on")}
    ${ui.confirm === "finish" ? prompts.unchecked : ui.confirm === "empty" ? prompts.empty : ""}
    ${ui.confirm === "discard" ? prompts.discard : btn("discard", "Anuluj trening", "", "wide quiet")}`;
}

/* ----- Moje treningi ----- */
const minutes = w => `${Math.max(0, Math.round((w.completedAt - w.startedAt) / 60000))} min`;
const pctText = m => `${num(m.percent, 0)}%`;

function backupHtml() {
  return `<p class="label section">Kopia zapasowa</p>
    <div class="stack">${btn("export", "Eksportuj dane (JSON)")}${btn("import", "Importuj dane (JSON)")}</div>
    ${ui.pendingImport ? `<div class="inline"><p>${ui.pendingImport.info}</p><div class="row2">${btn("importYes", "Importuj", "", "on")}${btn("importNo", "Anuluj")}</div></div>` : ""}
    <p class="note ${ui.backupMsg ? "msg" : ""}" role="status">${ui.backupMsg || (state.lastExport ? "Ostatni eksport: " + Dates.long(state.lastExport) : "Nie masz jeszcze kopii zapasowej.")}</p>`;
}

function viewHistory() {
  const detail = ui.detail && state.workouts.find(w => w.id === ui.detail);
  if (detail) return viewDetail(detail);
  const rows = [...state.workouts].sort(byTime).reverse().map(w => {
    const t = totals(w);
    return btn("open", `<span class="top"><b>${split(w.split).name}</b><span class="muted">${Dates.format(w.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span></span>
      <span class="meta">${minutes(w)} · ${num(t.volume, 0)} kg</span>
      <span class="meta">${t.muscles.slice(0, 3).map(m => `${m.name} ${pctText(m)}`).join(" · ")}</span>`, `data-id="${w.id}"`, "row");
  }).join("");
  return `<div class="head"><h1>Moje treningi</h1></div>` +
    (rows ? `<div class="card list">${rows}</div>` : empty("Nie masz jeszcze zapisanych treningów. Zacznij w zakładce „Moje rutyny”.")) +
    backupHtml();
}

function viewDetail(workout) {
  const t = totals(workout);
  const exercises = workout.exercises.map(e => {
    const x = EXERCISES[e.exId];
    let w = 0, k = 0;
    const lines = e.sets.map(s => `<li class="${s.warm ? "warm" : ""}">${s.warm ? "R" + (++w) : ++k + "."} · ${s.w !== null && x.type !== "bw" ? num(s.w) + " kg × " : ""}${s.r ?? "—"} ${unit(x)}</li>`).join("");
    const mode = x.type === "bw" ? "" : e.mode === "increase" ? "Tryb: zwiększenie ciężaru" : e.mode === "stay" ? "Tryb: ten sam ciężar" : "Tryb: pierwszy zapis";
    return `<div class="card"><h3><button type="button" class="exhead small exlink" data-act="exInfo" data-id="${e.exId}" data-split="${workout.split}">${renderExerciseArt(e.exId, "mid")}<span class="titletext">${esc(x.name)}${mode ? `<span class="sub">${mode}</span>` : ""}</span></button></h3><ul class="sets">${lines}</ul></div>`;
  }).join("");
  const muscleRows = t.muscles.map(m => `<div class="muscle">
    <div class="head"><span>${m.name}</span><span>${pctText(m)} <small>${kg1(m.points)} pkt</small></span></div>
    <div class="bar"><i style="width:${m.percent}%"></i></div></div>`).join("");

  return `${btn("closeDetail", "← Wróć do listy", "", "link")}
    <h1>${split(workout.split).name}</h1>
    <p class="sub">${Dates.format(workout.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
    <p class="sub">${Dates.time(workout.startedAt)}–${Dates.time(workout.completedAt)}</p>
    <div class="cards3">${summaryCard("Czas trwania", minutes(workout))}${summaryCard("Objętość robocza", num(t.volume, 0) + " kg", "small")}${summaryCard("Serie robocze", t.sets)}</div>
    ${t.meters ? `<div class="card head"><span class="label">Dystans w spacerach</span><b>${num(t.meters)} m</b></div>` : ""}
    ${t.reps ? `<div class="card head"><span class="label">Powtórzenia z masą ciała</span><b>${t.reps}</b></div>` : ""}
    <div class="card"><h3>Partie ciała (%)</h3>${muscleRows}
      <details id="how" ${ui.howOpen ? "open" : ""}><summary>Jak liczone są %</summary>
      <p class="note">Liczą się tylko wykonane serie robocze. Każda daje partii głównej 1,0 pkt, a pomocniczej 0,5 pkt. Procent to punkty partii podzielone przez sumę punktów całego treningu.</p></details></div>
    <p class="label section">Wyniki ćwiczeń</p>${exercises}
    <p class="note">Objętość: ciężar × powtórzenia w seriach roboczych. Hantle „na rękę” liczone × 2, ćwiczenia „na nogę” i „na stronę” mają dodatkowo powtórzenia × 2. Spacery liczone osobno w metrach (Suitcase Carry × 2 strony). Rozgrzewka i masa ciała nie wchodzą do kilogramów.</p>
    ${ui.confirm === "delete" ? confirmBox("Usunąć ten trening?", "deleteYes", `data-id="${workout.id}"`) : btn("delete", "Usuń trening", "", "wide quiet")}`;
}

/* ----- Waga ----- */
const weightList = () => Object.keys(state.bodyWeights).sort().map(date => ({ date, kg: state.bodyWeights[date] }));

function chartHtml(list) {
  const goal = state.targetWeight, withGoal = ui.chart === "goal";
  const values = list.map(p => p.kg).concat(withGoal || !list.length ? [goal] : []);
  const min = Math.min(...values), max = Math.max(...values);
  const pad = Math.max(0.3, (max - min) * 0.1);
  const lo = Math.floor(min - pad), hi = Math.ceil(max + pad);
  const W = 330, H = 190, L = 32, R = 10, T = 14, B = 22;
  const stamp = p => Dates.parse(p.date).getTime();
  const first = list[0], last = list[list.length - 1];
  const span = list.length > 1 ? stamp(last) - stamp(first) : 0;
  const x = p => span ? L + (stamp(p) - stamp(first)) / span * (W - L - R) : (L + W - R) / 2;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);

  const grid = [hi, (hi + lo) / 2, lo].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="c-grid"/><text x="0" y="${y(v) + 4}">${num(v, 1)}</text>`).join("");
  const goalLine = goal >= lo && goal <= hi
    ? `<line id="goalLine" x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}" class="c-goal"/><text x="${L + 2}" y="${y(goal) - 5}">CEL ${kg1(goal)} KG</text>` : "";
  const line = list.length > 1 ? `<polyline class="c-line" points="${list.map(p => x(p).toFixed(1) + "," + y(p.kg).toFixed(1)).join(" ")}"/>` : "";
  const selected = list.find(p => p.date === ui.point) || last;
  const dots = list.map(p => `<circle cx="${x(p).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="${p === selected ? 5 : list.length > 40 ? 2 : 3}" class="c-dot${p === selected ? " sel" : ""}"/>`).join("");
  const labels = !list.length ? ""
    : list.length === 1 ? `<text x="${x(first)}" y="${H - 4}" text-anchor="middle">${Dates.short(first.date)}</text>`
    : `<text x="${L}" y="${H - 4}">${Dates.short(first.date)}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${Dates.short(last.date)}</text>`;

  return `<svg id="weightChart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wykres wagi, cel ${kg1(goal)} kg">${grid}${goalLine}${line}${dots}${labels}</svg>
    <p class="readout">${selected ? `${Dates.long(selected.date)} · ${kg1(selected.kg)} kg` : '<span class="muted">Brak pomiarów. Dodaj pierwszy powyżej.</span>'}</p>`;
}

function viewWeight() {
  const list = weightList(), goal = state.targetWeight;
  const latest = list.length ? list[list.length - 1].kg : null;
  const change = list.length ? Math.round((latest - list[0].kg) * 10) / 10 : null;
  const left = list.length ? Math.round((latest - goal) * 10) / 10 : null;
  // "good" means moving toward the goal from above
  const changeClass = change < 0 && list[0].kg > goal ? "good" : "muted";
  const history = [...list].reverse().map((p, i) => {
    const older = list[list.length - 2 - i];
    const delta = older ? Math.round((p.kg - older.kg) * 10) / 10 : null;
    const at = `data-id="${p.date}"`;
    return `<div class="entry">${btn("editWeight", `<span>${Dates.long(p.date)}</span><span><b>${kg1(p.kg)} kg</b> <span class="muted">${delta === null ? "—" : signed(delta) + " kg"}</span></span>`, at)}
      ${btn("delWeight", "Usuń", at, "quiet")}</div>
      ${ui.confirm === "w" + p.date ? confirmBox("Usunąć ten pomiar?", "delWeightYes", at) : ""}`;
  }).join("");

  return `<div class="head"><h1>Waga</h1></div>
    <form class="card" id="weightForm" novalidate>
      <label class="field" style="margin-top:0"><span>Data</span><input type="date" id="wDate" value="${ui.formDate || Dates.today()}" max="${Dates.today()}"></label>
      <label class="field"><span>Waga (kg)</span><input type="text" inputmode="decimal" id="wKg" autocomplete="off" enterkeyhint="done" placeholder="${latest === null ? "0,0" : kg1(latest)}" value="${esc(ui.formKg)}"></label>
      <button type="submit" class="wide on">Zapisz</button>
      ${ui.weightMsg ? `<p class="note msg" role="status">${ui.weightMsg}</p>` : ""}
    </form>
    <div class="cards3">
      ${summaryCard("Aktualna", latest === null ? "—" : kg1(latest) + " kg")}
      ${summaryCard(`Do celu (${kg1(goal)} kg)`, left === null ? "—" : left <= 0 ? "Cel osiągnięty" : kg1(left) + " kg", left !== null && left <= 0 ? "small good" : "")}
      ${summaryCard("Zmiana od startu", change === null ? "—" : signed(change) + " kg", change === null ? "" : changeClass)}
    </div>
    <div class="card brk">
      <div class="seg">${[["goal", "Z celem"], ["trend", "Trend"]].map(([v, l]) => btn("chart", l, `data-v="${v}" aria-pressed="${ui.chart === v}"`, ui.chart === v ? "on" : "")).join("")}</div>
      ${chartHtml(list)}
    </div>
    <p class="label section">Historia pomiarów</p>
    ${history ? `<div class="card list">${history}</div>` : empty("Brak wpisów.")}
    <label class="field section"><span>Cel wagowy (kg)</span><input type="text" inputmode="decimal" id="goal" autocomplete="off" enterkeyhint="done" value="${kg1(goal)}"></label>`;
}

function render() {
  renderAlert();
  const view = ui.tab === "history" ? viewHistory
    : ui.tab === "weight" ? viewWeight
    : ui.session && state.activeWorkout ? viewSession : viewRoutines;
  $("view").innerHTML = view();
  document.querySelectorAll("nav button").forEach(b => {
    if (b.dataset.v === ui.tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  if (ui.tab === "weight") {
    // tap anywhere on the chart selects the nearest point
    const svg = $("weightChart");
    svg.addEventListener("click", e => {
      const circles = [...svg.querySelectorAll("circle")];
      if (!circles.length) return;
      const list = weightList();
      const distance = c => Math.abs(c.getBoundingClientRect().x + c.getBoundingClientRect().width / 2 - e.clientX);
      const best = circles.reduce((a, c, i) => distance(c) < distance(circles[a]) ? i : a, 0);
      ui.point = list[best].date;
      render();
    });
  }
  renderTimer();
}

/* Elapsed time comes from Date.now(), so a suspended Safari tab cannot freeze it. */
function renderTimer() {
  const a = state.activeWorkout;
  const onSession = ui.tab === "routines" && ui.session;
  $("activeBar").hidden = !a || onSession;
  document.body.classList.toggle("hasbar", !!a && !onSession);
  if (!a) return;
  const time = mmss(Math.max(0, (Date.now() - a.startedAt) / 1000));
  $("barText").textContent = `${time} · ${split(a.split).name}`;
  if ($("elapsed")) $("elapsed").textContent = time;
}

/* ==========================================================
   7. EVENTS
   ========================================================== */
function go(tab) {
  ui.tab = tab; ui.confirm = null; ui.detail = null; ui.weightMsg = ""; ui.backupMsg = ""; ui.pendingImport = null;
  if (tab === "routines") ui.session = !!state.activeWorkout;
  window.scrollTo(0, 0);
}

function startWorkout(id) {
  if (state.activeWorkout) { ui.message = "Najpierw zakończ lub anuluj trwający trening."; window.scrollTo(0, 0); return; }
  const blank = warm => ({ w: null, r: null, warm, done: false, edited: false });
  state.activeWorkout = {
    id: "w-" + Date.now().toString(36), split: id, date: Dates.today(), startedAt: Date.now(), completedAt: null,
    exercises: split(id).items.map(([exId, warm, working]) => ({
      exId, mode: null, sets: [...Array.from({ length: warm }, () => blank(true)), ...Array.from({ length: working }, () => blank(false))]
    }))
  };
  state.activeWorkout.exercises.forEach(prefill);
  ui.session = true;
  window.scrollTo(0, 0);
}

function finish(markFilled) {
  const a = state.activeWorkout;
  const exercises = a.exercises.map(e => {
    const bw = EXERCISES[e.exId].type === "bw";
    const filled = s => s.r !== null && (bw || s.w !== null);
    const sets = e.sets.filter(s => filled(s) && (s.done || markFilled)).map(s => ({ ...s, done: true }));
    const { result } = entryPlan(e);
    return { exId: e.exId, mode: modeOf(e, result), sets };
  }).filter(e => e.sets.length);
  if (!exercises.some(e => workingSets(e).length)) { ui.confirm = "empty"; return; }
  const workout = { ...a, exercises, completedAt: Date.now() };
  state.workouts.push(workout);
  state.activeWorkout = null;
  go("history");
  ui.session = false;
  ui.detail = workout.id;
}

async function exportData() {
  const previous = state.lastExport;
  state.lastExport = Dates.today();
  const name = `moje-treningi-${state.lastExport}.json`;
  const json = JSON.stringify(state, null, 2);
  try {
    const file = new File([json], name, { type: "application/json" });
    if (navigator.maxTouchPoints > 0 && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });          // iOS share sheet → "Zachowaj w Plikach"
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    Storage.save();
    ui.backupMsg = "Wyeksportowano dane.";
  } catch (e) {
    state.lastExport = previous;
    ui.backupMsg = e.name === "AbortError" ? "" : "Eksport się nie udał. Spróbuj ponownie.";
  }
  render();
}

async function readImport(file) {
  ui.pendingImport = null; ui.backupMsg = "";
  try {
    const raw = JSON.parse(await file.text());
    const old = Storage.fromLegacy(raw);
    if (old) {
      ui.pendingImport = { legacy: old, info: `Kopia ze starszej aplikacji: pomiary wagi ${Object.keys(old.bodyWeights).length}. Zostaną dodane do obecnych; treningi bez zmian.` };
    } else {
      const data = Storage.normalize(raw);
      ui.pendingImport = { data, info: `Plik: treningi ${data.workouts.length}, pomiary wagi ${Object.keys(data.bodyWeights).length}. Import zastąpi wszystkie obecne dane (treningi ${state.workouts.length}, pomiary ${weightList().length}).` };
    }
  } catch (e) {
    ui.backupMsg = e.message === "newer" ? "Ten plik pochodzi z nowszej wersji aplikacji." : "To nie jest poprawna kopia danych. Nic nie zmieniono.";
  }
  render();
}

function applyImport() {
  const { data, legacy } = ui.pendingImport;
  try {   // keep what was there before
    const current = localStorage.getItem(STORAGE_KEY);
    if (current !== null) localStorage.setItem(STORAGE_KEY + ".backup", current);
  } catch (e) { /* best-effort */ }
  if (data) { state = data; Storage.locked = false; Storage.problem = ""; }
  else {
    Object.assign(state.bodyWeights, legacy.bodyWeights);
    state.targetWeight = legacy.targetWeight ?? state.targetWeight;
  }
  ui.pendingImport = null;
  ui.backupMsg = Storage.save() ? "Dane zaimportowane." : "Nie udało się zapisać zaimportowanych danych.";
}

const ACTIONS = {
  tab: d => go(d.v),
  resume: () => { go("routines"); },
  list: () => { ui.session = false; window.scrollTo(0, 0); },
  start: d => startWorkout(d.id),
  cancel: () => { ui.confirm = null; },
  mode: d => { const e = state.activeWorkout.exercises[+d.e]; e.mode = d.v; prefill(e); },
  step: d => { state.exerciseSteps[d.id] = +d.v; state.activeWorkout.exercises.filter(e => e.exId === d.id).forEach(prefill); },
  copy: d => {
    const e = state.activeWorkout.exercises[+d.e], s = e.sets[+d.s];
    if (s.done) return;
    const index = e.sets.slice(0, +d.s).filter(v => !v.warm).length;
    const prev = entryPlan(e).last.sets[index];
    Object.assign(s, { w: prev.w, r: prev.r, edited: true });
  },
  check: d => {
    const e = state.activeWorkout.exercises[+d.e], s = e.sets[+d.s], x = EXERCISES[e.exId];
    ui.confirm = null;
    if (s.done) { s.done = false; return; }
    // fixed targets (10, 12, 30 m) are filled in by the check itself
    if (s.r === null && !s.warm && x.type !== "bw" && x.min === x.max) s.r = x.min;
    const missing = x.type !== "bw" && s.w === null ? "w" : s.r === null ? "r" : null;
    if (missing) ui.hint = { e: +d.e, s: +d.s, key: missing, text: missing === "w" ? "Wpisz ciężar." : x.type === "dist" ? "Wpisz metry." : "Wpisz powtórzenia." };
    else s.done = true;
  },
  finish: () => {
    const open = state.activeWorkout.exercises.some(e => e.sets.some(s => !s.done && (!s.warm || s.r !== null || s.w !== null)));
    if (open) ui.confirm = "finish"; else finish(false);
  },
  saveChecked: () => finish(false),
  saveFilled: () => finish(true),
  discard: () => { ui.confirm = "discard"; },
  discardYes: () => { state.activeWorkout = null; ui.session = false; ui.confirm = null; window.scrollTo(0, 0); },
  open: d => { ui.detail = d.id; ui.confirm = null; ui.howOpen = false; window.scrollTo(0, 0); },
  closeDetail: () => { ui.detail = null; ui.confirm = null; window.scrollTo(0, 0); },
  delete: () => { ui.confirm = "delete"; },
  deleteYes: d => { state.workouts = state.workouts.filter(w => w.id !== d.id); ui.detail = null; ui.confirm = null; },
  chart: d => { ui.chart = d.v; },
  editWeight: d => {
    ui.formDate = d.id; ui.formKg = kg1(state.bodyWeights[d.id]); ui.point = d.id; ui.weightMsg = "Edytujesz wpis — popraw wagę i zapisz.";
    window.scrollTo(0, 0);
  },
  delWeight: d => { ui.confirm = "w" + d.id; },
  delWeightYes: d => { delete state.bodyWeights[d.id]; ui.confirm = null; ui.point = null; ui.weightMsg = ""; },
  export: () => { exportData(); },
  import: () => { $("importFile").click(); },
  importYes: () => applyImport(),
  importNo: () => { ui.pendingImport = null; }
};

function init() {
  state = Storage.load();
  ui.session = !!state.activeWorkout;

  document.addEventListener("click", event => {
    if (event.target.id === "preview") { closePreview(); return; }
    const el = event.target.closest("[data-act]");
    if (!el) return;
    if (el.dataset.act === "gfx" || el.dataset.act === "exInfo") { openExerciseModal(el.dataset.id, el.dataset.split, el); return; }
    if (el.dataset.act === "closePreview") { closePreview(); return; }
    if (document.activeElement && document.activeElement !== el) document.activeElement.blur();
    ui.message = ""; ui.hint = null;
    ACTIONS[el.dataset.act](el.dataset);
    Storage.save();
    render();
    if (ui.hint) {
      const input = document.querySelector(`[data-set="${ui.hint.key}"][data-e="${ui.hint.e}"][data-s="${ui.hint.s}"]`);
      if (input) input.focus();
    }
  });

  // every keystroke is saved; the field being typed in is never re-rendered
  document.addEventListener("input", event => {
    const el = event.target;
    if (el.id === "wKg") { ui.formKg = el.value; return; }
    if (!el.dataset.set || !state.activeWorkout) return;
    const entry = state.activeWorkout.exercises[+el.dataset.e], s = entry.sets[+el.dataset.s], key = el.dataset.set;
    s[key] = key === "w" ? parseNum(el.value, 0, 1000, 2) : parseNum(el.value, 0, 10000, 0);
    if (key === "w") s.edited = el.value.trim() !== "";
    if (s.done && s[key] === null && !(key === "w" && EXERCISES[entry.exId].type === "bw")) {
      s.done = false;
      const row = el.closest(".set");
      row.classList.remove("done");
      row.querySelector('[data-act="check"]').classList.remove("on");
    }
    Storage.save();
  });

  document.addEventListener("change", event => {
    const el = event.target;
    if (el.id === "importFile") {
      const file = el.files[0];
      el.value = "";
      if (file) readImport(file);
    } else if (el.id === "workoutDate") {
      const a = state.activeWorkout;
      if (Dates.isValid(el.value) && el.value <= Dates.today()) {
        a.date = el.value;
        a.exercises.forEach(e => { if (!e.sets.some(s => s.done)) e.mode = null; prefill(e); });
        Storage.save();
      }
      render();
    } else if (el.id === "wDate") {
      if (!Dates.isValid(el.value)) return;
      ui.formDate = el.value;
      ui.weightMsg = state.bodyWeights[el.value] ? `Na ten dzień jest już wpis: ${kg1(state.bodyWeights[el.value])} kg.` : "";
      render();
    } else if (el.id === "goal") {
      const goal = parseNum(el.value, 30, 300, 1);
      if (goal !== null) { state.targetWeight = goal; Storage.save(); }
      // deferred so a tap on another control is not lost to the re-render
      setTimeout(render, 0);
    }
  });

  document.addEventListener("submit", event => {
    event.preventDefault();
    const date = $("wDate").value || Dates.today();
    const kg = parseNum($("wKg").value, 30, 300, 1);
    if (!Dates.isValid(date) || date > Dates.today()) ui.weightMsg = "Wybierz datę nie późniejszą niż dzisiaj.";
    else if (kg === null) ui.weightMsg = "Wpisz wagę od 30 do 300 kg.";
    else {
      const existed = state.bodyWeights[date] !== undefined;
      state.bodyWeights[date] = kg;
      ui.weightMsg = !Storage.save() ? "Nie udało się zapisać." : existed ? "Zaktualizowano wpis" : "Zapisano";
      ui.formKg = ""; ui.formDate = null; ui.point = date;
    }
    if (document.activeElement) document.activeElement.blur();
    render();
  });

  document.addEventListener("toggle", e => { if (e.target.id === "how") ui.howOpen = e.target.open; }, true);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closePreview();
    if (e.key === "Enter" && e.target.tagName === "INPUT" && !e.target.closest("form")) e.target.blur();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) renderTimer(); });
  setInterval(renderTimer, 1000);

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  registerServiceWorker();
}

/* Skipped for file:// and sandboxed previews, where it cannot work. */
function registerServiceWorker() {
  try {
    const local = ["localhost", "127.0.0.1"].includes(location.hostname);
    if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || local)) return;
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(reg => {
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  } catch (e) { /* the app works without it */ }
}

init();
