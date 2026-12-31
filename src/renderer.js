const $ = (id) => document.getElementById(id);
const root = $('root');
const bubble = $('bubble');
const text = $('text');
const buddy = $('buddy');
const eyes = $('eyes');
const eyeGroup = $('lids');

const VIEW_W = 200;          // svg viewBox width
const EYE_X = [59, 141];
const EYE_Y = 60;
const REACH = 120;           // svg units: distance where pupils hit the edge

let settings = null;
let geo = null;
let cursor = null;
let dragging = false;
let happy = false;
let lastMsg = '';
let lastLook = '';
let rig = { looks: [], maxOff: [] }; // pupil groups + per-eye travel limits
let minuteTimer = null;

// ---------- layout ----------

function measure() {
  const r = eyes.getBoundingClientRect();
  const k = r.width / VIEW_W;
  geo = { k, centers: EYE_X.map((x) => ({ x: r.left + x * k, y: r.top + EYE_Y * k })) };
  if (cursor && !glancing) look(cursor[0], cursor[1], true);
}

function rectOf(el, pad = 8) { // covers the bubble's pixel outline and drop shadow
  const r = el.getBoundingClientRect();
  return { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
}

function relayout() {
  requestAnimationFrame(() => {
    measure();
    const worn = buddy.querySelector('.w-look'); // sticks out above the body
    api.setHitRects([bubble, buddy, worn].filter(Boolean).map((el) => rectOf(el)));
  });
}

bubble.addEventListener('transitionend', (e) => {
  if (e.propertyName === 'top') relayout();
});
buddy.addEventListener('sheepchange', relayout);

// ---------- eyes ----------

const prev = [[0, 0], [0, 0]];

function lookOne(i, x, y, force) {
  const el = rig.looks[i];
  if (!el) return;
  const c = geo.centers[i];
  const lim = rig.maxOff[i];
  const dx = x - c.x;
  const dy = y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  const t = Math.min(1, d / (REACH * geo.k));
  const e = 1 - (1 - t) * (1 - t); // ease-out
  const tx = (dx / d) * e * lim.x;
  const ty = (dy / d) * e * (dy < 0 ? lim.up : lim.y);
  const p = prev[i];
  if (!force && Math.abs(tx - p[0]) < 0.4 && Math.abs(ty - p[1]) < 0.4) return; // skip sub-pixel repaints
  p[0] = tx;
  p[1] = ty;
  el.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
  Sheep.gaze(i, (dx / d) * e, (dy / d) * e); // the New Year sheep looks the same way
}

function look(x, y, force = false) {
  if (!geo) return;
  lookOne(0, x, y, force);
  lookOne(1, x, y, force);
}

api.onCursor((x, y) => {
  cursor = [x, y];
  if (!glancing) look(x, y);
});

// look up at the sheep for a moment, then back at the cursor
let glancing = null;
function glanceUp(ms) {
  if (!geo) return;
  clearTimeout(glancing);
  const [a, b] = geo.centers;
  look((a.x + b.x) / 2, a.y - REACH * geo.k * 2);
  glancing = setTimeout(() => {
    glancing = null;
    if (cursor) look(cursor[0], cursor[1]);
  }, ms);
}

function renderPupils(s) {
  const key = `${s.pupilShape}|${s.pupilColor}|${s.pupilSize}`;
  if (key === lastLook) return;
  lastLook = key;
  rig = Eyes.render(eyeGroup, s.pupilShape, { pupilColor: s.pupilColor, pupilSize: s.pupilSize, motionFaces: true });
  prev[0] = [0, 0];
  prev[1] = [0, 0];
  if (cursor) look(cursor[0], cursor[1], true);
}

function scheduleBlink() {
  setTimeout(() => {
    if (!happy && !dragging) {
      eyes.classList.add('blink');
      setTimeout(() => eyes.classList.remove('blink'), 130);
      if (Math.random() < 0.2) {
        setTimeout(() => eyes.classList.add('blink'), 260);
        setTimeout(() => eyes.classList.remove('blink'), 390);
      }
    }
    scheduleBlink();
  }, 2500 + Math.random() * 5500);
}

// ---------- motions ----------
// One-shot CSS animations on the body, played now and then. Nothing runs
// between them, so an idle widget still costs nothing.

const IDLE = ['bounce', 'whine', 'stretch', 'spin', 'jelly', 'dance', 'walk', 'wink', 'roll', 'bow'];
const GAP = [30000, 60000]; // ms between idle motions, picked at random
let playing = '';
let motionTimer = null;
let asleep = false; // screen locked or suspended
let lastIdle = '';

const moving = () => settings && settings.motion !== false;

let motionEnd = null;

function stopMotion() {
  clearTimeout(motionEnd);
  if (playing) root.classList.remove(`m-${playing}`, 'faces');
  playing = '';
}

function play(name) {
  if (!moving()) return;
  stopMotion();
  void root.offsetWidth; // restart the animation if the same one is playing
  playing = name;
  // motion faces (eye layers from shapes.js) only over the chosen expression,
  // not over the ^ ^ eyes at off time
  root.classList.add(`m-${name}`);
  root.classList.toggle('faces', !happy);
  if (SFX[name] && sfxOn()) SFX[name]();
  // animationend can be missed while the window isn't painted (e.g. covered),
  // and a stuck `playing` would stop idle motions for good
  motionEnd = setTimeout(stopMotion, 2600);
}

buddy.addEventListener('animationend', (e) => {
  if (e.target === buddy) {
    stopMotion();
    if (settings.season?.sheep) relayout();
  }
});

function hop() { play('hop'); }

// never the same one twice in a row; no wink at off time (the eyes are already ^ ^)
function randomIdle() {
  const pool = IDLE.filter((m) => m !== lastIdle && !(happy && m === 'wink'));
  lastIdle = pool[Math.floor(Math.random() * pool.length)];
  play(lastIdle);
}

// Clicking the character plays a random motion right away (cutting off the one
// playing). Five clicks within two seconds make it dizzy.
// Until the user has opened the settings from the bubble once, a click also
// says where the settings went, at most once every HINT_GAP.
const DIZZY_CLICKS = 5;
const DIZZY_WINDOW = 2000;
const HINT_GAP = 10 * 60 * 1000;
let clicks = [];
let learned = false; // opened the settings by clicking the bubble at least once
let lastHint = 0;

function pokeBuddy() {
  if (!moving()) return;
  const now = Date.now();
  clicks = clicks.filter((t) => now - t < DIZZY_WINDOW);
  clicks.push(now);
  if (clicks.length >= DIZZY_CLICKS) {
    clicks = [];
    play('dizzy');
    flashNotice('그만 눌러… 어지러워', 2200);
    return;
  }
  randomIdle();
  scheduleMotion(); // no idle motion right after the user's own
  if (!learned && now - lastHint > HINT_GAP) {
    lastHint = now;
    flashNotice('설정은 말풍선을 눌러요', 2200);
  }
}

// Clicking the New Year look (sheep.js: hood, nose, horns or a baby sheep)
// changes it to the next one, with a line of its own. The look is saved. Until
// it has been clicked once, a hint with a wiggling hood shows soon after launch
// and then every SHEEP_HINT_GAP.
const SHEEP_HINT_FIRST = 6000;
const SHEEP_HINT_GAP = 30 * 60 * 1000;
const SHEEP_HINT_MS = 2600; // each of the two lines
const SHEEP_TALK_MS = 2600;
const sheepSaid = Array(Sheep.count).fill(0);
let sheepLanding, sheepSpeech;

function pokeSheep() {
  if (!settings.season?.sheep || Sheep.busy()) return;
  const to = Sheep.next(settings.sheepLook);
  api.update({ sheepLook: to, sheepLearned: true });
  clearTimeout(sheepSpeech);
  if (moving() && sfxOn()) SFX.sheepOut();
  scheduleMotion();
  sheepSpeech = setTimeout(() => {
    if (settings.sheepLook !== to || !settings.season?.sheep) return;
    const lines = (window.Lines && window.Lines.sheep && window.Lines.sheep[to]) || [];
    if (!lines.length || dragging || asleep) return;
    const line = lines[sheepSaid[to]++ % lines.length];
    flashNotice(line, SHEEP_TALK_MS);
    if (sfxOn()) SFX.sheepTalk(line, Sheep.talks(to));
  }, moving() ? Sheep.OUT_MS + 350 : 100);
}

function hintSheep() {
  if (!settings.season || !settings.season.sheep || settings.sheepLearned) return;
  if (notice || guiding || asleep || dragging) {
    setTimeout(hintSheep, 5000);
    return;
  }
  const hello = '2027년 붉은 양의 해!';
  flashNotice(hello, SHEEP_HINT_MS * 2);
  setTimeout(() => {
    if (notice !== hello || settings.sheepLearned || !settings.season?.sheep) return;
    flashNotice('모자를 눌러 보세요', SHEEP_HINT_MS);
    root.classList.add('sheep-hint');
    setTimeout(() => root.classList.remove('sheep-hint'), SHEEP_HINT_MS);
  }, SHEEP_HINT_MS);
  setTimeout(hintSheep, SHEEP_HINT_GAP);
}

function scheduleMotion() {
  clearTimeout(motionTimer);
  if (!moving() || asleep) return;
  motionTimer = setTimeout(() => {
    if (!dragging && !playing) randomIdle();
    scheduleMotion();
  }, GAP[0] + Math.random() * (GAP[1] - GAP[0]));
}

// The main process tells us when a press was a click, not a drag: the
// character plays, its New Year look changes, the bubble opens the settings
// panel.
let pressed = null;
let onSheep = false;
api.onPoke(() => {
  if (guiding) endGuide();
  if (pressed === bubble) {
    learned = true; // the main process saves it as bubbleLearned
    api.togglePanel();
  } else if (onSheep) {
    pokeSheep();
  } else {
    pokeBuddy();
  }
});

const chimeOn = () => settings && settings.hourlyChime && !asleep && !clockPhase();

// ---------- sound ("slime pop") ----------
// Bubbly pops and wobbly slides for the motions, the hourly chime and the
// off-work fanfare, synthesized with WebAudio; only the talking babble uses
// sound files (see "talking sound"). They share one AudioContext that is closed
// a few seconds after the last sound ends, so no audio thread stays alive in
// between.

const SFX_GAIN = 0.28; // same as the sketch's max volume, which sounded right
let sfxCtx = null;
let sfxUntil = 0;
let sfxClose = null;

const sfxOn = () => settings && settings.sfx !== false && !asleep && curPhase !== 'night';

function sfxAudio(seconds) {
  if (!sfxCtx) {
    try { sfxCtx = new AudioContext(); } catch { return null; }
    sfxUntil = 0;
  }
  sfxUntil = Math.max(sfxUntil, sfxCtx.currentTime + seconds);
  clearTimeout(sfxClose);
  sfxClose = setTimeout(() => {
    sfxCtx.close();
    sfxCtx = null;
  }, (sfxUntil - sfxCtx.currentTime) * 1000 + 1500);
  return sfxCtx;
}

// one voice: pitch glides f0 -> f1, optional vibrato (vib Hz deep at `rate` Hz)
function tone(t, f0, f1, d, { v = 1, vib = 0, rate = 20, glide = 1, att = 0.008 } = {}) {
  const ctx = sfxAudio(t + d + 0.1);
  if (!ctx) return;
  const s = ctx.currentTime + 0.03 + t;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, s);
  osc.frequency.exponentialRampToValueAtTime(f1, s + d * glide);
  if (vib) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = rate;
    depth.gain.setValueAtTime(vib, s);
    depth.gain.exponentialRampToValueAtTime(0.5, s + d);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(s);
    lfo.stop(s + d + 0.02);
  }
  env.gain.setValueAtTime(0.0001, s);
  env.gain.exponentialRampToValueAtTime(SFX_GAIN * v, s + att);
  env.gain.exponentialRampToValueAtTime(0.0001, s + d);
  osc.connect(env).connect(ctx.destination);
  osc.start(s);
  osc.stop(s + d + 0.02);
}

