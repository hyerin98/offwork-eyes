// Winter look (window.Winter): a felt body until the end of February, plus the Christmas outfit in December. main.js decides the dates
// (seasonAt) and sends them as settings.season; outside winter nothing here
// runs and the character is the plain one from style.css and shapes.js.
//
// Every part is painted once by plush.js and then shown as a still picture.
// Hat and antlers sit on the body (168x128 box); beard and nose go inside the
// eyes' <svg> so they move with the face. Clicking the hat changes the outfit
// (renderer.js), saved as the `outfit` setting.
(() => {
  // the hat is always on; keep the count in sync with OUTFITS in main.js
  const OUTFITS = [[], ['nose'], ['antlers'], ['beard'], ['nose', 'antlers', 'beard']];
  const NS = 'http://www.w3.org/2000/svg';
  const { paint, picture, BOX } = Plush;
  const fill = (d) => (g) => g.fill(new Path2D(d));
  const ball = (x, y, r) => (g) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

  const WOOL = { color: '#FAF4EF', light: 1, dark: 0.32, shade: '#6b4a5c', len: 3.4, width: 0.6, density: 4, droop: 0.3, shadow: 0.35 };
  const FELT = { felt: true, len: 3, width: 0.36, density: 5 };
  const BODY = 'M0 69.1A80.6 69.1 0 0 1 80.6 0H87.4A80.6 69.1 0 0 1 168 69.1A70.6 58.9 0 0 1 97.4 128H70.6A70.6 58.9 0 0 1 0 69.1Z';
  const HAT = 'M34 12C28 -18 56 -36 86 -34C118 -33 142 -22 148 -4C146 5 136 5 129 1C131 5 133 9 134 14Z';
  const BRIM = 'M27 11C50 -13 118 -13 141 11A9 9 0 0 1 133 25C114 9 54 9 35 25A9 9 0 0 1 27 11Z';
  const BEARD = 'M5 80C14 95 34 104 54 102C70 100 78 95 84 95C90 95 98 100 114 102C134 104 154 95 163 80C172 92 166 109 150 119C130 131 106 134 84 134C62 134 38 131 18 119C2 109 -4 92 5 80Z';
  const TASH = 'M84 95C74 86 55 89 43 101C50 111 74 112 84 103C94 112 118 111 125 101C113 89 94 86 84 95Z';
  const ANTLER = new Path2D('M25 30C16 16 11 3 11 -14M14 7C5 5 -4 -1 -8 -10M13 -1C20 -4 24 -9 25 -16');
  const antler = (g) => {
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 12;
    g.stroke(ANTLER);
    g.restore();
  };
  const flipped = (g) => { g.save(); g.translate(168, 0); g.scale(-1, 1); antler(g); g.restore(); };

  const stitch = (g, d, color) => {
    g.save();
    g.lineCap = 'round';
    g.lineWidth = 1.5;
    g.setLineDash([4.5, 4.5]);
    g.translate(0, 0.7);
    g.strokeStyle = 'rgba(80,5,25,.45)';
    g.stroke(new Path2D(d));
    g.translate(0, -0.7);
    g.strokeStyle = color;
    g.stroke(new Path2D(d));
    g.restore();
  };

  const make = {
    antlers: (g) => [antler, flipped].forEach((s, i) =>
      paint(g, s, { ...FELT, color: '#A9744C', light: 0.32, dark: 0.45, puff: 3, seed: 3 + i })),
    hat: (g) => {
      paint(g, fill(HAT), { ...FELT, color: '#D62F3C', light: 0.2, dark: 0.5, puff: 8, seed: 5 });
      stitch(g, 'M41 -2C46 -20 64 -28 87 -27C111 -26 128 -18 134 -8', '#F6B9B4');
      paint(g, fill(BRIM), { ...WOOL, puff: 7, seed: 6 });
      paint(g, ball(144, -3, 11.5), { ...WOOL, puff: 5, seed: 7 });
    },
    beard: (g) => {
      paint(g, fill(BEARD), { ...WOOL, puff: 9, len: 4.2, droop: 0.8, seed: 8 });
      paint(g, (m) => { m.save(); m.translate(0, 4); fill(TASH)(m); m.restore(); }, { ...WOOL, puff: 4, seed: 9 });
    },
    nose: (g) => paint(g, ball(84, 90, 10.5), { ...FELT, color: '#E5323F', light: 0.4, dark: 0.45, puff: 4, len: 2.6, shadow: 0.4, seed: 10 }),
  };

  // ---------- painted pictures ----------

  let scale = 2;
  let felt = false;
  let pictures = {};
  const part = (name) => (pictures[name] ||= picture(make[name]));

  let bodyPic = { hex: '', url: '' }; // only the current color is kept
  function paintBody(hex) {
    bodyPic = {
      hex,
      url: picture((g) => paint(g, fill(BODY), { ...FELT, color: hex, light: 0.24, dark: 0.36, puff: 13, density: 4, seed: 2 })),
    };
  }

  function image(href, box, cls = '') {
    const i = document.createElementNS(NS, 'image');
    for (const [k, v] of Object.entries({ href, class: cls, x: box.x, y: box.y, width: box.w, height: box.h })) i.setAttribute(k, v);
    return i;
  }

  // ---------- body and outfit ----------

  function layer(buddy, cls) {
    let s = buddy.querySelector(`.${cls}`);
    if (!s) {
      s = document.createElementNS(NS, 'svg');
      s.setAttribute('class', cls);
      s.setAttribute('viewBox', '0 0 168 128');
      if (cls === 'w-body') buddy.prepend(s);
      else buddy.append(s);
    }
    return s;
  }

  let bodyTimer = null;

  function showBody(buddy, hex) {
    clearTimeout(bodyTimer);
    const box = layer(buddy, 'w-body');
    const ready = felt && hex && bodyPic.hex === hex;
    buddy.classList.toggle('felt', !!ready);
    box.replaceChildren(...(ready ? [image(bodyPic.url, BOX)] : []));
    if (!felt || !hex || ready) return;
    // painting takes a moment, so while the color is being dragged in the
    // picker the body shows it plain and turns to felt once it settles
    const go = () => { paintBody(hex); showBody(buddy, hex); };
    if (bodyPic.hex) bodyTimer = setTimeout(go, 150);
    else go();
  }

  function showOutfit(buddy, eyes, index) {
    const on = index !== null;
    const parts = on ? OUTFITS[index] : [];
    const head = layer(buddy, 'w-head');
    head.replaceChildren(...(on ? [...(parts.includes('antlers') ? ['antlers'] : []), 'hat'] : []).map((p) => image(part(p), BOX, `w-${p}-pic`)));
    if (on) {
      const hit = document.createElementNS(NS, 'path'); // the clickable hat
      hit.setAttribute('class', 'w-hat');
      hit.setAttribute('d', `${HAT}${BRIM}M132 -3a12 12 0 1 1 24 0a12 12 0 1 1 -24 0Z`);
      hit.setAttribute('fill', 'none');
      head.append(hit);
    }
    let face = eyes.querySelector('.w-face');
    if (!face) {
      face = document.createElementNS(NS, 'g');
      face.setAttribute('class', 'w-face');
      // the eyes' 200x120 box is 146px wide, centered on the body
      face.setAttribute('transform', 'scale(1.36986) translate(-11 -20.2)');
      eyes.append(face);
    }
    face.replaceChildren(...['beard', 'nose'].filter((p) => parts.includes(p)).map((p) => image(part(p), BOX)));
  }

  let shown = '';

  // season: { felt, outfit } from main.js
  function apply(buddy, eyes, { season = {}, outfit, bodyColor, scale: size }) {
    const q = Math.min(3, Math.max(1.5, Math.round(size * devicePixelRatio * 2) / 2));
    if (q !== scale) {
      scale = q;
      pictures = {};
      bodyPic = { hex: '', url: '' };
    }
    Plush.setScale(scale);
    felt = !!season.felt;
    const key = JSON.stringify([season, outfit, bodyColor, scale]);
    if (key !== shown) {
      shown = key;
      showBody(buddy, bodyColor);
      showOutfit(buddy, eyes, season.outfit ? OUTFITS[outfit] ? outfit : 0 : null);
    }
  }

  window.Winter = { apply, next: (outfit) => ((outfit || 0) + 1) % OUTFITS.length };
})();
