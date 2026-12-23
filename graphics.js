/* Exercise diagrams, drawn in code on a 120 x 96 grid.
   No ids, gradients or patterns, so any number of copies can share a page.
   window.EXERCISE_GRAPHICS[id] -> <svg>; window.renderExerciseGraphic(id, sizeClass) -> framed tile. */
(() => {
  "use strict";
  const INK = "#CFCFD8", DIM = "#7C7C88", FAINT = "#1F1F26", BG = "#0A0A0E";
  const ACCENT = "var(--accent,#94B8A6)";
  const stroke = (color, width, extra = "") =>
    `style="fill:none;stroke:${color};stroke-width:${width};stroke-linecap:round;stroke-linejoin:round${extra}"`;

  /* ---------- primitives ---------- */
  const line = (d, color = INK, width = 2.3, extra = "") => `<path d="${d}" ${stroke(color, width, extra)}/>`;
  const limb = (d, far) => line(d, far ? DIM : INK, far ? 2 : 2.5);
  const dash = (d, color = DIM) => line(d, color, 1.2, ";stroke-dasharray:3 3");
  const muscle = (d, width = 7) => line(d, ACCENT, width, ";opacity:.5");
  const patch = d => `<path d="${d}" style="fill:${ACCENT};opacity:.45;stroke:none"/>`;
  const ring = (x, y, r, color = INK, width = 2, fill = "none") =>
    `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${fill};stroke:${color};stroke-width:${width}"/>`;
  const head = (x, y) => ring(x, y, 5.8, INK, 2.3, BG);
  const joints = (...points) => points.map(([x, y]) => ring(x, y, 1.7, INK, 1.2, BG)).join("");
  const box = (x, y, w, h, color = INK, fill = BG) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" style="fill:${fill};stroke:${color};stroke-width:2"/>`;
  const floor = (x1 = 8, x2 = 112, y = 86) => line(`M${x1} ${y}H${x2}`, DIM, 1.4);
  /* barbell seen end-on */
  const plate = (x, y, r) => ring(x, y, r, INK, 2) + ring(x, y, r * 0.55, DIM, 1.2) + ring(x, y, 2, INK, 1.4, BG);
  /* dumbbell centred on the hand; flat = handle runs left-right */
  const dumbbell = (x, y, flat = true, color = INK) => flat
    ? line(`M${x - 6} ${y}H${x + 6}`, color, 2) + box(x - 9, y - 5, 3.5, 10, color) + box(x + 5.5, y - 5, 3.5, 10, color)
    : line(`M${x} ${y - 6}V${y + 6}`, color, 2) + box(x - 5, y - 9, 10, 3.5, color) + box(x - 5, y + 5.5, 10, 3.5, color);
  /* open chevron at (x,y) pointing at angle (degrees, 0 = right, 90 = down) */
  const tip = (x, y, angle, size = 5) => {
    const p = a => `${(x - size * Math.cos(a)).toFixed(1)} ${(y - size * Math.sin(a)).toFixed(1)}`;
    const a = angle * Math.PI / 180;
    return line(`M${p(a - 0.65)}L${x} ${y}L${p(a + 0.65)}`, ACCENT, 1.8);
  };
  const arrow = (d, x, y, angle) => line(d, ACCENT, 1.8) + tip(x, y, angle);
  const pulley = (x, y) => ring(x, y, 4, INK, 1.8, BG) + ring(x, y, 1, DIM, 1.2);
  const cable = d => line(d, DIM, 1.3);

  const backdrop = () => {
    let dots = "";
    for (let x = 12; x < 120; x += 12) for (let y = 12; y < 96; y += 12) dots += `M${x} ${y}h.01`;
    return `<rect width="120" height="96" style="fill:${BG}"/>` + line(dots, FAINT, 1.6) +
      line("M3 9V3H9 M111 3h6v6 M117 87v6h-6 M9 93H3v-6", "#3A3A48", 1);
  };

  /* ---------- the 19 diagrams ---------- */
  const art = {
    squat_barbell: () =>
      floor() + plate(57, 40, 18) + ring(57, 40, 14, INK, 1.6) +
      limb("M54 66L72 66L60 84", true) +
      muscle("M51 66L77 63", 8) + patch("M42 61q9-6 14 3q-3 10-12 7q-5-4-2-10z") +
      line("M63 39L50 66", INK, 3.6) + limb("M50 66L77 63L63 84") + limb("M63 84H74") +
      line("M63 39L70 32", INK, 2.5) + head(73, 27) +
      limb("M63 41L52 54L57 40") + joints([50, 66], [77, 63], [63, 84], [63, 40], [52, 54]) +
      arrow("M100 30V68", 100, 68, 90) + tip(100, 30, -90) + line("M106 38V60", ACCENT, 1.2),

    light_squat_barbell: () =>
      floor() + plate(58, 34, 10) +
      limb("M54 60L71 67L64 84", true) +
      muscle("M51 60L74 66", 8) + patch("M43 55q9-6 13 3q-3 9-11 7q-5-4-2-10z") +
      line("M62 33L50 60", INK, 3.6) + limb("M50 60L74 66L66 84") + limb("M66 84H77") +
      line("M62 33L68 26", INK, 2.5) + head(71, 21) +
      limb("M62 35L51 46L58 34") + joints([50, 60], [74, 66], [66, 84], [62, 34], [51, 46]) +
      dash("M98 20V74", ACCENT) + tip(98, 20, -90) + tip(98, 74, 90) +
      line("M94 33h8M94 47h8M94 61h8", DIM, 1.2),

    incline_bench_barbell: () =>
      floor() + line("M26 51L68 73H84", INK, 3) + line("M40 59L34 86M68 73V86M82 73V86", DIM, 1.8) +
      plate(45, 21, 14) +
      limb("M68 65L88 62L95 86", true) +
      muscle("M45 48L57 54", 8) +
      limb("M42 50L68 65L84 58L90 84H97") + head(32, 43) +
      limb("M43 50L49 36L45 21") + joints([42, 50], [68, 65], [84, 58], [49, 36]) +
      arrow("M68 40Q76 26 66 12", 66, 12, -126),

    incline_bench_db: () =>
      floor() + line("M45 36H75L72 76H48Z", DIM, 1.6) + line("M50 76L46 86M70 76l4 10", DIM, 1.6) +
      patch("M49 56q5-4 10 0v7q-6 3-11-2z") + patch("M71 56q-5-4-10 0v7q6 3 11-2z") +
      limb("M46 54H74L67 74H53Z") + limb("M54 74L40 71L37 86M66 74l14-3 3 15") + head(60, 44) +
      limb("M46 54L31 46L43 25") + limb("M74 54L89 46L77 25") +
      dumbbell(43, 23) + dumbbell(77, 23) + joints([46, 54], [74, 54], [31, 46], [89, 46]) +
      arrow("M20 36Q21 15 40 9", 40, 9, -18) + arrow("M100 36Q99 15 80 9", 80, 9, 198),

    tbar_row: () =>
      floor() + box(8, 82, 16, 4, INK) + ring(16, 82, 2, INK, 1.4, BG) + line("M16 81L96 52", INK, 2.6) +
      plate(92, 53.5, 10) +
      muscle("M54 50L72 42", 9) +
      limb("M50 53L68 68L58 86", true) + limb("M50 53L64 70L54 86H64") + limb("M50 53L75 40") + head(85, 34) +
      limb("M75 40L61 46L72 60") + line("M72 54v12", INK, 2) + joints([50, 53], [64, 70], [75, 40], [61, 46]) +
      arrow("M109 72V42", 109, 42, -90),

    walking_lunges_db: () =>
      floor() +
      dumbbell(72, 51, true, DIM) + limb("M60 31L69 41L72 51", true) +
      limb("M60 56L47 76L30 85", true) +
      muscle("M63 58L81 64", 8) + patch("M51 52q10-5 13 3q-3 10-12 7q-4-4-1-10z") +
      line("M60 30V56", INK, 3.4) + limb("M60 56L84 64V86H93") + head(61, 19) +
      limb("M60 32L52 43L50 53") + dumbbell(50, 55) + joints([60, 56], [84, 64], [47, 76], [60, 32]) +
      arrow("M64 92H106", 106, 92, 0) + line("M52 92h4M40 92h4", ACCENT, 1.8),

    lateral_raise_db: () =>
      floor() + patch("M43 34q5-7 12-2l-4 8q-7 1-8-6z") + patch("M77 34q-5-7-12-2l4 8q7 1 8-6z") +
      limb("M49 34H71L66 58H54Z") + limb("M55 58L50 72L48 86H42M65 58l5 14 2 14h6") + head(60, 22) +
      limb("M49 34L33 36L19 35M71 34l16 2 14-1") + dumbbell(17, 35, false) + dumbbell(103, 35, false) +
      joints([49, 34], [71, 34], [33, 36], [87, 36]) +
      arrow("M30 67Q14 62 10 48", 10, 48, -106) + arrow("M90 67Q106 62 110 48", 110, 48, -74),

    pallof_press: () =>
      floor() + line("M10 8V86M15 8V86", DIM, 1.8) + pulley(17, 43) + cable("M21 43H56") +
      patch("M54 47h12l-2 17h-8z") +
      limb("M50 32H74L69 65H55Z") + limb("M56 65L51 86H45M68 65l5 21h6") + head(62, 20) +
      limb("M50 32L45 48L57 43M74 32l5 16-12-5") + ring(62, 43, 6.5, INK, 2.2, BG) + line("M62 39v8", INK, 2) +
      joints([50, 32], [74, 32], [45, 48], [79, 48]) +
      arrow("M46 60Q62 80 86 62", 86, 62, -40) + line("M84 54L94 66", ACCENT, 2.4),

    deadlift_trap_bar: () =>
      floor() + line("M31 65L43 58H77L89 65", DIM, 2) + line("M31 65H14M89 65h17", INK, 2.4) +
      box(12, 50, 6, 30) + box(20, 54, 5, 22) + box(102, 50, 6, 30) + box(95, 54, 5, 22) +
      muscle("M55 55L49 68", 7) + muscle("M65 55l6 13", 7) + patch("M51 50h18l-3 9H54z") +
      muscle("M43 53L42 63", 7) + muscle("M77 53l1 10", 7) +
      limb("M48 33H72L67 55H53Z") + limb("M55 55L47 70L50 86H44M65 55l8 15-3 16h6") + head(60, 22) +
      limb("M48 33L44 48L42 64M72 33l4 15 2 16") +
      line("M31 65L43 72H77L89 65", INK, 2.6) + line("M38 64h9M73 64h9", INK, 3) +
      joints([48, 33], [72, 33], [47, 70], [73, 70]) +
      arrow("M94 40V14", 94, 14, -90),

    ohp_barbell: () =>
      floor() + line("M10 17H110", INK, 2.4) + box(14, 6, 5, 22) + box(21, 9, 4, 16) + box(101, 6, 5, 22) + box(95, 9, 4, 16) +
      patch("M42 44q4-8 13-3l-4 9q-8 1-9-6z") + patch("M78 44q-4-8-13-3l4 9q8 1 9-6z") +
      limb("M48 45H72L67 66H53Z") + limb("M55 66L52 86H46M65 66l3 20h6") + head(60, 34) +
      limb("M48 45L36 36L42 17M72 45l12-9-6-19") + joints([48, 45], [72, 45], [36, 36], [84, 36]) +
      arrow("M100 62V34", 100, 34, -90) + arrow("M20 62V34", 20, 34, -90),

    lat_pulldown_wide: () =>
      pulley(60, 7) + cable("M60 11V23") + line("M11 33L23 23H97L109 33", INK, 2.6) +
      patch("M49 46L58 66H52Z") + patch("M71 46L62 66h6Z") + muscle("M50 47L55 63", 6) + muscle("M70 47l-5 16", 6) +
      limb("M48 45H72L67 68H53Z") + head(60, 34) + limb("M48 45L33 40L24 23M72 45l15-5 9-17") +
      limb("M55 68L42 73L40 88M65 68l13 5 2 15") + box(33, 65, 16, 5) + box(71, 65, 16, 5) + line("M50 75h20M60 75v13", DIM, 2) +
      joints([48, 45], [72, 45], [33, 40], [87, 40]) +
      arrow("M11 42V64", 11, 64, 90) + arrow("M109 42V64", 109, 64, 90),

    lat_pulldown_close: () =>
      floor() + line("M96 86V6H74", DIM, 1.8) + pulley(72, 9) + cable("M71 13L63 39") +
      line("M63 39L56 48M63 39l5 9M55 50h4M66 50h4", INK, 2.2) +
      line("M28 72H52M40 72V86", INK, 2.4) +
      muscle("M39 45L38 64", 8) +
      limb("M45 43L42 69L68 66L72 86H79") + head(46, 30) + limb("M45 44L38 61L60 50") +
      ring(66, 58, 5, INK, 2, BG) + line("M71 58H96", DIM, 1.8) +
      joints([45, 44], [42, 69], [68, 66], [38, 61]) +
      arrow("M82 24V48", 82, 48, 90),

    hip_thrust: () =>
      floor() + box(9, 58, 24, 7) + line("M13 65V86M29 65V86", DIM, 2) +
      plate(61, 50, 16) +
      limb("M61 54L80 56L76 86", true) +
      patch("M49 53q9 14 21 2q-4-8-12-6z") +
      limb("M32 54L61 52L85 52L86 86H95") + head(22, 45) + limb("M33 54L45 64L57 52") +
      joints([33, 54], [61, 52], [85, 52], [86, 86]) +
      arrow("M40 36Q50 14 76 24", 76, 24, 30),

    triceps_pushdown: () =>
      floor() + line("M102 86V6H92", DIM, 1.8) + pulley(90, 10) + cable("M87 13L66 67") +
      muscle("M49 34L50 49", 7) +
      limb("M46 56L41 70L42 86H50", true) + limb("M52 31L45 56L52 71L50 86H59") + head(57, 20) +
      limb("M52 33L53 51L65 68") + line("M60 69L71 65", INK, 3) +
      joints([52, 33], [53, 51], [45, 56], [52, 71]) +
      arrow("M76 46Q86 60 78 76", 78, 76, 118),

    cable_bicep_curl: () =>
      floor() + line("M108 86V62", DIM, 3) + pulley(103, 80) + cable("M101 77L72 44") +
      muscle("M52 34L55 50", 7) +
      limb("M44 56L40 70L40 86H48", true) + limb("M48 31L44 56L49 71L48 86H57") + head(51, 20) +
      limb("M49 33L53 52L71 43") + line("M70 39l5 8", INK, 3) +
      joints([49, 33], [53, 52], [44, 56], [49, 71]) +
      arrow("M84 58Q96 42 82 26", 82, 26, -133),

    farmers_walk: () =>
      patch("M50 33l10-5 10 5-10 6z") + muscle("M37 48L36 59", 8) + muscle("M83 48l1 11", 8) +
      limb("M47 33H73L67 54H53Z") + limb("M55 54L50 68L48 80H42M65 54l6 12-2 16h7") + head(60, 20) +
      limb("M47 33L39 46L36 61M73 33l8 13 3 15") + box(27, 61, 17, 17) + box(76, 61, 17, 17) +
      line("M31 61v-4h9v4M80 61v-4h9v4", INK, 1.8) + joints([47, 33], [73, 33], [39, 46], [81, 46]) +
      line("M52 85l8 4 8-4M54 90l6 3 6-3", ACCENT, 1.8),

    face_pull: () =>
      floor() + line("M112 86V8", DIM, 1.8) + pulley(108, 30) + cable("M104 30H82") +
      line("M82 30L65 19M82 30L65 41", INK, 1.8, ";stroke-dasharray:4 1.5") +
      patch("M35 45q8-8 13 0l-4 10q-8 0-9-10z") + muscle("M42 51L42 60", 7) +
      limb("M42 68L34 77L28 86H35", true) + limb("M45 46L42 68L53 76L55 86H63") + head(49, 31) +
      limb("M45 48L30 46L64 41", true) + limb("M45 47L29 23L63 19") + ring(65, 19, 2.4) + ring(65, 41, 2.4) +
      joints([45, 47], [29, 23], [42, 68], [53, 76]) +
      arrow("M98 54H70", 70, 54, 180),

    suitcase_carry: () =>
      dash("M60 3V93") + dash("M38 33H47M73 33h9") +
      patch("M66 39l5-3-4 19-5-1z") + muscle("M80 49L83 62", 8) +
      limb("M47 33H73L67 56H53Z") + limb("M55 56L51 72L50 86H44M65 56l5 16v14h7") + head(60, 20) +
      limb("M47 33L34 43L28 55") + ring(28, 56, 2.2) + limb("M73 33L79 49L84 63") +
      dumbbell(85, 67) + box(73, 59, 6, 16) + box(91, 59, 6, 16) +
      joints([47, 33], [73, 33], [34, 43], [79, 49]) + floor(28, 92, 89),

    hanging_leg_raise: () =>
      line("M14 9H94", INK, 3) + line("M20 9V4M88 9V4", DIM, 2) +
      muscle("M50 37L49 54", 8) +
      limb("M46 57L66 50L74 65", true) + limb("M46 34L44 58L68 42L74 59L81 61") + line("M46 34L55 30", INK, 2.3) + head(60, 27) +
      limb("M46 34L49 21L53 10", true) + limb("M45 35L37 22L43 10") + ring(45, 9, 2.6, INK, 1.8, BG) +
      joints([45, 35], [44, 58], [68, 42], [74, 59]) +
      arrow("M84 76Q104 56 88 32", 88, 32, -124)
  };

  const EXERCISE_GRAPHICS = {};
  for (const [id, draw] of Object.entries(art)) {
    EXERCISE_GRAPHICS[id] = `<svg viewBox="0 0 120 96" aria-hidden="true" focusable="false">${backdrop()}${draw()}</svg>`;
  }
  window.EXERCISE_GRAPHICS = EXERCISE_GRAPHICS;
  window.renderExerciseGraphic = (exerciseId, sizeClass = "") =>
    `<span class="gfx ${sizeClass}">${EXERCISE_GRAPHICS[exerciseId] || ""}</span>`;
})();