// building blocks
const pop = (t, f0, f1, v = 1) => tone(t, f0, f1, 0.06, { glide: 0.5, att: 0.003, v });
const slide = (t, f0, f1, d, wob = 0.12) => tone(t, f0, f1, d, { vib: f0 * wob, rate: 21, v: 0.8 });
const press = (t) => pop(t, 180, 620);
const land = (t) => { tone(t, 140, 520, 0.07, { glide: 0.4, att: 0.003 }); tone(t + 0.06, 500, 180, 0.1, { v: 0.6 }); };
const note = (t, f, d) => tone(t, f * 0.5, f, Math.max(d, 0.1), { glide: 0.25, att: 0.003, v: 0.8 });

// hourly: three notes going down ("ding-dong-dang")
const chime = () => { note(0, 784, 0.12); note(0.16, 659, 0.12); note(0.32, 523, 0.3); };
// off time: do-mi-sol, then a long wobbly high do
const fanfare = () => {
  note(0, 523, 0.11);
  note(0.12, 659, 0.11);
  note(0.24, 784, 0.11);
  tone(0.38, 523, 1047, 0.6, { glide: 0.12, att: 0.003, vib: 42, rate: 9, v: 0.8 });
};

// timings line up with the keyframes in style.css
const SFX = {
  squish: () => { press(0); slide(0.13, 200, 760, 0.13); },
  bounce: () => { press(0.2); slide(0.3, 320, 980, 0.24); land(0.82); },
  whine: () => [0.1, 0.24, 0.36, 0.5, 0.62].forEach((t, i) => note(t, i % 2 ? 470 : 560, 0.11)),
  stretch: () => { slide(0.2, 260, 640, 0.62); slide(1.12, 520, 190, 0.16, 0.1); },
  spin: () => { press(0.2); slide(0.28, 380, 1300, 0.55); land(0.98); },
  jelly: () => [0, 0.12, 0.24, 0.36, 0.48].forEach((t, i) => pop(t, 200 - i * 10, 700 - i * 60, 0.8 - i * 0.1)),
  dance: () => [[0.15, 523], [0.35, 659], [0.55, 784], [0.75, 659], [0.95, 784], [1.15, 880], [1.6, 1047]]
    .forEach(([t, f], i) => note(t, f, i === 6 ? 0.3 : 0.12)),
  walk: () => [0.16, 0.35, 0.52, 0.7, 1.12, 1.3, 1.48, 1.66].forEach((t, i) => {
    const f = i % 2 ? 260 : 300;
    pop(t, f * 0.6, f * 2, 0.8);
  }),
  wink: () => { pop(0.38, 700, 2200, 0.6); pop(0.46, 900, 2800, 0.5); },
  dizzy: () => { slide(0, 900, 420, 0.7, 0.3); slide(0.8, 640, 300, 0.7, 0.3); },
  roll: () => { slide(0.1, 480, 820, 0.45); slide(0.55, 820, 480, 0.45, 0.1); slide(1.3, 420, 200, 0.35, 0.1); },
  bow: () => { slide(0.3, 520, 340, 0.14, 0.1); slide(1.0, 360, 640, 0.1); },
  talk: (line) => babble(line),
  sheepOut: () => { press(0); slide(0.06, 760, 260, 0.18, 0.1); },
  sheepTalk: (line, sheep) => babble(line, sheep ? 1.35 : 1),
};

