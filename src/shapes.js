// Eye expressions shared by the widget and the settings panel.
//
// Each expression describes one eye (mirrored for the other with s = -1 / +1):
//   white   eye-white ellipse {rx, ry, rot}
//   pr      pupil radius multiplier
//   rest    pupil rest offset {x, y}
//   pupil   (r, color) => nodes drawn at the origin
//   lid     eyelid edge {from, to, ctrl?}; everything above it is masked away
//   lidLine draw an ink line along the lid edge
//   lowLid  lower eyelid edge; everything below it is masked away (line drawn too)
//   deco    (s, ink) => nodes drawn outside the eye (lashes, dark circles)
//   top     (ink) => nodes drawn once over both eyes, in box coordinates
//   prSide  (s) => pupil radius multiplier per eye, instead of pr
//   orbit   (s) => the pupil sits this far off center (the widget spins it)
//   track   how far the pupils follow the cursor (1 = all the way)
// Eyes are drawn in a 200x120 box with centers at (59, 60) and (141, 60).
// The container gets class "ex ex-<key>"; the widget's CSS animates the parts
// with fx-* classes (style.css), the settings panel shows them still.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const WHITE = '#F4F4F4';
  const EYE_X = [59, 141];
  const EYE_Y = 60;
  const R = 50;
  const BASE_PR = 18.5;

  function el(tag, attrs = {}, kids = []) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    for (const c of kids) e.append(c);
    return e;
  }

  const f = (n) => +n.toFixed(2);

  // ---------- pupil drawings ----------

  const dot = (r, c) => [el('circle', { r, fill: c })];

  const shiny = (r, c) => [
    el('circle', { r, fill: c }),
    el('circle', { cx: f(-r * 0.33), cy: f(-r * 0.35), r: f(r * 0.3), fill: '#fff' }),
    el('circle', { cx: f(r * 0.38), cy: f(r * 0.32), r: f(r * 0.13), fill: '#fff' }),
  ];

  function star4(r, c) {
    const k = r * 0.22;
    const d = `M0 ${f(-r)}Q${f(k)} ${f(-k)} ${f(r)} 0Q${f(k)} ${f(k)} 0 ${f(r)}Q${f(-k)} ${f(k)} ${f(-r)} 0Q${f(-k)} ${f(-k)} 0 ${f(-r)}Z`;
    return [el('path', { d, fill: c })];
  }

  // the eye whites show through: an empty ring, for the startled look
  const ring = (r, c) => [el('circle', { r: f(r * 0.8), fill: WHITE, stroke: c, 'stroke-width': f(r * 0.4) })];

  // big shiny pupil with a star glint
  const fired = (r, c) => [
    el('circle', { r, fill: c }),
    ...star4(r * 0.4, '#fff').map((p) => { p.setAttribute('transform', `translate(${f(-r * 0.32)} ${f(-r * 0.36)})`); return p; }),
    el('circle', { cx: f(r * 0.4), cy: f(r * 0.4), r: f(r * 0.14), fill: '#fff' }),
  ];

  // a gold coin with ₩ (fixed colors, whatever the pupil color)
  function coin(r) {
    const k = (n) => f(n * r);
    return [
      el('circle', { r, fill: '#FFC83D', stroke: '#A86F00', 'stroke-width': k(0.14) }),
      el('circle', { r: k(0.69), fill: 'none', stroke: '#E0A21C', 'stroke-width': k(0.1) }),
      el('path', {
        d: `M${k(-0.4)} ${k(-0.34)}L${k(-0.2)} ${k(0.36)}L0 ${k(-0.18)}L${k(0.2)} ${k(0.36)}L${k(0.4)} ${k(-0.34)}M${k(-0.48)} ${k(-0.02)}H${k(0.48)}M${k(-0.48)} ${k(0.16)}H${k(0.48)}`,
        fill: 'none', stroke: '#7A4E00', 'stroke-width': k(0.12), 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      }),
      ...star4(r * 0.3, '#fff').map((p) => { p.setAttribute('transform', `translate(${k(0.7)} ${k(-0.7)})`); return p; }),
    ];
  }

  // dir -1 winds the other way (the two eyes of "meeting" turn opposite ways)
  function spiral(r, c, dir = 1) {
    let d = '';
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = dir * t * Math.PI * 2 * 2.3;
      const rr = r * (0.12 + 0.88 * t);
      d += `${i ? 'L' : 'M'}${f(Math.cos(a) * rr)} ${f(Math.sin(a) * rr)}`;
    }
    return [el('path', { d, fill: 'none', stroke: c, 'stroke-width': f(r * 0.24), 'stroke-linecap': 'round' })];
  }

  // ---------- decorations ----------

  function lashes(_s, ink) {
    return [-62, -90, -118].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return el('line', {
        x1: f(Math.cos(a) * (R + 5)), y1: f(Math.sin(a) * (R + 5)),
        x2: f(Math.cos(a) * (R + 17)), y2: f(Math.sin(a) * (R + 17)),
        stroke: ink, 'stroke-width': 6, 'stroke-linecap': 'round',
      });
    });
  }

  function darkCircles() {
    return [el('path', {
      d: 'M-30 52Q0 66 30 52',
      fill: 'none', stroke: 'rgba(0,0,0,.28)', 'stroke-width': 6, 'stroke-linecap': 'round',
    })];
  }

  function sweat(s) {
    if (s < 0) return [];
    // two drops half a cycle apart, so one is nearly always running down
    return ['fx-drip', 'fx-drip fx-drip1'].map((cls) => el('path', { class: cls, d: 'M46 -46Q38 -34 44 -28Q52 -24 54 -32Q54 -38 46 -46Z', fill: '#7CC6FF', stroke: 'rgba(0,0,0,.25)', 'stroke-width': 1.5 }));
  }

  // thick eyebrows, inner ends low: fired up
  const brows = (s, ink) => [el('path', {
    d: `M${s * 34} -68L${-s * 26} -56`, fill: 'none', stroke: ink, 'stroke-width': 10, 'stroke-linecap': 'round',
  })];

  const twinkle = (x, y, r, i = 0) => el('g', { transform: `translate(${x} ${y})` },
    [el('g', { class: `fx-tw fx-tw${i}` }, star4(r, '#FFE07A'))]);

  function bang(ink) { // "!!" tilted off the top right of the head
    return [[186, 6, 1.05, 14], [204, 16, 0.75, 22]].map(([x, y, k, deg], i) =>
      el('g', { transform: `translate(${x} ${y}) rotate(${deg}) scale(${k})` }, [el('g', { class: `fx-pop fx-pop${i}` }, [
        el('path', { d: 'M-4 -22L4 -22L2.5 4L-2.5 4Z', fill: ink, stroke: ink, 'stroke-width': 3, 'stroke-linejoin': 'round' }),
        el('circle', { cy: 13, r: 4.5, fill: ink }),
      ])]));
  }

  function soul(ink) { // a little ghost leaving the head, off to the upper left
    return [el('g', { transform: 'translate(24 8)' }, [el('g', { class: 'fx-soul' }, [
      el('path', { d: 'M-11 12Q-11 -10 0 -10Q11 -10 11 12L7 8L3.5 12L0 8L-3.5 12L-7 8Z', fill: '#fff' }),
      el('circle', { cx: -4, r: 1.6, fill: ink }),
      el('circle', { cx: 4, r: 1.6, fill: ink }),
    ])])];
  }

  function marks(ink) { // ? ! ? going round over the head
    return [el('g', { class: 'fx-marks', transform: 'translate(100 -2)' }, ['?', '!', '?'].map((m, i) =>
      el('g', { class: `fx-mx fx-m${i}` }, [el('g', { class: 'fx-my' }, [
        Object.assign(el('text', { 'text-anchor': 'middle', y: 6, 'font-size': 18, 'font-weight': 700, 'font-family': 'sans-serif', fill: ink }), { textContent: m }),
      ])]),
    ))];
  }

  // ---------- expressions ----------

  const EXPRESSIONS = {
    circle: { label: '기본' },
    sleepy: {
      label: '졸림', pr: 0.85, rest: { x: 0, y: 14 }, up: 0, lidLine: true,
      lid: () => ({ from: [-60, -6], ctrl: [0, 26], to: [60, -6] }),
    },
    angry: {
      label: '화남', pr: 0.9, rest: { x: 0, y: 10 }, up: 0.15, lidLine: true,
      lid: (s) => ({ from: [s * 60, -40], to: [-s * 60, -2] }),
    },
    meh: {
      label: '시큰둥', pr: 0.9, rest: { x: 0, y: 10 }, up: 0.1, lidLine: true,
      lid: () => ({ from: [-60, -14], to: [60, -14] }),
    },
    side: {
      label: '곁눈질', pr: 0.72,
      white: (s) => ({ rx: 48, ry: 30, rot: -s * 12 }),
    },
    surprised: { // eyes popped out, hollow pupils shaking, a big "!"
      label: '놀람', pr: 0.68, ext: 1, fx: 'fx-quake',
      white: () => ({ rx: 50, ry: 54, rot: 0 }),
      pupil: ring,
      top: bang,
    },
    crush: { label: '설렘', pr: 1.05, pupil: shiny, deco: lashes },
    blank: { // odd-sized pupils drifting round unfocused, the soul leaving
      label: '멍', prSide: (s) => (s < 0 ? 0.49 : 0.22), orbit: (s) => (s < 0 ? 17 : 13), track: 0.3,
      top: soul,
    },
    sparkle: {
      label: '의욕', pr: 1.19, pupil: fired, rest: { x: 0, y: 4 }, deco: brows,
      top: () => [twinkle(-2, 26, 10), twinkle(202, 30, 8, 1), twinkle(8, 52, 5, 2)],
    },
    payday: {
      label: '월급날', pr: 1.13, pupil: coin, rest: { x: 0, y: -10 }, lidLine: true,
      lowLid: () => ({ from: [-60, 34], ctrl: [0, 2], to: [60, 34] }), // smiling eyes
      top: () => [twinkle(0, 10, 8), twinkle(198, 6, 6, 1)],
    },
    meeting: { // eyes of different sizes, spirals winding opposite ways
      label: '회의중', prSide: (s) => (s < 0 ? 1.03 : 1.35), ext: 1.05, fx: 'fx-spin',
      white: (s) => (s < 0 ? { rx: 45, ry: 45, rot: 0 } : { rx: 52, ry: 52, rot: 0 }),
      pupil: (r, c, s) => spiral(r, c, s < 0 ? 1 : -1),
      top: marks,
    },
    overtime: {
      label: '야근', pr: 0.7, rest: { x: 0, y: 8 }, up: 0.2, lidLine: true,
      lid: (s) => ({ from: [s * 60, -14], to: [-s * 60, -28] }),
      deco: (s, ink) => [...darkCircles(), ...sweat(s, ink)],
    },
  };

  // ---------- motion faces ----------
  // Layers the widget's motions switch on for a moment (style.css). Pupil faces
  // swap only the pupils, so the chosen expression's eye whites, lids and
  // decorations stay; closed faces hide the eyes but keep the decorations.
  // Sizes are fixed (times the pupil size setting) so they read the same on
  // every expression. When the expression already has that pupil, `alt` is used.

  const PUPIL_FACES = {
    tiny: { r: 7, draw: dot },
    wide: { r: 23, draw: shiny },
    star: { r: 22, draw: star4, same: star4, alt: { r: 28, draw: shiny } },
    dizzy: { r: 22, draw: spiral, same: spiral, alt: { r: 28, draw: spiral } },
  };

  const ink9 = (d, ink) => el('path', { d, fill: 'none', stroke: ink, 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const TEAR = '#7CC6FF';

  const CLOSED_FACES = {
    squeeze: (s, ink) => [ink9(s < 0 ? 'M-17 -20L17 0L-17 20' : 'M17 -20L-17 0L17 20', ink)], // > <
    smile: (_s, ink) => [ink9('M-22 10Q0 -22 22 10', ink)], // ^ ^
    cry: (_s, ink) => [ // ㅠㅠ
      ink9('M-24 -8Q0 6 24 -8', ink),
      el('path', { d: 'M-14 6Q-20 30 -14 44M14 6Q20 30 14 44', fill: 'none', stroke: TEAR, 'stroke-width': 8, 'stroke-linecap': 'round' }),
    ],
  };

  const LEGACY = { star: 'sparkle', heart: 'payday' };
  const LIST = Object.keys(EXPRESSIONS);

  function resolve(key) {
    key = LEGACY[key] || key;
    return EXPRESSIONS[key] ? key : 'circle';
  }

  // to: -120 masks above the edge (upper lid), 120 below it (lower lid)
  function lidPaths(lid, to = -120) {
    const [x1, y1] = lid.from;
    const [x2, y2] = lid.to;
    const edge = lid.ctrl ? `M${x1} ${y1}Q${lid.ctrl[0]} ${lid.ctrl[1]} ${x2} ${y2}` : `M${x1} ${y1}L${x2} ${y2}`;
    return { edge, fill: `${edge}L${x2} ${to}L${x1} ${to}Z` };
  }

  let uid = 0;

  /**
   * Draws a pair of eyes into `container` (a <g> in a 200x120 coordinate box).
   * Returns the pupil groups to move for tracking and how far each may move.
   */
  function render(container, key, { pupilColor = '#1E1E1C', pupilSize = 1, motionFaces = false } = {}) {
    const ex = EXPRESSIONS[resolve(key)];
    const id = `eyemask-${++uid}`;
    const mask = el('mask', { id, maskUnits: 'userSpaceOnUse', x: -40, y: -60, width: 280, height: 240 });
    const defs = el('defs', {}, [mask]);
    const masked = el('g', { class: 'masked', mask: `url(#${id})` });
    const whites = el('g');
    const pupils = el('g');
    const lines = el('g', { class: 'lid-line' });
    const deco = el('g', { class: 'deco' });
    const happy = el('g', { class: 'happy', display: 'none' }); // widget CSS reveals it at off time
    const looks = [];
    const maxOff = [];
    const ink = pupilColor;

    EYE_X.forEach((cx, i) => {
      const s = i === 0 ? -1 : 1;
      const at = `translate(${cx} ${EYE_Y})`;
      const w = ex.white ? ex.white(s) : { rx: R, ry: R, rot: 0 };
      const shape = (fill) => el('ellipse', { rx: w.rx, ry: w.ry, fill, transform: `${at} rotate(${w.rot})` });

      mask.append(shape('#fff'));
      whites.append(shape(WHITE));

      const pr = BASE_PR * (ex.prSide ? ex.prSide(s) : ex.pr || 1) * pupilSize;
      const ext = ex.ext || 1;
      const rest = ex.rest || { x: 0, y: 0 };
      const draw = ex.pupil || dot;
      const orbit = ex.orbit ? ex.orbit(s) : 0;
      let pupilNodes = draw(pr, pupilColor, s);
      if (motionFaces) {
        const fit = Math.min(w.rx, w.ry) - 6; // stay inside narrow eye whites
        pupilNodes = [el('g', { class: 'pf pf-base' }, pupilNodes)];
        for (const name in PUPIL_FACES) {
          const pf = PUPIL_FACES[name].same === draw ? PUPIL_FACES[name].alt : PUPIL_FACES[name];
          const r = Math.min(fit, pf.r * pupilSize);
          pupilNodes.push(el('g', { class: `pf pf-${name}` }, pf.draw(r, pupilColor)));
        }
      }
      if (orbit) {
        // the invisible circle centers the group's box on the eye, so the
        // widget can spin it about its center (transform-box: fill-box)
        pupilNodes = [el('g', { class: 'fx-orbit' }, [
          el('circle', { r: f(orbit + pr * ext + 1), fill: 'none' }),
          el('g', { transform: `translate(${orbit} 0)` }, pupilNodes),
        ])];
      }
      if (ex.fx) pupilNodes = [el('g', { class: ex.fx }, pupilNodes)];
      const inner = el('g', { transform: `translate(${rest.x} ${rest.y})` }, pupilNodes);
      const look = el('g', { class: 'look' }, [inner]);
      pupils.append(el('g', { class: s < 0 ? 'eye-l' : 'eye-r', transform: at }, [look]));
      looks.push(look);
      const track = ex.track ?? 1;
      const my = Math.max(2, w.ry - pr * ext - 3 - Math.abs(rest.y) - orbit) * track;
      maxOff.push({
        x: Math.max(2, w.rx - pr * ext - 3 - Math.abs(rest.x) - orbit) * track,
        y: my,
        up: my * (ex.up ?? 1), // eyelids: don't let pupils roll up behind the lid
      });

      for (const [lid, to] of [[ex.lid, -120], [ex.lowLid, 120]]) {
        if (!lid) continue;
        const { edge, fill } = lidPaths(lid(s), to);
        mask.append(el('path', { d: fill, fill: '#000', transform: at }));
        if (ex.lidLine) {
          // clip to this eye's own white so the line doesn't run into the other eye
          const clipId = `${id}-c${i}${to > 0 ? 'b' : ''}`;
          defs.append(el('clipPath', { id: clipId }, [el('ellipse', { rx: w.rx, ry: w.ry, transform: `rotate(${w.rot})` })]));
          lines.append(el('path', {
            d: edge, fill: 'none', stroke: ink, 'stroke-width': 9, 'stroke-linecap': 'round',
            transform: at, 'clip-path': `url(#${clipId})`,
          }));
        }
      }
      if (ex.deco) deco.append(el('g', { transform: at }, ex.deco(s, ink)));

      happy.append(el('path', {
        d: `M${cx - 22} 70Q${cx} 38 ${cx + 22} 70`,
        fill: 'none', stroke: ink, 'stroke-width': 9, 'stroke-linecap': 'round',
      }));
    });

    masked.append(whites, pupils, lines);
    if (ex.top) deco.append(...ex.top(ink));
    const closed = [];
    if (motionFaces) {
      for (const name in CLOSED_FACES) {
        closed.push(el('g', { class: `cf cf-${name}` }, EYE_X.map((cx, i) =>
          el('g', { transform: `translate(${cx} ${EYE_Y})` }, CLOSED_FACES[name](i === 0 ? -1 : 1, ink)))));
      }
    }
    container.replaceChildren(defs, masked, deco, happy, ...closed);
    container.setAttribute('class', `ex ex-${resolve(key)}`);
    return { looks, maxOff };
  }

  window.Eyes = { render, resolve, LIST, label: (k) => EXPRESSIONS[k].label, el };
})();
