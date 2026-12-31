// Winter look (window.Winter): a felt body until the end of February, and in the
// winter of 2026-27 the New Year looks (sheep.js). main.js decides the dates
// (seasonAt) and sends them as settings.season; outside winter nothing here
// runs and the character is the plain one from style.css and shapes.js.
//
// The body is painted once per color by plush.js and then shown as a still
// picture.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const { paint, picture, BOX } = Plush;
  const fill = (d) => (g) => g.fill(new Path2D(d));

  const FELT = { felt: true, len: 3, width: 0.36, density: 5 };
  const BODY = 'M0 69.1A80.6 69.1 0 0 1 80.6 0H87.4A80.6 69.1 0 0 1 168 69.1A70.6 58.9 0 0 1 97.4 128H70.6A70.6 58.9 0 0 1 0 69.1Z';

  // ---------- painted pictures ----------

  let scale = 2;
  let felt = false;

  let bodyPic = { hex: '', url: '' }; // only the current color is kept
  function paintBody(hex) {
    bodyPic = {
      hex,
      url: picture((g) => paint(g, fill(BODY), { ...FELT, color: hex, light: 0.24, dark: 0.36, puff: 13, density: 4, seed: 2 })),
    };
  }

  // ---------- body ----------

  function layer(buddy) {
    let s = buddy.querySelector('.w-body');
    if (!s) {
      s = document.createElementNS(NS, 'svg');
      s.setAttribute('class', 'w-body');
      s.setAttribute('viewBox', '0 0 168 128');
      buddy.prepend(s);
    }
    return s;
  }

  function image(href) {
    const i = document.createElementNS(NS, 'image');
    for (const [k, v] of Object.entries({ href, x: BOX.x, y: BOX.y, width: BOX.w, height: BOX.h })) i.setAttribute(k, v);
    return i;
  }

  let bodyTimer = null;

  function showBody(buddy, hex) {
    clearTimeout(bodyTimer);
    const box = layer(buddy);
    const ready = felt && hex && bodyPic.hex === hex;
    buddy.classList.toggle('felt', !!ready);
    box.replaceChildren(...(ready ? [image(bodyPic.url)] : []));
    if (!felt || !hex || ready) return;
    // painting takes a moment, so while the color is being dragged in the
    // picker the body shows it plain and turns to felt once it settles
    const go = () => { paintBody(hex); showBody(buddy, hex); };
    if (bodyPic.hex) bodyTimer = setTimeout(go, 150);
    else go();
  }

  // ---------- season ----------

  let shown = '';
  let look = null; // the New Year look on now, null = none

  // season: { felt, sheep } from main.js
  function apply(buddy, { season = {}, sheepLook, bodyColor, scale: size, motion }) {
    const q = Math.min(3, Math.max(1.5, Math.round(size * devicePixelRatio * 2) / 2));
    const rescaled = q !== scale;
    if (rescaled) {
      scale = q;
      bodyPic = { hex: '', url: '' };
      Sheep.repaint();
    }
    Plush.setScale(scale);
    felt = !!season.felt;
    const key = JSON.stringify([felt, bodyColor, scale]);
    if (key !== shown) {
      shown = key;
      showBody(buddy, bodyColor);
    }
    const to = season.sheep ? (Sheep.has(sheepLook) ? sheepLook : 0) : null;
    if (to === look && !rescaled) return;
    if (look !== null && to !== null && to !== look && motion !== false) Sheep.move(buddy, to);
    else Sheep.place(buddy, to);
    look = to;
  }

  window.Winter = { apply };
})();