// ---------- talking sound ----------
// A line is "spoken" as a string of short bubble syllables (assets/sounds,
// about 0.1s each): one per letter, a short pause at each space, the clips
// picked at random with a little pitch wobble, and the last one going up on a
// question and down otherwise. The clips are decoded once at startup.

const TALK_CLIPS = ['up', 'down', 'bounce', 'flat'];
const TALK_STEP = 0.075; // s between syllables (clips overlap a little)
const TALK_PAUSE = 0.09; // extra at a space
const TALK_MAX = 14; // syllables at most
const TALK_GAIN = 0.9; // the clips peak around 0.26
const talkBuf = {};

function loadClip(name) {
  const xhr = new XMLHttpRequest(); // fetch() can't read file:// pages
  xhr.open('GET', `assets/sounds/talk-${name}.wav`);
  xhr.responseType = 'arraybuffer';
  xhr.onload = () => {
    if (!xhr.response) return;
    new OfflineAudioContext(1, 1, 44100).decodeAudioData(xhr.response)
      .then((b) => { talkBuf[name] = b; })
      .catch(() => {});
  };
  xhr.send();
}
TALK_CLIPS.forEach(loadClip);

function babble(line, pitch = 1) {
  const ask = /[?？]\s*$/.test(line);
  const voice = pitch * (0.95 + Math.random() * 0.15); // this line's pitch
  const beats = []; // start times, in s
  let t = FADE / 1000; // as the line fades in
  for (const ch of line) {
    if (beats.length >= TALK_MAX) break;
    if (/\s/.test(ch)) { t += TALK_PAUSE; continue; }
    if (/[.,!?…~()？！'"]/.test(ch)) continue;
    beats.push(t);
    t += TALK_STEP;
  }
  if (!beats.length) return;
  const ctx = sfxAudio(t + 0.3);
  if (!ctx) return;
  let prev = '';
  beats.forEach((at, i) => {
    const last = i === beats.length - 1;
    let name;
    if (last) name = ask ? 'up' : 'down';
    else {
      const pool = TALK_CLIPS.filter((c) => c !== prev);
      name = pool[Math.floor(Math.random() * pool.length)];
    }
    prev = name;
    const buf = talkBuf[name];
    if (!buf) return; // still loading right after startup
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = voice * (0.92 + Math.random() * 0.16);
    gain.gain.value = TALK_GAIN * (last ? 1 : 0.85 + Math.random() * 0.15);
    src.connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime + 0.03 + at);
  });
}

// ---------- countdown ----------

// the widget's clock: real time, or OWE_FAKE_TIME's in development (main.js)
const today = () => new Date(Date.now() + ((settings && settings.timeShift) || 0));

function offDate() {
  const [h, m] = settings.offTime.split(':').map(Number);
  const d = today();
  d.setHours(h, m, 0, 0);
  return d;
}

// ---------- day phases ----------
// work: countdown, done: "퇴근 시간이에요!" for PARTY minutes. After that the
// bubble shows the clock until the next workday starts (night, then morning
// from 07:00), and on rest days (weekends, or "오늘은 쉬는 날" in the menu)
// from 07:00. In the clock phases the character says lines.js phases every
// CLOCK_GAP instead of the expression's lines, the hourly chime stays off and
// at night no sound plays at all.

const MORNING = 7 * 60;  // minutes after midnight
const WORKDAY = 9 * 60;  // the workday starts this long before the off time
const PARTY = 30;        // minutes of "퇴근 시간이에요!"
const CLOCK_GAP = 5 * 60000;
const CLOCK_PHASES = ['night', 'morning', 'rest'];
let curPhase = null;

const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

// same rule as isRestDay in main.js
function restDay(d) {
  const o = settings.restDay;
  if (o && o.date === dayKey(d)) return o.rest;
  return d.getDay() === 0 || d.getDay() === 6;
}

function phaseAt(d) {
  const now = d.getHours() * 60 + d.getMinutes();
  const [h, m] = settings.offTime.split(':').map(Number);
  const off = h * 60 + m;
  if (now >= MORNING && restDay(d)) return 'rest';
  if (now >= off) return now - off < PARTY ? 'done' : 'night';
  if (now >= off - WORKDAY) return 'work';
  return now >= MORNING ? 'morning' : 'night';
}

const clockPhase = () => CLOCK_PHASES.includes(curPhase);

function clockText(d) {
  const h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad2(d.getMinutes())}`;
}

function fmt(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m}분`;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

// ---------- off-work battery ----------
// 10 cells, one per hour counted back from the off time: empty 10h before,
// full at the off time. During the last hour the 10th cell blinks.

const CELLS = 10;
const HOUR = 3600000;
const batteryStyle = () => settings && settings.bubbleStyle === 'battery';
const cellsEl = document.querySelector('#battery .cells');
let lastBattery = '';

function cellColor(filled) {
  // saturated so filled cells stand out against the white box and empty cells
  if (filled >= 8) return '#3DB24B'; // green
  if (filled >= 4) return '#F5A524'; // amber
  return '#E5484D';                  // red
}

function renderBattery(diff) {
  const filled = diff > 0 ? Math.max(0, Math.min(CELLS, CELLS - Math.ceil(diff / HOUR))) : CELLS;
  const charging = diff > 0 && diff <= HOUR;
  bubble.classList.toggle('charging', charging);
  bubble.classList.toggle('charged', diff <= 0);
  const key = `${filled}|${charging}`;
  if (key === lastBattery) return;
  lastBattery = key;
  bubble.style.setProperty('--cell', cellColor(filled));
  const cells = [];
  for (let i = 0; i < CELLS; i++) {
    const c = document.createElement('i');
    if (i < filled) c.className = 'on';
    else if (charging && i === filled) c.className = 'chg';
    cells.push(c);
  }
  cellsEl.replaceChildren(...cells);
}

function flash() {
  bubble.classList.remove('flash');
  void bubble.offsetWidth;
  bubble.classList.add('flash');
}
document.getElementById('battery').addEventListener('animationend', (e) => {
  if (e.animationName === 'flash') bubble.classList.remove('flash');
});

function updateCountdown(tick = false) {
  if (!settings) return;
  clearTimeout(minuteTimer);
  const nowDate = today();
  const diff = offDate() - nowDate;
  const ph = phaseAt(nowDate);
  const first = curPhase === null;
  const changed = !first && ph !== curPhase;
  curPhase = ph;
  const clock = clockPhase();
  let msg;
  let near = false;
  let party = false;

  if (clock) {
    msg = clockText(nowDate);
  } else if (diff > 0) {
    const mins = Math.ceil(diff / 60000);
    msg = `퇴근 ${fmt(mins)} 전`;
    near = mins <= 10;
  } else {
    const passed = Math.floor(-diff / 60000);
    if (passed < PARTY) {
      msg = batteryStyle() ? '충전 완료! 퇴근!' : '퇴근 시간이에요!';
      party = true;
    } else {
      msg = `퇴근 ${fmt(passed)} 지남`;
    }
  }

  countdownMsg = msg;
  if (!notice) text.textContent = msg;
  bubble.classList.toggle('clock', clock);
  if (!clock) renderBattery(diff);
  bubble.classList.toggle('near', near);
  bubble.classList.toggle('party', party);

  let offNow = false;
  if (party !== happy) {
    happy = party;
    eyes.classList.toggle('is-happy', happy);
    if (happy) {
      offNow = tick;
      hop();
      if (batteryStyle()) flash();
    }
  } else if (near && msg !== lastMsg && lastMsg) {
    hop();
  }

  // on the hour (only when the minute timer fires, not on start or settings changes)
  if (offNow) {
    if (chimeOn()) fanfare();
  } else if (tick && !clock && nowDate.getMinutes() === 0) {
    if (chimeOn()) chime();
    if (!asleep) hop();
  }
  if (msg !== lastMsg) relayout();
  lastMsg = msg;

  // Wake exactly when the displayed minute changes, not every second.
  const toNext = ((diff % 60000) + 60000) % 60000 || 60000;
  minuteTimer = setTimeout(() => updateCountdown(true), toNext + 30);

  // A clock phase opens with its first line (lines.js phases), at once when it
  // begins ("슬슬 출근하셔야죠!" at 07:00) or a few seconds after the app starts
  // in it, then one every CLOCK_GAP. Back to work: the expression's own pace.
  if (changed || (first && clock)) {
    setTimeout(() => {
      const L = window.Lines && window.Lines.phases && window.Lines.phases[curPhase];
      if (!clockPhase() || !L || !say(true, L[0])) scheduleFace();
    }, first ? 3000 : 0);
  }
}

// ---------- notices in the bubble ----------
// Short messages (the update guide, the dizzy reaction) fade in place of the
// countdown, then the countdown fades back. The battery hides meanwhile so
// the text fits the window.

const FADE = 280;
let countdownMsg = '';
let notice = '';
let fadeTimer = null;
let noticeTimer = null;

function showText(msg) {
  clearTimeout(fadeTimer);
  text.classList.add('hide');
  fadeTimer = setTimeout(() => {
    text.textContent = msg;
    bubble.classList.toggle('notice', !!notice);
    text.classList.remove('hide');
    relayout();
  }, FADE);
}

function setNotice(msg) {
  clearTimeout(noticeTimer);
  notice = msg;
  showText(msg || countdownMsg);
}

function flashNotice(msg, ms) {
  setNotice(msg);
  noticeTimer = setTimeout(() => setNotice(''), ms);
}

// ---------- talking ----------
// Every FACE_GAP the character says a line for the current expression
// (lines.js faces; the plain expression also gets today's weekday lines) in
// place of the countdown, with a babble (SFX.talk) as the line fades in.

const FACE_GAP = [30000, 60000]; // ms between lines, picked at random
const TALK_MS = 10000;
let faceTimer = null;
const bags = {};

const talkOn = () => settings && !asleep;

function faceLines() {
  const L = window.Lines || {};
  if (clockPhase()) return { key: 'phase:' + curPhase, all: [...((L.phases && L.phases[curPhase]) || [])] };
  const shape = (settings && settings.pupilShape) || 'circle';
  const all = [...((L.faces && L.faces[shape]) || [])];
  if (shape !== 'circle') return { key: shape, all };
  const day = today().getDay();
  all.push(...((L.weekdays && L.weekdays[day]) || []));
  return { key: 'circle:' + day, all };
}

// every line of a list once before any of them repeats
function pickLine() {
  const { key, all } = faceLines();
  if (!all.length) return '';
  let bag = bags[key];
  if (!bag || !bag.length) {
    bag = bags[key] = [...all];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}

// now: replaces a notice already showing (picking an expression should answer at once)
// pick: a given line instead of a random one
function say(now, pick) {
  if (!talkOn() || guiding || (notice && !now) || dragging) return false;
  const line = pick || pickLine();
  if (!line) return false;
  flashNotice(line, TALK_MS);
  if (sfxOn()) SFX.talk(line);
  playFx();
  scheduleFace(); // the next one FACE_GAP after this one
  return true;
}

// the expression's one-shot effects (style.css #root.fx), with each line
const FX_MS = 3200;
let fxTimer = null;

function playFx() {
  clearTimeout(fxTimer);
  root.classList.remove('fx');
  void root.offsetWidth; // restart if still playing
  root.classList.add('fx');
  fxTimer = setTimeout(() => root.classList.remove('fx'), FX_MS);
}

function scheduleFace() {
  clearTimeout(faceTimer);
  if (!talkOn()) return;
  const gap = settings.talkTest ? 8000
    : clockPhase() ? CLOCK_GAP
    : FACE_GAP[0] + Math.random() * (FACE_GAP[1] - FACE_GAP[0]);
  faceTimer = setTimeout(() => { if (!say()) scheduleFace(); }, gap);
}

// ---------- update guide ----------
// Shown once after the update that moved "open settings" from the character to
// the bubble (and once for new users after the first settings panel closes).

let guiding = false;
let guideTimers = [];

function glowBubble() {
  bubble.classList.remove('glow');
  void bubble.offsetWidth;
  bubble.classList.add('glow');
}
bubble.addEventListener('animationend', (e) => {
  if (e.animationName === 'glow') bubble.classList.remove('glow');
});

function startGuide(isNew) {
  if (guiding || !settings) return;
  guiding = true;
  const steps = [[0, () => { setNotice(isNew ? '반가워요!' : '새로워졌어요!'); hop(); }]];
  let t = 2600;
  if (moving()) {
    steps.push([t, () => { setNotice('저를 콕콕 눌러 보세요'); hop(); }], [t + 1100, hop]);
    t += 2600;
  }
  steps.push([t, () => { setNotice('설정은 말풍선을 눌러요'); glowBubble(); }], [t + 3600, endGuide]);
  guideTimers = steps.map(([ms, fn]) => setTimeout(fn, ms));
}

function endGuide() {
  if (!guiding) return;
  guiding = false;
  guideTimers.forEach(clearTimeout);
  lastHint = Date.now(); // the guide just said it
  setNotice('');
  api.guideDone();
}

api.onGuide(startGuide);

// ---------- drag / click / menu ----------
// The main process decides whether a press was a drag or a click.

function onDown(e) {
  if (e.button !== 0) return;
  dragging = true;
  pressed = e.currentTarget;
  onSheep = !!e.target.closest('.w-look');
  api.dragStart();
}

bubble.addEventListener('mousedown', onDown);
buddy.addEventListener('mousedown', onDown);

window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false;
  api.dragEnd();
});

