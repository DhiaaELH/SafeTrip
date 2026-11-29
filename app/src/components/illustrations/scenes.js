// First-aid step illustrations, drawn as simple pictograms (thick rounded strokes,
// like safety cards). Each scene is a list of shapes in a 240×160 box; the same data
// is rendered in the app (react-native-svg) and in previews.
//
// Color tokens: r = rescuer (violet), v = victim (pink), a = accent (blue),
// ok = green, no = red, warn = orange, ink = neutral, w = white.

// ---------- drawing helpers ----------
const L = (x1, y1, x2, y2, c, w = 10, o) => ({ t: 'line', x1, y1, x2, y2, c, w, o });
const Ci = (cx, cy, r, c, o, stroke, sw) => ({ t: 'circle', cx, cy, r, c, o, stroke, sw });
const R = (x, y, w, h, c, rx = 6, o, stroke, sw) => ({ t: 'rect', x, y, w, h, c, rx, o, stroke, sw });
const P = (d, c, w, fill, o) => ({ t: 'path', d, c, w, fill, o });
const T = (x, y, text, c = 'ink', s = 18, bold = true) => ({ t: 'text', x, y, text, c, s, bold });

// A figure from its joints: h head, n neck, p pelvis, a1/a2 arms [elbow, hand], l1/l2 legs [knee, foot].
// The second arm and leg are drawn behind, slightly transparent, for depth.
function fig(j, c) {
  const out = [];
  const limb = (from, seg, o) => {
    out.push(L(from[0], from[1], seg[0][0], seg[0][1], c, 9, o));
    out.push(L(seg[0][0], seg[0][1], seg[1][0], seg[1][1], c, 9, o));
  };
  if (j.a2) limb(j.n, j.a2, 0.5);
  if (j.l2) limb(j.p, j.l2, 0.5);
  out.push(L(j.n[0], j.n[1], j.p[0], j.p[1], c, 17));
  if (j.l1) limb(j.p, j.l1);
  if (j.a1) limb(j.n, j.a1);
  out.push(Ci(j.h[0], j.h[1], 11, c));
  return out;
}

// Common poses.
const standing = (x, c, arms) =>
  fig(
    {
      h: [x, 40], n: [x, 58], p: [x, 94],
      a1: arms?.a1 || [[x + 9, 76], [x + 11, 96]],
      a2: arms?.a2 || [[x - 9, 76], [x - 11, 96]],
      l1: [[x + 6, 114], [x + 7, 134]], l2: [[x - 6, 114], [x - 7, 134]],
    },
    c,
  );
// Lying on the back, head on the left.
const lying = (x = 30, c = 'v', y = 122, legsUp = false) =>
  fig(
    {
      h: [x + 4, y - 8], n: [x + 22, y - 3], p: [x + 70, y],
      a1: [[x + 42, y + 3], [x + 60, y + 5]], a2: [[x + 42, y], [x + 60, y + 2]],
      l1: legsUp ? [[x + 98, y - 16], [x + 124, y - 26]] : [[x + 96, y - 1], [x + 124, y + 1]],
      l2: legsUp ? [[x + 98, y - 13], [x + 124, y - 22]] : [[x + 96, y + 2], [x + 124, y + 3]],
    },
    c,
  );
// Kneeling rescuer on the right, leaning towards (tx, ty) with both hands.
const kneeling = (x, tx, ty, c = 'r') =>
  fig(
    {
      h: [x - 16, 58], n: [x - 10, 72], p: [x + 6, 102],
      a1: [[x - 18, 90], [tx, ty]], a2: [[x - 22, 88], [tx - 2, ty - 2]],
      l1: [[x - 6, 126], [x + 22, 128]], l2: [[x + 4, 126], [x + 30, 128]],
    },
    c,
  );
