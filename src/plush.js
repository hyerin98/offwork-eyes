// Paints soft toy material on a canvas: a shape becomes a rounded cushion
// (its blurred outline is the height map), lit from the upper left and covered
// in thousands of short fibers (matted felt, or curly wool). Each part is painted once
// and then shown as a still picture.
window.Plush = (() => {
  const BOX = { x: -46, y: -72, w: 260, h: 228 }; // in the body's 168x128 units
  let Q = 2; // pixels per unit, set to match the screen (winter.js)

  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function random(seed) { // same hairs every time
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function blur(src, w, h, r) {
    let a = src;
    for (let pass = 0; pass < 3; pass++) {
      for (const [n, m, step, line] of [[w, h, 1, w], [h, w, w, 1]]) {
        const out = new Float32Array(a.length);
        for (let j = 0; j < m; j++) {
          let sum = 0;
          const at = (i) => (i < 0 || i >= n ? 0 : a[j * line + i * step]);
          for (let i = -r; i <= r; i++) sum += at(i);
          for (let i = 0; i < n; i++) {
            out[j * line + i * step] = sum / (2 * r + 1);
            sum += at(i + r + 1) - at(i - r);
          }
        }
        a = out;
      }
    }
    return a;
  }

  function canvas(k) {
    const c = document.createElement('canvas');
    c.width = BOX.w * k;
    c.height = BOX.h * k;
    const g = c.getContext('2d', { willReadFrequently: k === 1 });
    g.scale(k, k);
    g.translate(-BOX.x, -BOX.y);
    return [c, g];
  }

  // shape(g): fills or strokes the silhouette with the current styles
  function paint(g, shape, { color, light = 0.4, dark = 0.42, shade = '#3a1236', puff = 7, len = 4, density = 1.5, width = 0.55, droop = 0.5, felt = false, shadow = 0, seed = 1 }) {
    const { w, h } = BOX;
    const [, m] = canvas(1);
    m.fillStyle = m.strokeStyle = '#000';
    shape(m);
    const px = m.getImageData(0, 0, w, h).data;
    const mask = new Float32Array(w * h);
    for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3] / 255;
    const high = blur(mask, w, h, puff);
    const base = rgb(color);
    const hi = mix(base, [255, 255, 255], light);
    const lo = mix(base, rgb(shade), dark);
    const rnd = random(seed);

    g.save();
    if (shadow) {
      g.shadowColor = `rgba(50,15,40,${shadow})`;
      g.shadowBlur = 6 * Q;
      g.shadowOffsetY = 2.5 * Q;
    }
    g.fillStyle = g.strokeStyle = `rgb(${mix(base, lo, 0.35).map(Math.round)})`;
    shape(g);
    g.restore();

    const inside = [];
    for (let i = 0; i < mask.length; i++) if (mask[i] > 0.5) inside.push(i);
    g.save();
    g.lineCap = 'round';
    const n = inside.length * density;
    for (let k = 0; k < n; k++) {
      const i = inside[Math.floor(rnd() * inside.length)];
      const cx = i % w;
      const cy = Math.floor(i / w);
      const dx = ((high[i - 2] || 0) - (high[i + 2] || 0)) * puff;
      const dy = ((high[i - 2 * w] || 0) - (high[i + 2 * w] || 0)) * puff;
      const z = Math.hypot(dx, dy, 1.1);
      const lit = (-0.42 * dx - 0.72 * dy + 0.55 * 1.1) / z; // about -0.8 .. 1
      const t = Math.max(0, Math.min(1, 0.42 + lit * 0.5 + (rnd() - 0.5) * (felt ? 0.42 : 0.3)));
      const c = t < 0.5 ? mix(lo, base, t * 2) : mix(base, hi, t * 2 - 1);
      // felt: fibers matted every way; wool: they lean outwards
      const a = felt ? rnd() * 7 : Math.atan2(dy + droop * 0.5, dx) + (rnd() - 0.5) * 2.6;
      const l = len * (0.5 + rnd() * 0.8) * (felt && high[i] < 0.68 ? 0.5 : 1); // felt has a clean cut edge
      const x = cx + rnd() + BOX.x;
      const y = cy + rnd() + BOX.y;
      const bend = (rnd() - 0.5) * l * (felt ? 1 : 1.5);
      g.strokeStyle = `rgba(${c.map(Math.round)},.8)`;
      g.lineWidth = width * (0.6 + rnd() * 0.8);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 - Math.sin(a) * bend, y + Math.sin(a) * l * 0.5 + Math.cos(a) * bend, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    g.restore();
  }

  function picture(draw) {
    const [c, g] = canvas(Q);
    draw(g);
    return c.toDataURL('image/png');
  }
  return { BOX, paint, picture, scale: () => Q, setScale(q) { Q = q; } };
})();
