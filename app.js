"use strict";

/* ==========================================================
   1. EXERCISE DATABASE
   ========================================================== */
const STORAGE_KEY = "gym_tracker_state_v1";
const LEGACY_KEY = "winterArc.v1";       // older app: body weights are copied once, never deleted
const SCHEMA_VERSION = 2;                // 2 = folders and user-built routines

const M = { chest: "Klatka piersiowa", back: "Plecy", delts: "Barki", bi: "Biceps", tri: "Triceps", quad: "Czworogłowy",
  ham: "Dwugłowy", glute: "Pośladki", calf: "Łydki", abs: "Brzuch", fore: "Przedramiona" };

/* id: [name, type, min, max, step, "primary muscles", "secondary muscles", flags]
   The first primary muscle is the category used for filtering.
   type: reps | dist | bw.  flags: H = a weight in each hand, S = one hand at a time, n = per leg, s = per side.
   Never rename or remove an id: saved workouts and records point to it. */
const EXERCISE_ROWS = {
  /* chest */
  bench_barbell: ["Wyciskanie sztangi na ławce płaskiej", "reps", 5, 8, 2.5, "chest", "tri delts"],
  incline_bench_barbell: ["Wyciskanie na skosie (sztanga)", "reps", 8, 10, 2.5, "chest", "delts tri"],
  decline_bench_barbell: ["Wyciskanie na skosie ujemnym (sztanga)", "reps", 8, 10, 2.5, "chest", "tri"],
  bench_db: ["Wyciskanie hantli na ławce płaskiej", "reps", 8, 12, 2.5, "chest", "tri delts", "H"],
  incline_bench_db: ["Wyciskanie na skosie (hantle)", "reps", 10, 12, 2.5, "chest", "delts tri", "H"],
  chest_press_machine: ["Wyciskanie na maszynie (klatka)", "reps", 8, 12, 2.5, "chest", "tri delts"],
  fly_db: ["Rozpiętki z hantlami", "reps", 10, 15, 2.5, "chest", "delts", "H"],
  cable_fly: ["Krzyżowanie linek wyciągu", "reps", 12, 15, 2.5, "chest", "delts"],
  pec_deck: ["Rozpiętki na maszynie (butterfly)", "reps", 10, 15, 2.5, "chest", ""],
  push_up: ["Pompki", "bw", 0, 0, 2.5, "chest", "tri delts abs"],
  dips_chest: ["Pompki na poręczach", "bw", 0, 0, 2.5, "chest", "tri delts"],
  /* back */
  deadlift_barbell: ["Martwy ciąg klasyczny", "reps", 3, 6, 5, "back glute ham", "quad fore"],
  barbell_row: ["Wiosłowanie sztangą w opadzie", "reps", 6, 10, 2.5, "back", "bi delts"],
  tbar_row: ["Wiosłowanie T-Bar", "reps", 8, 10, 2.5, "back", "bi delts"],
  db_row_one_arm: ["Wiosłowanie hantlem jednorącz", "reps", 8, 12, 2.5, "back", "bi delts", "Ss"],
  seated_cable_row: ["Wiosłowanie na wyciągu siedząc", "reps", 8, 12, 2.5, "back", "bi delts"],
  machine_row: ["Wiosłowanie na maszynie", "reps", 8, 12, 2.5, "back", "bi"],
  chest_supported_row: ["Wiosłowanie hantlami na skosie", "reps", 8, 12, 2.5, "back", "bi delts", "H"],
  lat_pulldown_wide: ["Ściąganie drążka (Lat Pulldown)", "reps", 8, 10, 2.5, "back", "bi delts"],
  lat_pulldown_close: ["Ściąganie drążka wąsko", "reps", 8, 10, 2.5, "back", "bi delts"],
  straight_arm_pulldown: ["Ściąganie prostymi ramionami", "reps", 10, 15, 2.5, "back", "tri"],
  pull_up: ["Podciąganie nachwytem", "bw", 0, 0, 2.5, "back", "bi fore"],
  chin_up: ["Podciąganie podchwytem", "bw", 0, 0, 2.5, "back bi", "fore"],
  shrug_db: ["Szrugsy z hantlami", "reps", 10, 15, 2.5, "back", "fore", "H"],
  back_extension: ["Wyprosty grzbietu na ławce rzymskiej", "bw", 0, 0, 2.5, "back", "glute ham"],
  /* shoulders */
  ohp_barbell: ["OHP (wyciskanie żołnierskie)", "reps", 6, 8, 2.5, "delts", "tri abs"],
  shoulder_press_db: ["Wyciskanie hantli nad głowę", "reps", 8, 12, 2.5, "delts", "tri", "H"],
  shoulder_press_machine: ["Wyciskanie nad głowę na maszynie", "reps", 8, 12, 2.5, "delts", "tri"],
  arnold_press: ["Arnoldki", "reps", 8, 12, 2.5, "delts", "tri", "H"],
  lateral_raise_db: ["Wznosy bokiem (hantle)", "reps", 12, 15, 2.5, "delts", "", "H"],
  lateral_raise_cable: ["Wznosy bokiem na wyciągu", "reps", 12, 15, 2.5, "delts", "", "Ss"],
  front_raise_db: ["Wznosy hantli przodem", "reps", 10, 15, 2.5, "delts", "chest", "H"],
  rear_delt_fly_db: ["Odwrotne rozpiętki z hantlami", "reps", 12, 15, 2.5, "delts", "back", "H"],
  reverse_pec_deck: ["Odwrotne rozpiętki na maszynie", "reps", 12, 15, 2.5, "delts", "back"],
  upright_row: ["Podciąganie sztangi wzdłuż tułowia", "reps", 8, 12, 2.5, "delts", "back bi"],
  face_pull: ["Face Pull", "reps", 12, 15, 2.5, "delts", "back"],
  /* biceps */
  barbell_curl: ["Uginanie ramion ze sztangą", "reps", 8, 12, 2.5, "bi", "fore"],
  ez_curl: ["Uginanie ramion ze sztangą łamaną", "reps", 8, 12, 2.5, "bi", "fore"],
  db_curl: ["Uginanie ramion z hantlami", "reps", 8, 12, 2.5, "bi", "fore", "H"],
  hammer_curl: ["Uginanie młotkowe", "reps", 8, 12, 2.5, "bi fore", "", "H"],
  incline_curl: ["Uginanie hantli na skosie", "reps", 10, 12, 2.5, "bi", "", "H"],
  preacher_curl: ["Uginanie na modlitewniku", "reps", 8, 12, 2.5, "bi", "fore"],
  cable_bicep_curl: ["Uginanie ramion na wyciągu", "reps", 10, 12, 2.5, "bi", ""],
  /* triceps */
  triceps_pushdown: ["Prostowanie ramion (Triceps Pushdown)", "reps", 10, 12, 2.5, "tri", ""],
  overhead_triceps_cable: ["Prostowanie ramion nad głową (wyciąg)", "reps", 10, 15, 2.5, "tri", ""],
  skull_crusher: ["Wyciskanie francuskie leżąc", "reps", 8, 12, 2.5, "tri", ""],
  close_grip_bench: ["Wyciskanie wąskim chwytem", "reps", 6, 10, 2.5, "tri", "chest delts"],
  triceps_kickback: ["Prostowanie ramienia w opadzie", "reps", 10, 15, 2.5, "tri", "", "Ss"],
  dips_triceps: ["Pompki na poręczach (triceps)", "bw", 0, 0, 2.5, "tri", "chest delts"],
  /* quads */
  squat_barbell: ["Przysiad ze sztangą", "reps", 5, 6, 5, "quad glute", "ham abs"],
  light_squat_barbell: ["Lżejszy przysiad", "reps", 6, 8, 2.5, "quad glute", "ham abs"],
  front_squat: ["Przysiad przedni", "reps", 5, 8, 2.5, "quad", "glute abs"],
  hack_squat: ["Hack przysiad", "reps", 8, 12, 5, "quad", "glute"],
  leg_press: ["Wypychanie nóg na suwnicy", "reps", 8, 12, 5, "quad glute", "ham"],
  goblet_squat: ["Przysiad goblet", "reps", 8, 12, 2.5, "quad", "glute abs"],
  leg_extension: ["Prostowanie nóg na maszynie", "reps", 10, 15, 2.5, "quad", ""],
  walking_lunges_db: ["Wykroki chodzone (hantle)", "reps", 8, 10, 2.5, "quad glute", "ham abs", "Hn"],
  bulgarian_split_squat: ["Przysiad bułgarski (hantle)", "reps", 8, 12, 2.5, "quad glute", "ham", "Hn"],
  step_up_db: ["Wejścia na skrzynię (hantle)", "reps", 8, 12, 2.5, "quad glute", "ham", "Hn"],
  /* hamstrings */
  romanian_deadlift: ["Martwy ciąg rumuński", "reps", 6, 10, 2.5, "ham glute", "back fore"],
  stiff_leg_deadlift_db: ["Martwy ciąg na prostych nogach (hantle)", "reps", 8, 12, 2.5, "ham", "glute back", "H"],
  lying_leg_curl: ["Uginanie nóg leżąc", "reps", 8, 12, 2.5, "ham", "calf"],
  seated_leg_curl: ["Uginanie nóg siedząc", "reps", 10, 15, 2.5, "ham", "calf"],
  good_morning: ["Skłony ze sztangą (good morning)", "reps", 8, 12, 2.5, "ham", "glute back"],
  /* glutes */
  deadlift_trap_bar: ["Martwy ciąg (Trap Bar)", "reps", 5, 6, 5, "glute quad", "ham back fore"],
  hip_thrust: ["Hip Thrust", "reps", 10, 10, 5, "glute", "ham quad"],
  sumo_deadlift: ["Martwy ciąg sumo", "reps", 3, 6, 5, "glute quad", "ham back fore"],
  cable_kickback: ["Odwodzenie nogi w tył (wyciąg)", "reps", 10, 15, 2.5, "glute", "ham", "n"],
  hip_abduction_machine: ["Odwodziciele na maszynie", "reps", 12, 20, 2.5, "glute", ""],
  kettlebell_swing: ["Swing z kettlebell", "reps", 12, 20, 2.5, "glute ham", "back abs"],
  /* calves */
  standing_calf_raise: ["Wspięcia na palce stojąc", "reps", 10, 15, 5, "calf", ""],
  seated_calf_raise: ["Wspięcia na palce siedząc", "reps", 12, 20, 2.5, "calf", ""],
  leg_press_calf_raise: ["Wspięcia na palce na suwnicy", "reps", 10, 15, 5, "calf", ""],
  /* abs */
  pallof_press: ["Pallof Press", "reps", 12, 12, 2.5, "abs", "delts", "s"],
  cable_crunch: ["Spięcia brzucha na wyciągu", "reps", 10, 15, 2.5, "abs", ""],
  hanging_leg_raise: ["Wznosy nóg w zwisie", "bw", 0, 0, 2.5, "abs", "fore"],
  crunch: ["Brzuszki", "bw", 0, 0, 2.5, "abs", ""],
  ab_wheel: ["Kółko do brzucha (ab wheel)", "bw", 0, 0, 2.5, "abs", "back delts"],
  russian_twist: ["Russian twist z obciążeniem", "reps", 10, 20, 2.5, "abs", "", "s"],
  suitcase_carry: ["Suitcase Carry", "dist", 30, 30, 2.5, "abs fore", "back glute", "Ss"],
  /* forearms */
  farmers_walk: ["Spacer farmera", "dist", 30, 40, 2.5, "fore back", "abs delts glute", "H"],
  wrist_curl: ["Uginanie nadgarstków", "reps", 12, 20, 2.5, "fore", ""],
  reverse_wrist_curl: ["Odwrotne uginanie nadgarstków", "reps", 12, 20, 2.5, "fore", ""],
  reverse_curl: ["Uginanie ramion nachwytem", "reps", 10, 12, 2.5, "fore", "bi"],
  plate_pinch_carry: ["Spacer z talerzami w palcach", "dist", 20, 30, 2.5, "fore", "", "H"]
};