const ground = (o = 0.18) => L(14, 136, 226, 136, 'ink', 3, o);
const cross = (cx, cy, s = 26) => [Ci(cx, cy, s, 'w', 1, 'no', 5), L(cx - s * 0.62, cy + s * 0.62, cx + s * 0.62, cy - s * 0.62, 'no', 5)];
const check = (cx, cy, s = 16) => [Ci(cx, cy, s, 'ok'), P(`M${cx - s * 0.45} ${cy} l${s * 0.32} ${s * 0.34} l${s * 0.6} -${s * 0.66}`, 'w', 4)];
const arrowDown = (x, y, c = 'a') => [L(x, y, x, y + 22, c, 5), P(`M${x - 8} ${y + 14} L${x} ${y + 24} L${x + 8} ${y + 14}`, c, 5)];
const phone = (x, y, num, c = 'a') => [
  R(x, y, 52, 92, c, 12),
  R(x + 6, y + 12, 40, 62, 'w', 4),
  T(x + 26, y + 50, num, c, 17),
  Ci(x + 26, y + 83, 4, 'w'),
];
const clock = (cx, cy, r, label, c = 'a') => [
  Ci(cx, cy, r, 'w', 1, c, 6),
  L(cx, cy, cx, cy - r * 0.6, c, 5),
  L(cx, cy, cx + r * 0.45, cy + r * 0.2, c, 5),
  ...(label ? [T(cx, cy + r + 22, label, c, 16)] : []),
];
const waves = (x, y, c = 'a') => [P(`M${x} ${y - 8} q8 8 0 16`, c, 4), P(`M${x + 9} ${y - 14} q13 14 0 28`, c, 4, null, 0.6)];
const drops = (pts, c = 'a') => pts.map(([x, y]) => P(`M${x} ${y} q-7 10 0 13 q7 -3 0 -13 z`, c, 1, c));
const ice = (x, y, s = 30) => [R(x, y, s, s, 'a', 7, 0.35, 'a', 3), P(`M${x + 7} ${y + 9} l8 -3`, 'w', 3)];
const blanket = (x, y, w) => R(x, y, w, 16, 'warn', 8, 0.85);
const triangle = (x, y, s = 40, c = 'no') => [P(`M${x} ${y} l${s / 2} -${s * 0.86} l${s / 2} ${s * 0.86} z`, c, 5, 'w'), T(x + s / 2, y - 7, '!', c, 16)];
const car = (x, y, c = 'a') => [
  P(`M${x} ${y} h96 v-18 l-16 -20 h-50 l-18 20 h-12 z`, c, 4, c, 1),
  R(x + 34, y - 34, 18, 13, 'w', 3, 0.9),
  R(x + 56, y - 34, 20, 13, 'w', 3, 0.9),
  Ci(x + 22, y + 2, 10, 'ink'),
  Ci(x + 76, y + 2, 10, 'ink'),
  Ci(x + 2, y - 10, 5, 'warn'),
  Ci(x + 94, y - 10, 5, 'warn'),
];

