// New Year event (window.Sheep): four looks for the year of the red sheep, one
// at a time, until the end of February 2027. Clicking what the character is
// wearing changes it to the next of LOOKS. main.js decides the dates (seasonAt)
// and saves the look as `sheepLook`; winter.js calls place() and move().
//
// Every look is painted once by plush.js and then shown as still pictures.
// Coordinates are the body's 168x128 box; y < 0 is above the head.
window.Sheep = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const { paint, picture, BOX } = Plush;

  // ---------- drawing helpers ----------

  const P = (d) => new Path2D(d);
  const el = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 7); return p; };
  const join = (...ps) => { const r = new Path2D(); ps.forEach((p) => r.addPath(p)); return r; };
  const fill = (p) => (g) => g.fill(p instanceof Path2D ? p : P(p));
  const placed = (x, y, rot, k, f) => (g) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); f(g); g.restore(); };
  const mirrored = (f) => (g) => { f(g); g.save(); g.translate(168, 0); g.scale(-1, 1); f(g); g.restore(); };
  const dot = (g, x, y, r, color) => { g.fillStyle = color; g.fill(el(x, y, r, r)); };

  const FELT = { felt: true, len: 1.6, width: 0.36, density: 5 };
  const RED = '#E0282A';
  const WINE = '#7a0d22';
  const WOOL = { color: RED, light: 0.26, dark: 0.55, shade: WINE, len: 1.5, width: 0.55, density: 6, droop: 0.3, puff: 3 };

  // ---------- the looks ----------
  // top: height above the body, hit: where a click means this look,
  // pics: [class, painter]. `face` looks go inside the eyes' <svg>, so they move
  // with the face.

  const COAL = { ...FELT, color: '#2B2327', light: 0.2, dark: 0.4, shade: '#0c080a', len: 1.1, puff: 3 };

  // 양털 모자: the sheep's red wool worn as a hood, with its dark hanging ears
  const hood = {
    top: 30,
    hit: 'M-24 88V56C-46 44 -36 6 0 0C24 -34 144 -34 168 0C204 6 214 44 192 56V88A18 16 0 0 1 154 80C150 40 126 20 84 20C42 20 18 40 14 80A18 16 0 0 1 -24 88Z',
    pics: [['w-wear w-hood', (g) => {
      const cap = P('M-6 76C-10 20 34 -20 84 -20C134 -20 178 20 174 76C170 86 156 84 154 74C150 38 126 17 84 17C42 17 18 38 14 74C12 84 -2 86 -6 76Z');
      const curls = Array.from({ length: 13 }, (_, i) => {
        const t = Math.PI * (1.06 - (i / 12) * 1.12);
        const r = i % 2 ? 14 : 16;
        return el(84 + 84 * Math.cos(t), 70 - 80 * Math.sin(t), r, r);
      });
      paint(g, fill(join(cap, ...curls)), { ...WOOL, len: 2.4, puff: 7, density: 5, shadow: 0.35, seed: 600 });
      paint(g, mirrored(fill('M12 6C-6 0 -26 12 -29 32C-31 47 -17 52 -10 40C-5 31 2 26 14 24Z')), { ...COAL, puff: 5, len: 1.8, shadow: 0.35, seed: 610 });
    }]],
  };

  // 양 코: a pink nose
  const nose = {
    top: 0,
    face: true,
    hit: 'M66 88a18 15 0 1 1 36 0a18 15 0 1 1 -36 0Z',
    pics: [['w-wear', (g) => {
      paint(g, fill('M71 83C76 78.500 92 78.500 97 83C99.500 88 90.500 97 84 97C77.500 97 68.500 88 71 83Z'), { ...FELT, color: '#F0626A', light: 0.45, dark: 0.4, puff: 4, len: 2.2, shadow: 0.4, seed: 411 });
    }]],
  };

  // 동그란 뿔: chunky curled red horns
  const curl = (inset, from) => {
    const p = new Path2D();
    for (let t = from; t <= 1; t += 0.02) {
      const a = -0.55 - t * 6.1;
      const r = 17 * (1 - t * 0.72) - inset;
      p.lineTo(12 + r * Math.cos(a), 4 + r * Math.sin(a) * 0.95);
    }
    return p;
  };
  const curled = (p, w) => mirrored(placed(4, 8, -0.1, 1.25, (g) => {
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = w;
    g.stroke(p);
    g.restore();
  }));
  const horns = {
    top: 20,
    hit: 'M-14 14a33 33 0 1 1 66 0a33 33 0 1 1 -66 0ZM116 14a33 33 0 1 1 66 0a33 33 0 1 1 -66 0Z',
    pics: [['w-wear', (g) => {
      paint(g, curled(curl(0, 0), 11), { ...FELT, color: '#D92B34', light: 0.28, dark: 0.5, shade: WINE, puff: 4, len: 1.8, shadow: 0.3, seed: 400 });
      g.strokeStyle = 'rgba(90,5,25,.55)';
      curled(curl(5, 0.16), 1.2)(g);
    }]],
  };

  // 양 한 마리: a red sheep standing on the head. As plain as the character
  // itself: one woolly lump, a dark face with hanging ears, and touching eyes in
  // the character's own proportions. No nose, mouth or cheeks.
  const FLEECE = join(
    el(88, -21, 29, 14),
    ...[[60, -26, 9], [70, -35, 10], [84, -38, 9.5], [98, -37, 10], [111, -31, 9.5], [119, -21, 9], [112, -11, 9.5], [98, -7, 8.5], [84, -6, 8.5], [70, -8, 9], [59, -15, 8.5]].map(([x, y, r]) => el(x, y, r, r)),
  );
  const lamb = {
    top: 48,
    hit: 'M46 6V-30L62 -48H112L130 -30V6Z',
    pics: [['w-sheep-pic', (g) => {
      g.save();
      g.lineCap = 'round';
      g.lineWidth = 5;
      g.strokeStyle = COAL.color;
      g.stroke(P('M69 -4L67 6M80 -4V5M97 -4V5M108 -4L111 7'));
      g.restore();
      paint(g, fill(FLEECE), { ...WOOL, len: 2, puff: 6, shadow: 0.35, seed: 460 });
      const ear = 'M66 -34C57 -36 49 -29 49 -21C49 -15 56 -13 59 -18C61 -22 63 -25 68 -26Z';
      const other = 'M82 -34C91 -36 99 -29 99 -21C99 -15 92 -13 89 -18C87 -22 85 -25 80 -26Z';
      const head = 'M74 -36C83 -36 88 -32 88 -25C88 -13 84 -5 74 -5C64 -5 60 -13 60 -25C60 -32 65 -36 74 -36Z';
      paint(g, (c) => [ear, other, head].forEach((d) => c.fill(P(d))), { ...COAL, shadow: 0.3, seed: 461 });
      for (const m of [-1, 1]) dot(g, 74 + m * 5.6, -24.5, 6.4, '#FFFFFF');
    }]],
    // drawn live, so that they follow the cursor together with the character's
    pupils: { at: [[68.4, -24.5], [79.6, -24.5]], r: 2.4, reach: 3.2, cls: 'w-sheep-pic' },
  };

  // keep the count in sync with LOOKS in main.js, the order with lines.js `sheep`
  const LOOKS = [hood, nose, horns, lamb];
  // 기본 (-1): nothing on. Only the settings panel offers it, because there would
  // be nothing to click to get out of it.
  const BARE = { top: 0, pics: [] };
  const lookAt = (index) => LOOKS[index] || BARE;
  const TALLEST = Math.max(...LOOKS.map((l) => l.top));

  // ---------- showing it ----------

  let pictures = {};

  function head(buddy) {
    let s = buddy.querySelector('.w-head');
    if (!s) {
      s = document.createElementNS(NS, 'svg');
      s.setAttribute('class', 'w-head');
      s.setAttribute('viewBox', '0 0 168 128');
      buddy.append(s);
    }
    return s;
  }

  function faceOf(buddy) {
    const eyes = buddy.querySelector('#eyes');
    let g = eyes.querySelector('.w-face');
    if (!g) {
      g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'w-face');
      // the eyes' 200x120 box is 146px wide, centered on the body
      g.setAttribute('transform', 'scale(1.36986) translate(-11 -20.2)');
      eyes.append(g);
    }
    return g;
  }

  const next = (index) => ((index || 0) + 1) % LOOKS.length;

  // the pictures of one look; only the current one and the next are kept
  const painted = (index) => (pictures[index] ||= lookAt(index).pics.map(([cls, draw]) => [cls, picture(draw)]));

  function image(href, cls) {
    const i = document.createElementNS(NS, 'image');
    for (const [k, v] of Object.entries({ href, class: cls, x: BOX.x, y: BOX.y, width: BOX.w, height: BOX.h })) i.setAttribute(k, v);
    return i;
  }

  // ---------- the sheep's pupils ----------

  const gazes = [[0, 0], [0, 0]]; // per eye, -1..1
  let pupils = [];

  function aim(i) {
    const p = pupils[i];
    if (p) p.dot.style.transform = `translate(${(gazes[i][0] * p.reach).toFixed(2)}px, ${(gazes[i][1] * p.reach).toFixed(2)}px)`;
  }

  // the renderer passes on where the character's own eye i looks
  function gaze(i, x, y) {
    gazes[i] = [x, y];
    aim(i);
  }

  function eyesOf({ at, r, reach, cls }) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', cls);
    pupils = at.map(([cx, cy]) => {
      const dot = document.createElementNS(NS, 'circle');
      for (const [k, v] of Object.entries({ cx, cy, r, fill: '#1E1E1C' })) dot.setAttribute(k, v);
      g.append(dot);
      return { dot, reach };
    });
    pupils.forEach((_, i) => aim(i));
    return g;
  }

  // index: null removes it
  function show(buddy, index) {
    head(buddy).replaceChildren();
    faceOf(buddy).replaceChildren();
    pupils = [];
    const look = lookAt(index);
    if (look === BARE) return;
    const hit = document.createElementNS(NS, 'path');
    hit.setAttribute('class', 'w-look');
    hit.setAttribute('d', look.hit);
    hit.setAttribute('fill', 'none');
    (look.face ? faceOf(buddy) : head(buddy)).append(...painted(index).map(([cls, href]) => image(href, cls)), ...(look.pupils ? [eyesOf(look.pupils)] : []), hit);
  }

  // Paints the next look ahead of time (it takes a moment), so that a click is
  // answered at once.
  let ahead = null;
  function settle(index) {
    clearTimeout(ahead);
    ahead = setTimeout(() => {
      const n = next(index);
      pictures = { [index]: painted(index), [n]: painted(n) };
    }, 1500);
  }

  // Changing: what it wears folds away, then the next look pops on
  // (style.css .sheep-out, .sheep-in).
  const OUT_MS = 200;
  const IN_MS = 480;
  let moving = null;

  function place(buddy, index) {
    clearTimeout(moving);
    moving = null;
    buddy.classList.remove('sheep-out', 'sheep-in');
    show(buddy, index);
    if (index === null) { clearTimeout(ahead); pictures = {}; } else settle(index);
  }

  function move(buddy, index) {
    clearTimeout(ahead);
    clearTimeout(moving);
    painted(index);
    buddy.classList.remove('sheep-in');
    buddy.classList.add('sheep-out');
    moving = setTimeout(() => {
      show(buddy, index);
      buddy.dispatchEvent(new Event('sheepchange'));
      buddy.classList.replace('sheep-out', 'sheep-in');
      moving = setTimeout(() => {
        moving = null;
        buddy.classList.remove('sheep-in');
        settle(index);
      }, IN_MS);
    }, OUT_MS);
  }

  return {
    place,
    move,
    next,
    count: LOOKS.length,
    OUT_MS,
    busy: () => moving !== null,
    // how far the bubble can come down so that it sits right above this look
    slack: (index) => TALLEST - lookAt(index).top,
    talks: (index) => LOOKS[index] === lamb, // the sheep itself speaks
    above: (index) => lookAt(index).top > 0, // worth looking up at
    has: (index) => Number.isInteger(index) && index >= -1 && index < LOOKS.length,
    gaze,
    repaint() { pictures = {}; },
  };
})();