const EXERCISE_DB = Object.fromEntries(Object.entries(EXERCISE_ROWS).map(([id, row]) => {
  const [name, type, defaultMin, defaultMax, step, primary, secondary, flags = ""] = row;
  const list = text => text ? text.split(" ").map(k => M[k]) : [];
  return [id, {
    id, name, category: list(primary)[0], type, defaultMin, defaultMax, step,
    perHand: flags.includes("H"), singleHand: flags.includes("S"),
    side: flags.includes("n") ? "na nogę" : flags.includes("s") ? "na stronę" : "",
    muscles: Object.fromEntries([...list(primary).map(m => [m, 1]), ...list(secondary).map(m => [m, 0.5])])
  }];
}));

/* Picker chips: label and the categories behind it. */
const FILTERS = [["Wszystkie", null], ["Klatka", [M.chest]], ["Plecy", [M.back]], ["Barki", [M.delts]],
  ["Nogi", [M.quad, M.ham, M.glute, M.calf]], ["Ramiona", [M.bi, M.tri]], ["Brzuch", [M.abs]], ["Przedramiona", [M.fore]]];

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

const workingSets = entry => entry.sets.filter(s => !s.warm && s.done && s.r !== null && (EXERCISE_DB[entry.exId].type === "bw" || s.w !== null));