// ---------- scenes ----------
export const SCENES = {
  // Secure the scene: car with hazard lights, warning triangle behind, safety vest.
  hazard: [ground(), ...car(22, 120), ...triangle(158, 132, 44), Ci(208, 60, 18, 'warn', 0.25), T(208, 66, '30m', 'warn', 13)],
  // Call for help (phone with the number).
  call: [Ci(120, 80, 62, 'a', 0.1), ...phone(94, 30, '190'), ...waves(156, 60), ...waves(150, 100)],
  call198: [Ci(120, 80, 62, 'a', 0.1), ...phone(94, 30, '198'), ...waves(156, 60)],
  // Don't move the injured person.
  no_move: [ground(), ...lying(28, 'v'), L(58, 96, 128, 96, 'no', 5, 0.8), P('M118 88 L130 96 L118 104', 'no', 5), ...cross(196, 60, 22)],
  // Never remove a motorcyclist's helmet.
  helmet: [
    ground(),
    ...fig({ h: [52, 118], n: [70, 121], p: [116, 123], a1: [[92, 126], [110, 128]], l1: [[142, 122], [170, 124]], l2: [[142, 125], [170, 127]] }, 'v'),
    P('M36 116 a17 17 0 0 1 34 -4 l2 12 h-36 z', 'ink', 3, 'ink'),
    ...cross(178, 54, 24),
  ],
  // Talk, cover, watch the breathing.
  talk: [ground(), ...lying(24, 'v'), blanket(52, 112, 98), ...kneeling(118, 50, 102), ...waves(24, 92), T(196, 62, '...', 'r', 26)],
  // Check if they respond: tap shoulders, speak loudly.
  check_response: [ground(), ...lying(24, 'v'), ...kneeling(112, 52, 112), T(160, 58, '?', 'r', 30), ...waves(24, 92, 'r')],
  // Check breathing: head tilted, ear close to the mouth.
  check_breathing: [ground(), ...lying(30, 'v'), ...kneeling(100, 40, 102), ...clock(196, 48, 18, '10 s'), P('M26 96 q-8 -10 0 -20', 'a', 3)],
  // Hands at the center of the chest.
  cpr_hands: [ground(), ...lying(20, 'v'), ...fig({ h: [92, 44], n: [96, 60], p: [116, 96], a1: [[76, 82], [68, 106]], a2: [[80, 80], [66, 104]], l1: [[118, 128], [148, 130]], l2: [[128, 128], [156, 130]] }, 'r'), Ci(66, 108, 7, 'a')],
  // Push hard and fast (arrows + rhythm).
  cpr_push: [ground(), ...lying(20, 'v'), ...fig({ h: [92, 44], n: [96, 60], p: [116, 96], a1: [[76, 82], [68, 106]], a2: [[80, 80], [66, 104]], l1: [[118, 128], [148, 130]], l2: [[128, 128], [156, 130]] }, 'r'), ...arrowDown(46, 74, 'no'), T(196, 64, '100-120', 'no', 16), T(196, 84, '/ min', 'ink', 13, false), T(196, 112, '5 cm', 'a', 16)],
  // Defibrillator.
  aed: [R(64, 30, 112, 96, 'ok', 16), R(80, 46, 80, 50, 'w', 10), P('M126 50 l-18 24 h14 l-8 20 l22 -28 h-14 z', 'ok', 2, 'ok'), Ci(98, 112, 7, 'w'), Ci(142, 112, 7, 'w')],
  // Recovery position, step 1 (arm bent, turning on the side).
  recovery_turn: [ground(), ...fig({ h: [40, 112], n: [58, 116], p: [104, 118], a1: [[54, 96], [38, 94]], a2: [[78, 122], [96, 124]], l1: [[118, 100], [138, 120]], l2: [[130, 120], [158, 122]] }, 'v'), ...kneeling(160, 104, 108), P('M64 78 a26 26 0 0 1 40 6', 'a', 4), P('M98 78 l8 8 l-10 4', 'a', 4)],
  // Recovery position (lying on the side, top leg bent).
  recovery: [ground(), ...fig({ h: [52, 106], n: [70, 110], p: [118, 116], a1: [[60, 96], [44, 116]], a2: [[90, 124], [104, 130]], l1: [[142, 104], [150, 130]], l2: [[146, 126], [176, 130]] }, 'v'), ...check(196, 50)],
  // Choking: hands at the throat.
  choking: [ground(), ...standing(120, 'v', { a1: [[134, 68], [124, 52]], a2: [[106, 68], [116, 52]] }), ...cross(184, 50, 18), P('M70 44 q-10 10 0 20 M58 38 q-16 16 0 32', 'no', 4)],
  // 5 back blows: victim leaning forward, rescuer behind.
  back_blows: [
    ground(),
    ...fig({ h: [78, 66], n: [92, 74], p: [118, 100], a1: [[78, 92], [70, 112]], a2: [[86, 92], [80, 112]], l1: [[120, 118], [118, 134]], l2: [[112, 118], [108, 134]] }, 'v'),
    ...fig({ h: [168, 40], n: [166, 58], p: [168, 94], a1: [[140, 62], [118, 74]], a2: [[150, 76], [128, 88]], l1: [[172, 114], [174, 134]], l2: [[162, 114], [160, 134]] }, 'r'),
    T(206, 44, '×5', 'no', 20),
    P('M110 54 l6 -8 M120 56 l2 -10 M128 60 l6 -6', 'no', 3),
  ],
  // 5 abdominal thrusts (Heimlich).
  abdominal: [
    ground(),
    ...fig({ h: [100, 42], n: [100, 60], p: [102, 96], a1: [[90, 78], [86, 96]], l1: [[106, 116], [106, 134]], l2: [[96, 116], [94, 134]] }, 'v'),
    ...fig({ h: [134, 40], n: [130, 58], p: [128, 96], a1: [[112, 74], [104, 80]], a2: [[118, 78], [106, 82]], l1: [[134, 116], [138, 134]], l2: [[122, 116], [120, 134]] }, 'r'),
    Ci(104, 81, 7, 'a'),
    P('M86 82 l16 -6', 'a', 4),
    T(186, 52, '×5', 'no', 20),
  ],
  // Alternate 5 and 5.
  repeat: [Ci(120, 80, 54, 'r', 0.1), P('M84 80 a36 36 0 0 1 66 -18', 'r', 6), P('M146 52 l6 12 l-13 2', 'r', 6), P('M156 80 a36 36 0 0 1 -66 18', 'a', 6), P('M94 108 l-6 -12 l13 -2', 'a', 6), T(100, 76, '5', 'r', 22), T(140, 100, '5', 'a', 22)],
  // Press hard on the wound with a clean cloth.
  pressure: [
    ground(),
    L(40, 104, 150, 104, 'v', 22),
    Ci(30, 104, 13, 'v'),
    R(98, 88, 34, 22, 'w', 6, 1, 'a', 3),
    ...drops([[86, 110], [76, 118]], 'no'),
    ...fig({ h: [150, 38], n: [150, 56], p: [166, 92], a1: [[128, 72], [114, 88]], a2: [[134, 70], [118, 86]], l1: [[160, 118], [190, 122]], l2: [[172, 118], [200, 122]] }, 'r'),
    ...arrowDown(116, 54, 'a'),
  ],
  // Lie the victim down.
  lie_down: [ground(), ...lying(40, 'v'), P('M100 66 a30 30 0 0 1 40 24', 'a', 4), P('M136 82 l4 10 l-10 0', 'a', 4)],
  // Keep the pressure / tight bandage.
  bandage: [L(40, 92, 190, 92, 'v', 28), Ci(28, 92, 16, 'v'), R(104, 70, 34, 44, 'w', 8, 1, 'a', 4), L(108, 80, 134, 80, 'a', 3, 0.6), L(108, 92, 134, 92, 'a', 3, 0.6), L(108, 104, 134, 104, 'a', 3, 0.6), ...check(196, 44, 14)],
  // Cool the burn with water for 20 minutes.
  cool_water: [R(70, 20, 16, 34, 'ink', 4, 0.7), R(56, 18, 44, 10, 'ink', 4, 0.7), ...drops([[78, 62], [72, 76], [84, 84]], 'a'), L(40, 104, 140, 104, 'v', 22), Ci(150, 104, 13, 'v'), Ci(80, 100, 10, 'warn', 0.8), ...clock(194, 66, 22, '20 min')],
  // No ice, no toothpaste, no butter.
  no_ice: [...ice(54, 60, 40), R(118, 56, 22, 48, 'ok', 6, 0.6), R(124, 48, 10, 10, 'ink', 3, 0.5), ...cross(186, 80, 26)],
  // Remove rings and watches.
  remove_rings: [L(30, 92, 130, 92, 'v', 24), R(128, 74, 34, 36, 'v', 14), L(162, 80, 186, 80, 'v', 9), L(162, 92, 192, 92, 'v', 9), L(162, 104, 186, 104, 'v', 9), Ci(176, 92, 7, 'w', 1, 'warn', 4), P('M196 92 h22', 'a', 5), P('M210 84 l10 8 l-10 8', 'a', 5), R(84, 80, 18, 24, 'w', 5, 1, 'ink', 3)],
  // Cover with clean film / cloth.
  cover_burn: [L(40, 100, 160, 100, 'v', 24), Ci(170, 100, 14, 'v'), R(70, 82, 70, 36, 'a', 8, 0.25, 'a', 3), P('M76 90 l58 0 M76 100 l58 0 M76 110 l58 0', 'a', 2, null, 0.5), ...phone(184, 30, '190', 'no')],
  // Lie down, legs raised.
  legs_up: [ground(), ...lying(30, 'v', 122, true), R(140, 102, 34, 30, 'warn', 6, 0.7), P('M160 64 v-18 M152 54 l8 -8 l8 8', 'a', 4)],
  // Loosen collar and belt, fresh air.
  fresh_air: [ground(), ...lying(30, 'v'), P('M150 60 q20 -10 40 0 M146 76 q24 -10 48 0 M150 92 q20 -10 40 0', 'a', 4), L(52, 110, 60, 126, 'w', 3)],
  // Give sugar (diabetic, conscious).
  sugar: [R(58, 64, 40, 40, 'w', 8, 1, 'a', 4), P('M66 74 l8 0 M80 84 l8 0 M70 92 l6 0', 'a', 3), R(126, 44, 44, 70, 'warn', 10, 0.85), R(134, 30, 28, 18, 'warn', 6, 0.6), T(148, 86, 'jus', 'w', 14)],
  // Don't leave them alone.
  wait: [ground(), ...lying(20, 'v'), ...fig({ h: [176, 62], n: [176, 78], p: [180, 108], a1: [[160, 96], [148, 112]], a2: [[166, 98], [158, 116]], l1: [[160, 120], [158, 134]], l2: [[190, 124], [200, 134]] }, 'r'), ...clock(212, 34, 14, '')],
  // Immobilize the limb as it is.
  immobilize: [L(50, 96, 190, 96, 'v', 24), Ci(40, 96, 15, 'v'), R(90, 76, 18, 40, 'warn', 6, 0.9), R(140, 76, 18, 40, 'warn', 6, 0.9), P('M118 82 l8 14 l-8 14', 'no', 4)],
  // Arm sling.
  sling: [...standing(120, 'v', { a1: [[136, 82], [112, 84]], a2: [[104, 76], [100, 96]] }), P('M100 56 L140 92 L106 92 Z', 'a', 4, 'a', 0.35), ...check(186, 50, 14)],
  // Cold pack wrapped in cloth.
  cold_pack: [L(40, 100, 180, 100, 'v', 24), Ci(30, 100, 14, 'v'), R(92, 74, 50, 30, 'w', 10, 1, 'a', 3), ...ice(102, 78, 22), ...clock(200, 52, 18, '20 min')],
  // Shade, cool place.
  shade: [ground(), P('M60 136 V60', 'ink', 5, null, 0.6), P('M20 64 Q60 18 100 64 Z', 'ok', 3, 'ok', 0.85), ...fig({ h: [80, 96], n: [84, 108], p: [104, 126], a1: [[96, 118], [110, 126]], l1: [[124, 128], [140, 130]], l2: [[124, 132], [140, 133]] }, 'v'), Ci(196, 40, 18, 'warn'), P('M196 12 v8 M196 60 v8 M168 40 h8 M216 40 h8', 'warn', 4)],
  // Wet the body and fan.
  cool_body: [ground(), ...lying(30, 'v'), ...drops([[60, 88], [84, 80], [108, 86]], 'a'), P('M168 46 l30 -18 l12 22 z', 'r', 3, 'r', 0.8), L(188, 52, 172, 82, 'r', 5)],
  // Drink water in small sips.
  drink: [P('M96 40 h48 l-6 84 h-36 z', 'a', 4, 'a', 0.25), P('M100 70 h40', 'a', 3), ...drops([[120, 26]], 'a'), ...check(186, 46, 14)],
  // Keep calm and still.
  keep_still: [ground(), ...fig({ h: [100, 62], n: [102, 78], p: [106, 114], a1: [[118, 98], [134, 110]], a2: [[94, 98], [96, 116]], l1: [[136, 112], [158, 132]], l2: [[132, 118], [154, 134]] }, 'v'), Ci(158, 128, 9, 'no', 0.85), P('M50 54 h22 M50 66 h16', 'a', 4), ...check(196, 52, 14)],
  // Wash with water and soap.
  wash: [R(70, 20, 16, 34, 'ink', 4, 0.7), R(56, 18, 44, 10, 'ink', 4, 0.7), ...drops([[78, 62], [72, 76]], 'a'), L(40, 104, 140, 104, 'v', 22), Ci(150, 104, 13, 'v'), Ci(90, 102, 5, 'no'), R(176, 70, 34, 50, 'r', 10, 0.8), R(186, 58, 14, 14, 'r', 4, 0.6)],
  // Don't cut, don't suck, no tourniquet.
  no_cut: [P('M40 60 l60 40 l8 -10 l-56 -42 z', 'ink', 3, 'ink', 0.6), ...cross(84, 82, 30), R(140, 70, 64, 16, 'warn', 8, 0.8), ...cross(172, 78, 22)],
  // Seizure: clear the space, protect the head.
  seizure_space: [ground(), ...lying(40, 'v'), R(20, 112, 32, 16, 'a', 8, 0.8), R(176, 108, 24, 26, 'ink', 4, 0.5), P('M170 96 l-16 -10', 'a', 4), P('M166 84 l-12 2 l4 10', 'a', 4)],
  // Nothing in the mouth, don't restrain.
  no_mouth: [ground(), ...lying(40, 'v'), ...cross(64, 64, 22), L(150, 70, 190, 70, 'ink', 6, 0.4), ...cross(172, 64, 20)],
  // Time it: more than 5 minutes → call.
  timer: [...clock(96, 78, 44, ''), T(96, 150, '5 min', 'no', 16), ...phone(164, 34, '190', 'no')],
  // Severe allergy signs: swelling, breathing difficulty.
  allergy_signs: [...standing(110, 'v', { a1: [[124, 70], [118, 54]], a2: [[96, 70], [102, 54]] }), Ci(110, 40, 15, 'v', 0.4), Ci(132, 86, 5, 'no'), Ci(90, 96, 4, 'no'), Ci(128, 104, 4, 'no'), P('M152 36 q10 8 0 16 M162 30 q14 14 0 28', 'no', 4)],
  // Adrenaline auto-injector in the thigh.
  epipen: [L(60, 70, 60, 136, 'v', 26), L(90, 70, 90, 136, 'v', 26, 0.5), R(118, 40, 26, 74, 'warn', 10), R(122, 112, 18, 14, 'a', 4), P('M131 128 v10', 'a', 4), P('M100 86 l18 -8', 'a', 4), ...clock(196, 52, 16, '10 s')],
  // Sit up to breathe better.
  sit_up: [ground(), ...fig({ h: [110, 56], n: [112, 72], p: [116, 108], a1: [[126, 92], [138, 104]], a2: [[100, 92], [92, 106]], l1: [[146, 110], [150, 134]], l2: [[140, 114], [142, 135]] }, 'v'), R(86, 110, 76, 10, 'ink', 4, 0.3), P('M150 50 q10 8 0 16 M160 44 q14 14 0 28', 'a', 4)],
};

// Small cover icon per topic (used in the guide list).
export const COVER = {
  accident: 'hazard', rcp: 'cpr_push', pls: 'recovery', etouffement: 'choking', hemorragie: 'pressure', brulure: 'cool_water',
  malaise: 'legs_up', fracture: 'immobilize', chaleur: 'shade', scorpion: 'keep_still', serpent: 'no_cut', convulsions: 'seizure_space',
  allergie: 'epipen',
};