window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  api.openMenu();
});

// ---------- settings ----------

function applySettings(s) {
  const old = settings;
  const offChanged = !old || old.offTime !== s.offTime || old.bubbleStyle !== s.bubbleStyle
    || JSON.stringify(old.restDay) !== JSON.stringify(s.restDay);
  settings = s;
  if (s.bubbleLearned) learned = true;
  root.classList.toggle('style-battery', s.bubbleStyle === 'battery');
  root.classList.toggle('font-system', s.bubbleFont === 'system');
  if (!old || old.motion !== s.motion) {
    scheduleMotion();
    if (old && s.motion) randomIdle(); // preview when turned on
  }
  if (!old) scheduleFace();
  if (old && old.pupilShape !== s.pupilShape) setTimeout(() => say(true), 0);
  if (old && !old.hourlyChime && s.hourlyChime) chime(); // preview
  if (old && old.sfx === false && s.sfx !== false && s.motion !== false) SFX.squish(); // preview
  root.style.setProperty('--s', s.scale);
  buddy.classList.toggle('no-body', !s.bodyColor);
  if (s.bodyColor) buddy.style.setProperty('--body', s.bodyColor);
  const sheepHere = !!(s.season && s.season.sheep);
  root.classList.toggle('sheep', sheepHere);
  if (sheepHere) {
    root.style.setProperty('--headroom', `${s.headroom}px`);
    root.style.setProperty('--slack', `${Sheep.slack(Sheep.has(s.sheepLook) ? s.sheepLook : 0)}px`);
  }
  Winter.apply(buddy, s);
  renderPupils(s);
  const u = s.update || {};
  bubble.classList.toggle('has-update', u.status === 'available' || u.status === 'ready');
  if (offChanged) lastMsg = '';
  updateCountdown();
  relayout();
  if (old && old.sheepLook !== s.sheepLook) {
    // Both panel selection and clicking the look take this path.
    clearTimeout(sheepLanding);
    root.classList.remove('sheep-hint');
    if (sheepHere && moving()) {
      sheepLanding = setTimeout(() => {
        if (!settings.season?.sheep || !moving() || asleep) return;
        play('squish');
        if (Sheep.above(s.sheepLook)) glanceUp(1600);
      }, Sheep.OUT_MS + 60);
    }
  }
}

api.onSettings(applySettings);
api.onSayFace(() => say(true)); // the current expression was picked again
api.onRefresh(() => {
  asleep = false;
  root.classList.remove('asleep');
  lastMsg = '';
  updateCountdown();
  scheduleMotion();
  scheduleFace();
});
api.onSleep(() => {
  asleep = true;
  root.classList.add('asleep'); // pause the looping eye effects
  clearTimeout(motionTimer);
  clearTimeout(faceTimer);
});
window.addEventListener('resize', relayout);

api.getSettings().then((s) => {
  applySettings(s);
  scheduleBlink();
  setTimeout(hintSheep, SHEEP_HINT_FIRST);
});