function totals(workout) {
  let volume = 0, meters = 0, sets = 0, reps = 0, allPoints = 0;
  const points = {};
  for (const entry of workout.exercises) {
    const x = EXERCISE_DB[entry.exId];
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
  const x = EXERCISE_DB[exId];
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
const isId = v => typeof v === "string" && /^[\w-]{1,60}$/.test(v);
const cleanName = v => typeof v === "string" ? v.trim().slice(0, 60) : "";
const intIn = (v, min, max) => Number.isInteger(v) && v >= min && v <= max ? v : null;
const uid = prefix => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* An exercise may appear only once in a routine; the first line and its settings win. */
const uniqueItems = items => items.filter((item, i) => items.findIndex(other => other.exId === item.exId) === i);

/* One routine line (also the target snapshot kept with a workout), with every field made valid. */
function cleanItem(raw, fallback = {}) {
  const x = EXERCISE_DB[raw.exId], bw = x.type === "bw";
  const repMin = bw ? 0 : intIn(raw.repMin, 1, 1000) ?? x.defaultMin;
  const repMax = bw ? 0 : Math.max(repMin, intIn(raw.repMax, 1, 1000) ?? x.defaultMax);
  return {
    exId: raw.exId,
    warmupSets: intIn(raw.warmupSets, 0, 10) ?? fallback.warmupSets ?? 0,
    workingSets: intIn(raw.workingSets, 1, 30) ?? fallback.workingSets ?? 3,
    repMin, repMax,
    step: raw.step === 2.5 || raw.step === 5 ? raw.step : fallback.step ?? x.step
  };
}

const Storage = {
  problem: "",
  locked: false,   // true = never overwrite what is already stored

  defaults() {
    return { schemaVersion: SCHEMA_VERSION, app: "moje-treningi", folders: [], routines: [], workouts: [],
             activeWorkout: null, bodyWeights: {}, targetWeight: 85, exerciseSteps: {}, lastExport: null };
  },

  cleanWorkout(w, active, steps = {}) {
    if (!isObj(w) || !isId(w.id) || !Dates.isValid(w.date) || !Array.isArray(w.exercises)) return null;
    const stamp = v => Number.isFinite(v) && v > 0 ? v : null;
    const exercises = w.exercises
      .filter(e => isObj(e) && Object.hasOwn(EXERCISE_DB, e.exId) && Array.isArray(e.sets))
      .map(e => {
        const sets = e.sets.filter(isObj).map(s => ({
          w: parseNum(s.w, 0, 1000, 2), r: parseNum(s.r, 0, 10000, 0),
          warm: s.warm === true, done: s.done === true, edited: s.edited === true,
          ...(s.added === true ? { added: true } : {})
        }));
        const out = { exId: e.exId, mode: e.mode === "increase" || e.mode === "stay" ? e.mode : null, sets };
        // a running workout always needs targets; finished ones keep them only if they were saved
        if (active || e.repMax !== undefined) {
          Object.assign(out, cleanItem(e, { warmupSets: sets.filter(s => s.warm).length,
            workingSets: sets.filter(s => !s.warm).length || 3, step: steps[e.exId] }));
        }
        return out;
      });
    const out = {
      id: w.id,
      routineId: isId(w.routineId) ? w.routineId : null,
      // version 1 workouts only knew their split letter
      routineName: cleanName(w.routineName) || (["A", "B", "C"].includes(w.split) ? "SPLIT " + w.split : "Trening"),
      date: w.date, startedAt: stamp(w.startedAt) || Date.now(), completedAt: stamp(w.completedAt), exercises
    };
    return active || out.completedAt ? out : null;
  },

  cleanFolders(raw) {
    return (Array.isArray(raw) ? raw : [])
      .filter(f => isObj(f) && isId(f.id) && cleanName(f.name))
      .map((f, i) => ({ id: f.id, name: cleanName(f.name), order: Number.isFinite(f.order) ? f.order : i }));
  },

  cleanRoutines(raw, folders) {
    return (Array.isArray(raw) ? raw : [])
      .filter(r => isObj(r) && isId(r.id) && cleanName(r.name) && Array.isArray(r.items))
      .map(r => ({
        id: r.id, name: cleanName(r.name),
        folderId: folders.some(f => f.id === r.folderId) ? r.folderId : null,
        items: uniqueItems(r.items.filter(i => isObj(i) && Object.hasOwn(EXERCISE_DB, i.exId)).map(i => cleanItem(i)))
      }));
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
    for (const [id, step] of Object.entries(isObj(raw.exerciseSteps) ? raw.exerciseSteps : {})) {
      if (Object.hasOwn(EXERCISE_DB, id) && (step === 2.5 || step === 5)) data.exerciseSteps[id] = step;
    }
    data.folders = Storage.cleanFolders(raw.folders);
    data.routines = Storage.cleanRoutines(raw.routines, data.folders);
    data.workouts = raw.workouts.map(w => Storage.cleanWorkout(w, false)).filter(Boolean);
    data.activeWorkout = Storage.cleanWorkout(raw.activeWorkout, true, data.exerciseSteps);
    data.bodyWeights = Storage.cleanWeights(raw.bodyWeights);
    data.targetWeight = parseNum(raw.targetWeight, 30, 300, 1) ?? 85;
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
      try {
        const raw = JSON.parse(text), data = Storage.normalize(raw);
        // keep the untouched old data once, before the first save in the new format
        if (raw.schemaVersion < SCHEMA_VERSION) {
          try { if (localStorage.getItem(STORAGE_KEY + ".v1") === null) localStorage.setItem(STORAGE_KEY + ".v1", text); } catch (e) { /* best-effort */ }
        }
        return data;
      }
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
  folderForm: null, collapsed: new Set(), draft: null, draftStart: "", draftError: "", picker: { query: "", filter: 0 },
  chart: "goal", point: null, formDate: null, formKg: "", weightMsg: "", backupMsg: "", pendingImport: null, howOpen: false
};

const routineById = id => state.routines.find(r => r.id === id);
const folderList = () => [...state.folders].sort((a, b) => a.order - b.order);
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

/* target: a routine line or a workout entry (exId, workingSets, repMax, step) */
function planFor(target, before) {
  const x = EXERCISE_DB[target.exId], last = previousSession(target.exId, before);
  const result = last && Progression.evaluate({ type: x.type, sets: last.sets, required: target.workingSets, max: target.repMax, step: target.step });
  return { last, result };
}

const activeBefore = () => ({ date: state.activeWorkout.date, completedAt: Infinity });
const entryPlan = entry => planFor(entry, activeBefore());
const modeOf = (entry, result) => !result || result.kind === "bw" ? null : entry.mode || result.kind;

/* Fills unchecked, untouched working sets with the chosen target weight. */
function prefill(entry) {
  if (EXERCISE_DB[entry.exId].type === "bw") return;
  const { result } = entryPlan(entry);
  const target = !result ? null : modeOf(entry, result) === "increase" ? result.next : result.top;
  for (const s of entry.sets) if (!s.warm && !s.done && !s.edited) s.w = target;
}

/* ----- text ----- */
const unit = x => x.type === "dist" ? "m" : "powt.";
const rangeText = (x, min = x.defaultMin, max = x.defaultMax) =>
  x.type === "bw" ? "MAX" : (min === max ? `${min}` : `${min}–${max}`) + " " + unit(x);
const sameSets = sets => sets.every(s => s.w === sets[0].w && s.r === sets[0].r);
const setText = (s, x) => x.type === "bw" ? `${s.r}` : `${num(s.w)}×${s.r}${x.type === "dist" ? " m" : ""}`;
const sum = sets => sets.reduce((a, s) => a + s.r, 0);
const plural = (n, one, few, many) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;
/* lower case without Polish marks, so "sciaganie" finds "Ściąganie" */
const fold = text => text.toLocaleLowerCase("pl").replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function lastText(sets, x) {
  if (x.type === "bw") return `${sets.map(s => s.r).join(", ")} (suma ${sum(sets)})`;
  if (sameSets(sets)) return `${sets.length} × ${num(sets[0].w)} kg × ${sets[0].r} ${unit(x)}`;
  return sets.map(s => setText(s, x)).join(", ");
}

function cue(item) {
  const x = EXERCISE_DB[item.exId], { last, result } = planFor(item);
  if (!result) return "Pierwszy zapis — brak danych";
  const s = last.sets, m = x.type === "dist" ? " m" : "";
  if (x.type === "bw") return `ost. ${s.map(v => v.r).join(", ")} (suma ${result.total}) → cel ≥ ${result.total + 1}`;
  const before = sameSets(s) ? `${s.length}×${num(s[0].w)}×${s[0].r}${m}`
    : s.every(v => v.w === s[0].w) ? `${num(s[0].w)}×${s.map(v => v.r).join(", ")}${m}`
    : s.map(v => setText(v, x)).join(", ");
  return `ost. ${before} → ` +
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
  // exercises without a drawing get a plain dark tile; the large view just leaves it out
  if (i < 0) return sizeClass === "large" ? "" : `<span class="art ${sizeClass} noart" aria-hidden="true"></span>`;
  const col = i % 5, row = Math.floor(i / 5);
  const cw = 0.174;                    // szerokość jednego kafelka (ułamek całego obrazka)
  const x0 = 0.031 + col * 0.191;      // lewa krawędź kolumny (krok między kolumnami: 0.191)
  const cy = 0.160 + row * 0.235;      // pionowy środek ilustracji (bez górnego napisu EX-XX)
  return `<span class="art ${sizeClass}" data-ex="${exerciseId}" aria-hidden="true"><img src="./${SPRITE_FILE}" alt="" decoding="async" style="width:${(100 / cw).toFixed(2)}%;transform:translate(${(-x0 * 100).toFixed(3)}%,${(-cy * 100).toFixed(3)}%)"></span>`;
}
let previewOpener = null;

/* Background can neither scroll nor be tapped while a modal or the picker is open. */
function setLocked(on) {
  document.documentElement.classList.toggle("locked", on);
  document.querySelectorAll("main, nav, .activebar").forEach(el => el.inert = on);
}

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
function openExerciseModal(exId, item = null, opener = null) {
  const x = EXERCISE_DB[exId];
  const target = item && item.repMax !== undefined
    ? `${+item.warmupSets ? `${item.warmupSets} rozgrz. + ` : ""}${item.workingSets} rob. · ${rangeText(x, +item.repMin, +item.repMax)}`
    : rangeText(x);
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
  setLocked(true);
  $("preview").querySelector(".sheet").focus({ preventScroll: true });
}

function closePreview() {
  if ($("preview").hidden) return;
  $("preview").hidden = true;
  $("preview").innerHTML = "";
  setLocked(false);
  if (previewOpener && previewOpener.isConnected) previewOpener.focus({ preventScroll: true });
  previewOpener = null;
}

/* ----- Moje rutyny: folders and routines ----- */
const exercisesWord = n => `${n} ${plural(n, "ćwiczenie", "ćwiczenia", "ćwiczeń")}`;
const routinesWord = n => `${n} ${plural(n, "rutyna", "rutyny", "rutyn")}`;

function routineCard(r) {
  const warm = r.items.reduce((a, i) => a + i.warmupSets, 0), work = r.items.reduce((a, i) => a + i.workingSets, 0);
  const done = state.workouts.filter(w => w.routineId === r.id).map(w => w.date).sort();
  const running = state.activeWorkout && state.activeWorkout.routineId === r.id;
  const at = `data-id="${r.id}"`;
  return `<div class="card brk routine" data-routine-card="${r.id}">
    <h2>${esc(r.name)}</h2>
    <p class="sub">${exercisesWord(r.items.length)} · ${warm} rozgrz. + ${work} rob.</p>
    <p class="sub">${done.length ? "Ostatnio: " + Dates.long(done[done.length - 1]) : "Jeszcze nie wykonano"}</p>
    ${btn(running ? "resume" : "start", running ? "Wróć do treningu" : "Rozpocznij", at + (r.items.length ? "" : " disabled"), "wide on")}
    <div class="row2">${btn("editRoutine", "Edytuj", at)}${btn("askRoutine", "Usuń", at, "quiet")}</div>
    ${ui.confirm === "r" + r.id ? confirmBox(`Usunąć rutynę „${esc(r.name)}”?`, "deleteRoutine", at) : ""}
    <ul class="cues">${r.items.map((item, i) => `<li><button type="button" data-act="exInfo" data-id="${item.exId}" data-routine="${r.id}" data-i="${i}">${renderExerciseArt(item.exId, "thumb")}<span class="txt">${esc(EXERCISE_DB[item.exId].name)}<span>${cue(item)}</span></span></button></li>`).join("")}</ul>
  </div>`;
}

function folderFormHtml() {
  const f = ui.folderForm;
  return `<form class="card" id="folderForm" novalidate>
    <label class="field" style="margin-top:0"><span>Nazwa planu</span><input type="text" id="folderName" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="np. Push Pull Legs" value="${esc(f.name)}"></label>
    <div class="row2"><button type="submit" class="on">Zapisz</button>${btn("folderCancel", "Anuluj")}</div>
  </form>`;
}

function folderHtml(f) {
  const list = state.routines.filter(r => r.folderId === f.id);
  const open = !ui.collapsed.has(f.id), at = `data-id="${f.id}"`;
  const ask = list.length
    ? `<div class="inline"><p>Usunąć folder „${esc(f.name)}”? (Zawiera ${list.length} ${plural(list.length, "rutynę", "rutyny", "rutyn")})</p><div class="stack">${btn("deleteFolder", "Usuń folder i rutyny", at + ' data-v="all"')}${btn("deleteFolder", "Usuń tylko folder", at + ' data-v="keep"')}${btn("cancel", "Anuluj")}</div></div>`
    : confirmBox(`Usunąć folder „${esc(f.name)}”?`, "deleteFolder", at);
  return `<section class="folder">
    <div class="card">
      <button type="button" class="folderhead" data-act="toggleFolder" ${at} aria-expanded="${open}"><span><b>${esc(f.name)}</b><small>${routinesWord(list.length)}</small></span><i aria-hidden="true">${open ? "−" : "+"}</i></button>
      ${open ? btn("newRoutine", "+ Dodaj rutynę do folderu", at, "wide") : ""}
      <div class="row2">${btn("renameFolder", "Zmień nazwę", at, "quiet")}${btn("askFolder", "Usuń", at + ` aria-label="Usuń folder ${esc(f.name)}"`, "quiet")}</div>
      ${ui.confirm === "f" + f.id ? ask : ""}
    </div>
    ${ui.folderForm && ui.folderForm.id === f.id ? folderFormHtml() : ""}
    ${open && list.length ? `<div class="folderbody">${list.map(routineCard).join("")}</div>` : ""}
  </section>`;
}

function viewRoutines() {
  const folders = folderList(), alone = state.routines.filter(r => !r.folderId);
  const running = state.activeWorkout;
  return `<h1>Moje rutyny</h1>
    ${ui.message ? `<p class="note msg">${ui.message}</p>` : ""}
    ${running && !routineById(running.routineId) ? btn("resume", `Wróć do treningu: ${esc(running.routineName)}`, "", "wide on") : ""}
    <div class="row2 top">${btn("newFolder", "+ Nowy folder")}${btn("newRoutine", "+ Nowa rutyna")}</div>
    ${ui.folderForm && !ui.folderForm.id ? folderFormHtml() : ""}
    ${folders.map(folderHtml).join("")}
    ${folders.length && alone.length ? '<p class="label section">Rutyny bez folderu</p>' : ""}
    ${alone.map(routineCard).join("")}
    ${!folders.length && !alone.length ? empty("Nie masz jeszcze rutyn. Utwórz pierwszą przyciskiem „+ Nowa rutyna” albo zacznij od folderu na plan.") : ""}`;
}

/* ----- routine builder ----- */
function addExerciseToRoutine(exId) {
  if (ui.draft.items.some(i => i.exId === exId)) return;
  ui.draft.items.push(draftItem(exId));
}

const draftDirty = () => JSON.stringify(ui.draft) !== ui.draftStart;

function openBuilder(routine, folderId = null) {
  // range fields are kept as typed until the routine is saved
  ui.draft = routine
    ? { id: routine.id, name: routine.name, folderId: routine.folderId,
        items: routine.items.map(i => ({ ...i, repMin: String(i.repMin), repMax: String(i.repMax) })) }
    : { id: null, name: "", folderId, items: [] };
  ui.draftStart = JSON.stringify(ui.draft);
  ui.draftError = ""; ui.confirm = null; ui.folderForm = null; ui.session = false;
  window.scrollTo(0, 0);
}

function draftItem(exId) {
  const x = EXERCISE_DB[exId];
  return { exId, warmupSets: 0, workingSets: 3, repMin: String(x.defaultMin), repMax: String(x.defaultMax), step: state.exerciseSteps[exId] || x.step };
}

function builderItem(item, i) {
  const x = EXERCISE_DB[item.exId], at = `data-i="${i}"`, last = ui.draft.items.length - 1;
  const counter = (key, label, min, max) => `<div class="counter"><span>${label}</span>
    ${btn("count", "−", `${at} data-k="${key}" data-v="-1" aria-label="${label}: mniej"${item[key] <= min ? " disabled" : ""}`)}
    <b>${item[key]}</b>
    ${btn("count", "+", `${at} data-k="${key}" data-v="1" aria-label="${label}: więcej"${item[key] >= max ? " disabled" : ""}`)}</div>`;
  const range = (key, label) => `<label class="field"><span>${label}</span><input type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" data-range="${key}" ${at} value="${esc(item[key])}"></label>`;
  return `<div class="card bitem">
    <h3><button type="button" class="exhead small exlink" data-act="exInfo" data-id="${item.exId}" data-draft="${i}">${renderExerciseArt(item.exId, "mid")}<span class="titletext">${esc(x.name)}<span class="sub">${x.category}</span></span></button></h3>
    ${counter("warmupSets", "Serie rozgrzewkowe (R)", 0, 10)}
    ${counter("workingSets", "Serie robocze", 1, 12)}
    ${x.type === "bw"
      ? '<div class="counter"><span>Zakres powtórzeń</span><b class="max">MAX</b></div>'
      : `<div class="row2">${range("repMin", x.type === "dist" ? "Metry: min" : "Powtórzenia: min")}${range("repMax", x.type === "dist" ? "Metry: max" : "Powtórzenia: max")}</div>
    <div class="stepper"><span>Skok ciężaru</span>${[2.5, 5].map(v => btn("itemStep", num(v) + " kg", `${at} data-v="${v}" aria-pressed="${item.step === v}"`, item.step === v ? "sel" : "")).join("")}</div>`}
    <div class="row3">${btn("moveItem", "↑", `${at} data-v="-1" aria-label="Przesuń wyżej"${i === 0 ? " disabled" : ""}`)}${btn("moveItem", "↓", `${at} data-v="1" aria-label="Przesuń niżej"${i === last ? " disabled" : ""}`)}${btn("removeItem", "Usuń", at, "quiet")}</div>
  </div>`;
}

function viewBuilder() {
  const d = ui.draft;
  return `${btn("closeBuilder", "‹ Moje rutyny", "", "link")}
    <h1>${d.id ? "Edytuj rutynę" : "Nowa rutyna"}</h1>
    ${ui.confirm === "draft" ? confirmBox("Porzucić niezapisane zmiany?", "discardDraft") : ""}
    <div class="card">
      <label class="field" style="margin-top:0"><span>Nazwa rutyny</span><input type="text" id="routineName" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="np. Push" value="${esc(d.name)}"></label>
      <label class="field"><span>Folder</span><select id="routineFolder"><option value="">Bez folderu</option>${folderList().map(f => `<option value="${f.id}" ${d.folderId === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>
    </div>
    ${d.items.map(builderItem).join("") || empty("Brak ćwiczeń. Dodaj pierwsze poniżej.")}
    ${btn("openPicker", "+ Dodaj ćwiczenie", "", "wide")}
    ${ui.draftError ? `<p class="note msg" role="alert">${ui.draftError}</p>` : ""}
    ${btn("saveRoutine", "Zapisz rutynę", "", "wide on")}`;
}

function saveRoutine() {
  const d = ui.draft, name = cleanName(d.name);
  const whole = text => /^\s*\d{1,4}\s*$/.test(text) ? intIn(+text, 1, 1000) : null;
  if (!name) { ui.draftError = "Wpisz nazwę rutyny."; return; }
  d.items = uniqueItems(d.items);
  if (!d.items.length) { ui.draftError = "Dodaj przynajmniej jedno ćwiczenie."; return; }
  const items = [];
  for (const item of d.items) {
    const x = EXERCISE_DB[item.exId], bw = x.type === "bw";
    const repMin = bw ? 0 : whole(item.repMin), repMax = bw ? 0 : whole(item.repMax);
    if (!bw && (repMin === null || repMax === null || repMax < repMin)) {
      ui.draftError = `Popraw zakres w ćwiczeniu „${x.name}”: liczby od 1 do 1000, min nie większe niż max.`;
      return;
    }
    items.push({ ...item, repMin, repMax });
  }
  const routine = { id: d.id || uid("r"), name, folderId: state.folders.some(f => f.id === d.folderId) ? d.folderId : null, items };
  const i = state.routines.findIndex(r => r.id === routine.id);
  if (i < 0) state.routines.push(routine); else state.routines[i] = routine;
  if (routine.folderId) ui.collapsed.delete(routine.folderId);
  ui.draft = null; ui.draftError = "";
  window.scrollTo(0, 0);
}

/* ----- exercise picker ----- */
function pickerMatches() {
  const words = fold(ui.picker.query).split(/\s+/).filter(Boolean), categories = FILTERS[ui.picker.filter][1];
  return Object.values(EXERCISE_DB)
    .filter(x => (!categories || categories.includes(x.category)) && words.every(w => fold(x.name).includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
}

/* Only the list and the counter are redrawn, so the search field keeps its focus. */
function renderPickerList() {
  const added = new Set(ui.draft.items.map(i => i.exId));
  $("pickerList").innerHTML = pickerMatches().map(x => {
    const has = added.has(x.id);
    return `<li><button type="button" data-act="pick" data-id="${x.id}"${has ? " disabled" : ""}>${renderExerciseArt(x.id, "thumb")}<span class="txt">${esc(x.name)}<span>${x.category}</span></span><i class="${has ? "added" : ""}">${has ? "✓ Dodano" : "+"}</i></button></li>`;
  }).join("") || '<li class="empty">Brak ćwiczeń pasujących do wyszukiwania.</li>';
  $("pickerDone").textContent = `Gotowe (${ui.draft.items.length})`;
  $("picker").querySelectorAll("[data-act=filter]").forEach(b => {
    const on = +b.dataset.v === ui.picker.filter;
    b.classList.toggle("sel", on); b.setAttribute("aria-pressed", on);
  });
}

function openPicker() {
  ui.picker = { query: "", filter: 0 };
  $("picker").innerHTML = `<div class="pickhead">
      <h2 id="pickerTitle">Dodaj ćwiczenie</h2>
      <input type="search" id="pickerSearch" aria-label="Szukaj ćwiczenia" placeholder="Szukaj" autocomplete="off" autocorrect="off" enterkeyhint="search">
      <div class="chips">${FILTERS.map(([label], i) => btn("filter", label, `data-v="${i}"`)).join("")}</div>
    </div>
    <ul class="cues picklist" id="pickerList"></ul>
    <div class="pickfoot"><button type="button" class="wide on" id="pickerDone" data-act="closePicker"></button></div>`;
  $("picker").hidden = false;
  renderPickerList();
  setLocked(true);
  $("pickerDone").focus({ preventScroll: true });
}

function closePicker() {
  if ($("picker").hidden) return;
  $("picker").hidden = true;
  $("picker").innerHTML = "";
  setLocked(false);
  ui.draftError = "";
  render();
}

/* ----- active workout ----- */
function entryHtml(entry, ei) {
  const x = EXERCISE_DB[entry.exId];
  const { last, result } = entryPlan(entry);
  const warm = entry.sets.filter(s => s.warm).length, working = entry.sets.length - warm;
  const addedOpen = entry.sets.some(s => s.added && !s.done);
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
    btn("step", num(v), `data-id="${entry.exId}" data-v="${v}" aria-pressed="${entry.step === v}"`, entry.step === v ? "sel" : "")).join("")}</div>`;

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
      ${input("r", "numeric", x.type === "dist" ? "Metry" : "Powtórzenia", s.warm ? "" : bw ? "MAX" : entry.repMin === entry.repMax ? entry.repMin : `${entry.repMin}–${entry.repMax}`)}
      ${btn("check", "✓", at + ` aria-pressed="${s.done}" aria-label="Seria wykonana"`, s.done ? "on" : "")}
    </div>${hint ? `<p class="note msg">${ui.hint.text}</p>` : ""}`;
  }).join("");

  return `<div class="card">
    <div class="exhead">
      ${btn("gfx", renderExerciseArt(entry.exId, "tile"), `data-id="${entry.exId}" data-e="${ei}" aria-label="Szczegóły: ${esc(x.name)}"`, "tilebtn")}
      <div>
        <h3><button type="button" class="titlebtn" data-act="exInfo" data-id="${entry.exId}" data-e="${ei}">${esc(x.name)}</button></h3>
        <p class="sub">${warm ? `${warm} rozgrz. + ` : ""}${working} rob. · ${rangeText(x, entry.repMin, entry.repMax)}</p>
        ${tags.length ? `<div class="tags">${tags.map(t => `<span class="tag">${t}</span>`).join("")}</div>` : ""}
        <p class="sub">${last ? `Ostatnio (${Dates.short(last.date)}): ${lastText(last.sets, x)}` : "Pierwszy zapis — brak danych"}</p>
      </div>
    </div>
    ${directive}${stepper}
    <div class="set header ${bw ? "bw" : ""}"><span>SERIA</span><span>POPRZ.</span>${bw ? "" : "<span>KG</span>"}<span>${x.type === "dist" ? "M" : "POWT."}</span><span>✓</span></div>
    ${rows}
    <div class="row2 addsets">${btn("addSet", "+ Dodaj serię roboczą", `data-e="${ei}" data-v="work"${working >= 20 ? " disabled" : ""}`)}${btn("addSet", "+ Dodaj serię rozgrzewkową", `data-e="${ei}" data-v="warm"${warm >= 10 ? " disabled" : ""}`)}</div>
    ${addedOpen ? btn("removeSet", "Usuń ostatnią dodaną serię", `data-e="${ei}"`, "wide quiet") : ""}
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
      <div class="sesshead"><h1>${esc(a.routineName)}</h1><span class="rec"><i class="pulse" aria-hidden="true"></i><b id="elapsed"></b></span></div>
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
    return btn("open", `<span class="top"><b>${esc(w.routineName)}</b><span class="muted">${Dates.format(w.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span></span>
      <span class="meta">${minutes(w)} · ${num(t.volume, 0)} kg</span>
      <span class="meta">${t.muscles.slice(0, 3).map(m => `${m.name} ${pctText(m)}`).join(" · ")}</span>`, `data-id="${w.id}"`, "row");
  }).join("");
  return `<div class="head"><h1>Moje treningi</h1></div>` +
    (rows ? `<div class="card list">${rows}</div>` : empty("Nie masz jeszcze zapisanych treningów. Zacznij w zakładce „Moje rutyny”.")) +
    backupHtml();
}

function viewDetail(workout) {
  const t = totals(workout);
  const exercises = workout.exercises.map((e, ei) => {
    const x = EXERCISE_DB[e.exId];
    let w = 0, k = 0;
    const lines = e.sets.map(s => `<li class="${s.warm ? "warm" : ""}">${s.warm ? "R" + (++w) : ++k + "."} · ${s.w !== null && x.type !== "bw" ? num(s.w) + " kg × " : ""}${s.r ?? "—"} ${unit(x)}</li>`).join("");
    const mode = x.type === "bw" ? "" : e.mode === "increase" ? "Tryb: zwiększenie ciężaru" : e.mode === "stay" ? "Tryb: ten sam ciężar" : "Tryb: pierwszy zapis";
    return `<div class="card"><h3><button type="button" class="exhead small exlink" data-act="exInfo" data-id="${e.exId}" data-workout="${workout.id}" data-e="${ei}">${renderExerciseArt(e.exId, "mid")}<span class="titletext">${esc(x.name)}${mode ? `<span class="sub">${mode}</span>` : ""}</span></button></h3><ul class="sets">${lines}</ul></div>`;
  }).join("");
  const muscleRows = t.muscles.map(m => `<div class="muscle">
    <div class="head"><span>${m.name}</span><span>${pctText(m)} <small>${kg1(m.points)} pkt</small></span></div>
    <div class="bar"><i style="width:${m.percent}%"></i></div></div>`).join("");

  return `${btn("closeDetail", "← Wróć do listy", "", "link")}
    <h1>${esc(workout.routineName)}</h1>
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
    : ui.session && state.activeWorkout ? viewSession
    : ui.draft ? viewBuilder : viewRoutines;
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
  $("barText").textContent = `${time} · ${a.routineName}`;
  if ($("elapsed")) $("elapsed").textContent = time;
}

/* ==========================================================
   7. EVENTS
   ========================================================== */
function go(tab) {
  ui.tab = tab; ui.confirm = null; ui.detail = null; ui.weightMsg = ""; ui.backupMsg = ""; ui.pendingImport = null; ui.folderForm = null;
  if (tab === "routines") ui.session = !!state.activeWorkout;
  window.scrollTo(0, 0);
}

const blankSet = warm => ({ w: null, r: null, warm, done: false, edited: false });

function startWorkout(id) {
  if (state.activeWorkout) { ui.message = "Najpierw zakończ lub anuluj trwający trening."; window.scrollTo(0, 0); return; }
  const routine = routineById(id);
  if (!routine || !routine.items.length) return;
  state.activeWorkout = {
    id: uid("w"), routineId: routine.id, routineName: routine.name, date: Dates.today(), startedAt: Date.now(), completedAt: null,
    // a snapshot: editing or deleting the routine later does not change this workout
    exercises: routine.items.map(item => ({
      ...item, mode: null,
      sets: [...Array.from({ length: item.warmupSets }, () => blankSet(true)), ...Array.from({ length: item.workingSets }, () => blankSet(false))]
    }))
  };
  state.activeWorkout.exercises.forEach(prefill);
  ui.session = true;
  window.scrollTo(0, 0);
}

function addSet(ei, warm) {
  const entry = state.activeWorkout.exercises[ei];
  const set = { ...blankSet(warm), added: true };
  if (warm) {
    entry.sets.splice(entry.sets.filter(s => s.warm).length, 0, set);
    return;
  }
  const previous = entry.sets.filter(s => !s.warm).pop();
  entry.sets.push(set);
  // with no history there is no target weight, so carry over the set above
  if (!entryPlan(entry).result && previous && previous.w !== null) Object.assign(set, { w: previous.w, edited: true });
  else prefill(entry);
}

function removeSet(ei) {
  const sets = state.activeWorkout.exercises[ei].sets;
  for (let i = sets.length - 1; i >= 0; i--) if (sets[i].added && !sets[i].done) { sets.splice(i, 1); return; }
}

function finish(markFilled) {
  const a = state.activeWorkout;
  const exercises = a.exercises.map(e => {
    const bw = EXERCISE_DB[e.exId].type === "bw";
    const filled = s => s.r !== null && (bw || s.w !== null);
    const sets = e.sets.filter(s => filled(s) && (s.done || markFilled)).map(({ added, ...s }) => ({ ...s, done: true }));
    const { result } = entryPlan(e);
    return { ...e, mode: modeOf(e, result), sets };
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
      const hasRoutines = Array.isArray(raw.routines);
      if (!hasRoutines) { data.folders = state.folders; data.routines = state.routines; }
      ui.pendingImport = { data, info: `Plik: treningi ${data.workouts.length}, pomiary wagi ${Object.keys(data.bodyWeights).length}${hasRoutines ? `, rutyny ${data.routines.length}` : ""}. Import zastąpi obecne treningi (${state.workouts.length}) i pomiary (${weightList().length})${hasRoutines ? `, a także rutyny (${state.routines.length}) i foldery` : ". Rutyny i foldery zostają bez zmian"}.` };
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
  if (data) { state = data; ui.draft = null; ui.session = false; Storage.locked = false; Storage.problem = ""; }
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
  step: d => {
    const a = state.activeWorkout, routine = routineById(a.routineId);
    state.exerciseSteps[d.id] = +d.v;
    if (routine) routine.items.filter(i => i.exId === d.id).forEach(i => i.step = +d.v);
    a.exercises.filter(e => e.exId === d.id).forEach(e => { e.step = +d.v; prefill(e); });
  },
  addSet: d => addSet(+d.e, d.v === "warm"),
  removeSet: d => removeSet(+d.e),

  newFolder: () => { ui.folderForm = { id: null, name: "" }; },
  renameFolder: d => { ui.folderForm = { id: d.id, name: state.folders.find(f => f.id === d.id).name }; },
  folderCancel: () => { ui.folderForm = null; },
  toggleFolder: d => { if (!ui.collapsed.delete(d.id)) ui.collapsed.add(d.id); },
  askFolder: d => { ui.confirm = "f" + d.id; },
  deleteFolder: d => {
    if (d.v === "all") state.routines = state.routines.filter(r => r.folderId !== d.id);
    else state.routines.forEach(r => { if (r.folderId === d.id) r.folderId = null; });
    state.folders = state.folders.filter(f => f.id !== d.id);
    if (ui.draft && ui.draft.folderId === d.id) ui.draft.folderId = null;
    ui.confirm = null;
  },

  newRoutine: d => {
    if (ui.draft && draftDirty()) { ui.session = false; window.scrollTo(0, 0); return; }
    openBuilder(null, d.id || null);
  },
  editRoutine: d => openBuilder(routineById(d.id)),
  askRoutine: d => { ui.confirm = "r" + d.id; },
  deleteRoutine: d => { state.routines = state.routines.filter(r => r.id !== d.id); ui.confirm = null; },
  closeBuilder: () => {
    if (draftDirty()) ui.confirm = "draft"; else ui.draft = null;
    window.scrollTo(0, 0);
  },
  discardDraft: () => { ui.draft = null; ui.confirm = null; window.scrollTo(0, 0); },
  count: d => {
    const item = ui.draft.items[+d.i], [min, max] = d.k === "warmupSets" ? [0, 10] : [1, 12];
    item[d.k] = Math.min(max, Math.max(min, item[d.k] + +d.v));
  },
  itemStep: d => { ui.draft.items[+d.i].step = +d.v; },
  moveItem: d => {
    const items = ui.draft.items, i = +d.i, j = i + +d.v;
    if (j >= 0 && j < items.length) [items[i], items[j]] = [items[j], items[i]];
  },
  removeItem: d => { ui.draft.items.splice(+d.i, 1); ui.draftError = ""; },
  saveRoutine: () => saveRoutine(),
  copy: d => {
    const e = state.activeWorkout.exercises[+d.e], s = e.sets[+d.s];
    if (s.done) return;
    const index = e.sets.slice(0, +d.s).filter(v => !v.warm).length;
    const prev = entryPlan(e).last.sets[index];
    Object.assign(s, { w: prev.w, r: prev.r, edited: true });
  },
  check: d => {
    const e = state.activeWorkout.exercises[+d.e], s = e.sets[+d.s], x = EXERCISE_DB[e.exId];
    ui.confirm = null;
    if (s.done) { s.done = false; return; }
    // fixed targets (10, 12, 30 m) are filled in by the check itself
    if (s.r === null && !s.warm && x.type !== "bw" && e.repMin === e.repMax) s.r = e.repMin;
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

  /* the target line shown in the exercise modal depends on where it was opened from */
  const itemFor = d => {
    if (d.routine) return routineById(d.routine).items[+d.i];
    if (d.draft !== undefined) return ui.draft.items[+d.draft];
    if (d.workout) return state.workouts.find(w => w.id === d.workout).exercises[+d.e];
    return d.e !== undefined && state.activeWorkout ? state.activeWorkout.exercises[+d.e] : null;
  };

  document.addEventListener("click", event => {
    if (event.target.id === "preview") { closePreview(); return; }
    const el = event.target.closest("[data-act]");
    if (!el) return;
    if (el.dataset.act === "gfx" || el.dataset.act === "exInfo") { openExerciseModal(el.dataset.id, itemFor(el.dataset), el); return; }
    if (el.dataset.act === "closePreview") { closePreview(); return; }
    if (el.dataset.act === "openPicker") { openPicker(); return; }
    if (el.dataset.act === "closePicker") { closePicker(); return; }
    if (el.dataset.act === "filter") { ui.picker.filter = +el.dataset.v; renderPickerList(); $("pickerList").scrollTop = 0; return; }
    if (el.dataset.act === "pick") {
      addExerciseToRoutine(el.dataset.id);
      const top = $("pickerList").scrollTop;
      renderPickerList();
      $("pickerList").scrollTop = top;
      return;
    }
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
    if (el.id === "pickerSearch") { ui.picker.query = el.value; renderPickerList(); $("pickerList").scrollTop = 0; return; }
    if (el.id === "folderName") { ui.folderForm.name = el.value; return; }
    if (el.id === "routineName") { ui.draft.name = el.value; return; }
    if (el.dataset.range) { ui.draft.items[+el.dataset.i][el.dataset.range] = el.value; return; }
    if (!el.dataset.set || !state.activeWorkout) return;
    const entry = state.activeWorkout.exercises[+el.dataset.e], s = entry.sets[+el.dataset.s], key = el.dataset.set;
    s[key] = key === "w" ? parseNum(el.value, 0, 1000, 2) : parseNum(el.value, 0, 10000, 0);
    if (key === "w") s.edited = el.value.trim() !== "";
    if (s.done && s[key] === null && !(key === "w" && EXERCISE_DB[entry.exId].type === "bw")) {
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
    } else if (el.id === "routineFolder") {
      ui.draft.folderId = el.value || null;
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
    if (event.target.id === "folderForm") {
      const name = cleanName(ui.folderForm.name), id = ui.folderForm.id;
      if (!name) { $("folderName").focus(); return; }
      if (id) state.folders.find(f => f.id === id).name = name;
      else state.folders.push({ id: uid("f"), name, order: state.folders.reduce((a, f) => Math.max(a, f.order + 1), 0) });
      ui.folderForm = null;
      Storage.save();
      if (document.activeElement) document.activeElement.blur();
      render();
      return;
    }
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
    if (e.key === "Escape") { if (!$("preview").hidden) closePreview(); else closePicker(); }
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
