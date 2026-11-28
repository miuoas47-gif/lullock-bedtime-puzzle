// Lullock — the bedtime puzzle that dims you to sleep.
// Entrypoint for make.fun bounty u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95
// (program/v1, node22). Run with no arguments; writes the playable web app
// (index.html) and a short note on how to open it into MAKEFUN_OUTPUT_DIR
// (default: ./output). No network, no dependencies, no randomness in the
// output: two runs produce byte-identical files.
//
// The app itself: one slow rotating puzzle. Three concentric rings drift
// gently; drag a ring (or use the keys) to turn its little moon to the top.
// Each ring that settles locks with a soft chime, the scene dims a little
// more and the sound quiets a little more. When all three moons rest at the
// top, the puzzle fades and a short breathing cue closes the session.
// There is no score, no timer, no fail state and no fast action.

const fs = require("node:fs");
const path = require("node:path");

const APP_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lullock — a bedtime puzzle that dims you to sleep</title>
<style>
  :root {
    --ink: #e8e4f5;
    --ink-dim: #a9a3c4;
    --night-1: #1b2040;
    --night-2: #0d1026;
    --gold: #f2d492;
    --ring-glow: rgba(242, 212, 146, 0.55);
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    font-family: Georgia, "Times New Roman", serif;
    color: var(--ink);
    background: linear-gradient(180deg, var(--night-1) 0%, var(--night-2) 100%);
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    overflow-x: hidden;
    transition: background 2.5s ease;
  }
  body.deep { background: linear-gradient(180deg, #0a0d24 0%, #05060f 100%); }
  header { text-align: center; padding: 28px 16px 4px; }
  h1 {
    margin: 0;
    font-size: clamp(34px, 6vw, 52px);
    font-weight: 400;
    letter-spacing: 0.14em;
    color: var(--gold);
  }
  .sub {
    margin: 8px 0 0;
    font-style: italic;
    color: var(--ink-dim);
    font-size: clamp(14px, 2.4vw, 18px);
  }
  #stage {
    position: relative;
    width: min(92vw, 560px);
    aspect-ratio: 1 / 1;
    margin: 14px auto 6px;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    cursor: grab;
    touch-action: none;
    -webkit-tap-highlight-color: transparent;
  }
  canvas.dragging { cursor: grabbing; }
  canvas:focus-visible { outline: 2px solid var(--gold); outline-offset: 6px; }
  #veil {
    position: absolute; inset: 0;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(circle at 50% 42%, rgba(5, 6, 18, 0) 30%, rgba(5, 6, 18, 0.55) 100%);
    opacity: 0.15;
  }
  #begin-veil {
    position: absolute; inset: 0;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(5, 6, 18, 0.45);
    transition: opacity 1.2s ease;
  }
  #begin-veil.hidden { opacity: 0; pointer-events: none; }
  #breath {
    position: absolute; inset: 0;
    border-radius: 50%;
    display: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    background: radial-gradient(circle at 50% 50%, rgba(13, 16, 38, 0.25) 0%, rgba(5, 6, 15, 0.72) 78%);
  }
  #breath.on { display: flex; }
  #breath-circle {
    width: 150px; height: 150px;
    border-radius: 50%;
    border: 1px solid rgba(242, 212, 146, 0.65);
    background: radial-gradient(circle, rgba(242, 212, 146, 0.22) 0%, rgba(242, 212, 146, 0.05) 70%);
    box-shadow: 0 0 60px rgba(242, 212, 146, 0.18);
  }
  #breath-text {
    margin-top: 26px;
    font-size: 22px;
    font-style: italic;
    color: var(--ink);
    min-height: 30px;
  }
  #breath-count {
    margin-top: 6px;
    font-size: 13px;
    letter-spacing: 0.2em;
    color: var(--ink-dim);
    text-transform: uppercase;
  }
  #goodnight { display: none; margin-top: 18px; }
  #goodnight.on { display: block; }
  #goodnight .big { font-size: 30px; color: var(--gold); letter-spacing: 0.08em; }
  #goodnight p { color: var(--ink-dim); font-style: italic; margin: 8px 0 14px; }
  button {
    font-family: Georgia, "Times New Roman", serif;
    background: transparent;
    color: var(--gold);
    border: 1px solid rgba(242, 212, 146, 0.6);
    border-radius: 999px;
    padding: 10px 26px;
    font-size: 16px;
    letter-spacing: 0.08em;
    cursor: pointer;
  }
  button:hover { background: rgba(242, 212, 146, 0.12); }
  button.quiet {
    color: var(--ink-dim);
    border-color: rgba(169, 163, 196, 0.45);
    padding: 7px 16px;
    font-size: 13px;
  }
  .controls {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    padding: 4px 16px 0;
  }
  .hint {
    text-align: center;
    color: var(--ink-dim);
    font-style: italic;
    font-size: 14px;
    margin: 10px 0 0;
    padding: 0 20px;
    max-width: 560px;
    line-height: 1.6;
  }
  .hint b { color: var(--ink); font-weight: 400; }
  footer {
    margin-top: auto;
    padding: 22px 16px 26px;
    text-align: center;
    color: #6f6a8c;
    font-size: 13px;
    font-style: italic;
    letter-spacing: 0.04em;
  }
  #progress-line {
    margin-top: 10px;
    font-size: 13px;
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: var(--ink-dim);
  }
  #progress-line .moon { color: var(--gold); }
</style>
</head>
<body>
<header>
  <h1>Lullock</h1>
  <p class="sub">a bedtime puzzle that dims you to sleep</p>
</header>

<div id="stage">
  <canvas id="board" width="620" height="620" tabindex="0" role="application"
    aria-label="Lullock puzzle: three slowly turning rings. Drag a ring, or focus the board and use the left and right arrow keys, to turn the selected ring. Turn each ring so its little moon rests at the top."></canvas>
  <div id="veil"></div>
  <div id="breath">
    <div id="breath-circle"></div>
    <div id="breath-text"></div>
    <div id="breath-count"></div>
    <div id="goodnight">
      <div class="big">Sleep well.</div>
      <p>The moons are all home. The night is yours.</p>
      <button id="again" type="button">Begin again, softly</button>
    </div>
  </div>
  <div id="begin-veil">
    <button id="begin" type="button">Begin&nbsp;&mdash; turn the moons home</button>
  </div>
</div>

<div id="progress-line" aria-live="polite"></div>

<div class="controls">
  <button id="nudge-in" class="quiet" type="button">Turn inner ring</button>
  <button id="nudge-mid" class="quiet" type="button">Turn middle ring</button>
  <button id="nudge-out" class="quiet" type="button">Turn outer ring</button>
  <button id="sound" class="quiet" type="button" aria-pressed="true">Sound: on</button>
</div>

<p class="hint">Drag a ring to turn it, or focus the board and use &larr; &rarr; (keys 1, 2, 3 choose a ring).
Rest each little moon at the top and it will settle with a soft chime. As the moons
come home, the room dims and the sound quiets &mdash; and when the last one rests,
the night will breathe with you.</p>

<footer>No score. No timer. Nothing to win &mdash; just wind down.</footer>

<script>
(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var canvas = document.getElementById("board");
  var ctx = canvas.getContext("2d");
  var veil = document.getElementById("veil");
  var beginVeil = document.getElementById("begin-veil");
  var beginBtn = document.getElementById("begin");
  var breath = document.getElementById("breath");
  var breathCircle = document.getElementById("breath-circle");
  var breathText = document.getElementById("breath-text");
  var breathCount = document.getElementById("breath-count");
  var goodnight = document.getElementById("goodnight");
  var againBtn = document.getElementById("again");
  var progressLine = document.getElementById("progress-line");
  var soundBtn = document.getElementById("sound");

  var SIZE = 620;
  var CX = SIZE / 2;
  var CY = SIZE / 2;
  var RINGS = [
    { r: 96,  width: 58, speed: 0.42,  offset: -2.24, locked: false, settling: 0, settleFrom: 0, glow: 0 },
    { r: 168, width: 62, speed: -0.31, offset: 1.29,  locked: false, settling: 0, settleFrom: 0, glow: 0 },
    { r: 240, width: 64, speed: 0.23,  offset: -0.91, locked: false, settling: 0, settleFrom: 0, glow: 0 }
  ];
  var STAR_DOTS = [];
  var i, a, rr;
  for (i = 0; i < 90; i++) {
    a = (i * 2.39996) % TAU;
    rr = 40 + ((i * 137.5) % 250);
    STAR_DOTS.push({ a: a, r: rr, s: 0.6 + ((i * 53) % 10) / 14, tw: (i % 7) * 0.9 });
  }

  var started = false;
  var selected = 1;
  var dragging = -1;
  var lastAngle = 0;
  var progress = 0;        // locked rings / 3
  var shownProgress = 0;   // smoothed, drives dimming + quieting
  var finished = false;
  var soundOn = true;
  var audio = null;

  function normAngle(x) {
    while (x > Math.PI) x -= TAU;
    while (x < -Math.PI) x += TAU;
    return x;
  }
  function lerp(x, y, t) { return x + (y - x) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  // ---- sound: a soft pad, a chime, and a breathing tone. No audio files. ----
  function ensureAudio() {
    if (audio) return audio;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    var ac = new AC();
    var master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);
    var filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 640;
    filter.connect(master);
    var freqs = [110, 164.81, 220, 277.18];
    var oscs = [];
    var o, g;
    for (i = 0; i < freqs.length; i++) {
      o = ac.createOscillator();
      o.type = i < 2 ? "sine" : "triangle";
      o.frequency.value = freqs[i];
      o.detune.value = (i % 2 === 0 ? -4 : 4);
      g = ac.createGain();
      g.gain.value = i < 2 ? 0.16 : 0.05;
      o.connect(g);
      g.connect(filter);
      o.start();
      oscs.push(o);
    }
    var lfo = ac.createOscillator();
    lfo.frequency.value = 0.07;
    var lfoGain = ac.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(master.gain);
    lfo.start();
    audio = { ac: ac, master: master, oscs: oscs, pad: 0.5 };
    return audio;
  }
  function setPad(level) {
    if (!audio) return;
    var target = soundOn ? level : 0;
    audio.master.gain.setTargetAtTime(target, audio.ac.currentTime, 1.4);
  }
  function chime(step) {
    if (!audio || !soundOn) return;
    var t = audio.ac.currentTime;
    var base = [523.25, 659.25, 783.99][step % 3];
    [1, 1.5].forEach(function (mult, idx) {
      var o = audio.ac.createOscillator();
      o.type = "sine";
      o.frequency.value = base * mult;
      var g = audio.ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(idx === 0 ? 0.16 : 0.05, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      o.connect(g);
      g.connect(audio.master);
      o.start(t);
      o.stop(t + 3.4);
    });
  }
  function breathTone(up, seconds) {
    if (!audio || !soundOn) return;
    var t = audio.ac.currentTime;
    var o = audio.ac.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(up ? 196 : 246.94, t);
    o.frequency.linearRampToValueAtTime(up ? 246.94 : 196, t + seconds);
    var g = audio.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + seconds * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    o.connect(g);
    g.connect(audio.master);
    o.start(t);
    o.stop(t + seconds + 0.1);
  }

  // ---- puzzle ----
  function lockedCount() {
    var n = 0;
    for (var k = 0; k < 3; k++) if (RINGS[k].locked) n++;
    return n;
  }
  function tryLock(k) {
    var ring = RINGS[k];
    if (ring.locked || ring.settling > 0) return;
    if (Math.abs(normAngle(ring.offset)) < 0.105) {
      ring.settling = 0.0001; // animates offset to 0, then locks
      ring.settleFrom = ring.offset;
    }
  }
  function updateProgress() {
    progress = lockedCount() / 3;
    renderProgressLine();
  }
  function renderProgressLine() {
    var moons = "";
    for (var k = 0; k < 3; k++) {
      moons += RINGS[k].locked
        ? '<span class="moon">&#9790;</span>'
        : '<span>&#9789;</span>';
      if (k < 2) moons += " &nbsp;&middot;&nbsp; ";
    }
    progressLine.innerHTML = finished
      ? "all three moons are home"
      : moons + " &nbsp;&nbsp; " + lockedCount() + " of 3 moons home";
  }
  function pointAngle(evt) {
    var rect = canvas.getBoundingClientRect();
    var x = (evt.clientX - rect.left) * (SIZE / rect.width) - CX;
    var y = (evt.clientY - rect.top) * (SIZE / rect.height) - CY;
    return { angle: Math.atan2(y, x), dist: Math.sqrt(x * x + y * y) };
  }
  function ringAt(dist) {
    var best = -1, bestD = 1e9;
    for (var k = 0; k < 3; k++) {
      var d = Math.abs(dist - RINGS[k].r);
      if (d < RINGS[k].width / 2 + 14 && d < bestD) { best = k; bestD = d; }
    }
    return best;
  }

  canvas.addEventListener("pointerdown", function (evt) {
    if (!started || finished) return;
    var p = pointAngle(evt);
    var k = ringAt(p.dist);
    if (k < 0) return;
    selected = k;
    dragging = k;
    lastAngle = p.angle;
    canvas.classList.add("dragging");
    canvas.setPointerCapture(evt.pointerId);
    evt.preventDefault();
  });
  canvas.addEventListener("pointermove", function (evt) {
    if (dragging < 0) return;
    var p = pointAngle(evt);
    var d = normAngle(p.angle - lastAngle);
    lastAngle = p.angle;
    var ring = RINGS[dragging];
    if (!ring.locked) ring.offset = normAngle(ring.offset + d);
  });
  function endDrag() {
    if (dragging < 0) return;
    tryLock(dragging);
    dragging = -1;
    canvas.classList.remove("dragging");
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("keydown", function (evt) {
    if (!started || finished) return;
    if (evt.key === "1" || evt.key === "2" || evt.key === "3") {
      selected = Number(evt.key) - 1;
      renderProgressLine();
      evt.preventDefault();
      return;
    }
    if (evt.key !== "ArrowLeft" && evt.key !== "ArrowRight") return;
    var ring = RINGS[selected];
    if (ring.locked) return;
    ring.offset = normAngle(ring.offset + (evt.key === "ArrowRight" ? 0.06 : -0.06));
    tryLock(selected);
    evt.preventDefault();
  });

  function nudge(k, dir) {
    if (!started || finished) return;
    selected = k;
    var ring = RINGS[k];
    if (ring.locked) return;
    ring.offset = normAngle(ring.offset + dir * 0.35);
    tryLock(k);
  }
  document.getElementById("nudge-in").addEventListener("click", function () { nudge(0, 1); });
  document.getElementById("nudge-mid").addEventListener("click", function () { nudge(1, -1); });
  document.getElementById("nudge-out").addEventListener("click", function () { nudge(2, 1); });
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? "Sound: on" : "Sound: off";
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    if (audio) setPad(audio.pad);
  });

  beginBtn.addEventListener("click", function () {
    started = true;
    beginVeil.classList.add("hidden");
    ensureAudio();
    if (audio) {
      if (audio.ac.state === "suspended") audio.ac.resume();
      setPad(audio.pad);
    }
    canvas.focus();
  });
  againBtn.addEventListener("click", function () {
    breath.classList.remove("on");
    goodnight.classList.remove("on");
    breathText.textContent = "";
    breathCount.textContent = "";
    finished = false;
    RINGS[0].offset = -2.24 + (Math.random() * 0.5 - 0.25);
    RINGS[1].offset = 1.29 + (Math.random() * 0.5 - 0.25);
    RINGS[2].offset = -0.91 + (Math.random() * 0.5 - 0.25);
    for (var k = 0; k < 3; k++) { RINGS[k].locked = false; RINGS[k].settling = 0; RINGS[k].settleFrom = 0; RINGS[k].glow = 0; }
    document.body.classList.remove("deep");
    updateProgress();
  });

  // ---- breathing cue: four slow breaths, in for 4s, out for 6s ----
  function startBreathing() {
    finished = true;
    renderProgressLine();
    document.body.classList.add("deep");
    setTimeout(function () {
      breath.classList.add("on");
      runBreath(1);
    }, 1400);
  }
  function runBreath(n) {
    if (n > 4) {
      breathText.textContent = "";
      breathCount.textContent = "";
      goodnight.classList.add("on");
      return;
    }
    breathCount.textContent = "breath " + n + " of 4";
    breathTone(true, 4);
    animateBreath(0, 4, "Breathe in \\u2026", function () {
      breathTone(false, 6);
      animateBreath(1, 6, "Breathe out \\u2026", function () { runBreath(n + 1); });
    });
  }
  function animateBreath(from, seconds, label, done) {
    var t0 = performance.now();
    breathText.textContent = label;
    (function frame(now) {
      var t = Math.min(1, (now - t0) / (seconds * 1000));
      var e = easeOut(t);
      var s = from === 0 ? lerp(0.62, 1.25, e) : lerp(1.25, 0.62, e);
      breathCircle.style.transform = "scale(" + s.toFixed(3) + ")";
      breathCircle.style.opacity = (0.55 + 0.45 * e * (from === 0 ? 1 : 0.4) + 0.2).toFixed(3);
      if (t < 1) requestAnimationFrame(frame);
      else done();
    })(t0);
  }

  // ---- drawing ----
  function drawMoon(x, y, s, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = "rgba(242, 212, 146, 0.9)";
    ctx.shadowBlur = glow > 0 ? 18 + glow * 26 : 8;
    ctx.fillStyle = "#f2d492";
    ctx.beginPath();
    ctx.arc(0, 0, s, 0.35, Math.PI * 2 - 0.35);
    ctx.arc(s * 0.55, -s * 0.28, s * 0.88, Math.PI * 0.55, Math.PI * 1.45, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function drawRing(k, time) {
    var ring = RINGS[k];
    var isSel = selected === k && started && !finished;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(ring.offset);
    // band
    ctx.beginPath();
    ctx.arc(0, 0, ring.r, 0, TAU);
    ctx.lineWidth = ring.width;
    ctx.strokeStyle = isSel ? "rgba(88, 96, 150, 0.85)" : "rgba(64, 70, 120, 0.6)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, ring.r, 0, TAU);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = ring.locked
      ? "rgba(242, 212, 146, 0.75)"
      : "rgba(160, 165, 210, 0.35)";
    ctx.stroke();
    // star dots around the ring
    var n = 9 + k * 2;
    for (var s = 0; s < n; s++) {
      var a = (s / n) * TAU + 0.35;
      var rad = ring.r + Math.sin(s * 2.7 + k) * ring.width * 0.28;
      var tw = 0.5 + 0.5 * Math.sin(time / 900 + s * 1.3 + k * 2);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, 2.2 + tw * 1.6, 0, TAU);
      ctx.fillStyle = "rgba(232, 228, 245, " + (0.35 + tw * 0.4).toFixed(3) + ")";
      ctx.fill();
    }
    // the moon: sits at angle -90deg (top) when the ring is solved
    drawMoon(0, -ring.r, 13, ring.glow);
    // a faint marker line at the top of the board for orientation
    ctx.restore();
    ctx.save();
    ctx.translate(CX, CY);
    ctx.strokeStyle = "rgba(242, 212, 146, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -ring.r - ring.width / 2 - 16);
    ctx.lineTo(0, -ring.r - ring.width / 2 - 4);
    ctx.stroke();
    ctx.restore();
  }

  var lastT = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
    lastT = now;
    // gentle idle drift + settling animation
    for (var k = 0; k < 3; k++) {
      var ring = RINGS[k];
      if (ring.settling > 0) {
        ring.settling += dt / 0.9;
        var t = Math.min(1, ring.settling);
        ring.offset = normAngle(lerp(ring.settleFrom || 0, 0, easeOut(t)));
        if (t >= 1) {
          ring.offset = 0;
          ring.settling = 0;
          ring.locked = true;
          ring.glow = 1;
          chime(lockedCount());
          updateProgress();
          if (lockedCount() === 3) startBreathing();
        }
      } else if (started && !finished && !ring.locked && dragging !== k) {
        ring.offset = normAngle(ring.offset + ring.speed * (Math.PI / 180) * dt);
        if (Math.abs(normAngle(ring.offset)) < 0.02) tryLock(k);
      }
      if (ring.glow > 0) ring.glow = Math.max(0, ring.glow - dt * 0.25);
    }
    // smooth dimming + quieting follow the shown progress
    shownProgress = lerp(shownProgress, progress, 1 - Math.pow(0.5, dt / 1.2));
    veil.style.opacity = (0.15 + shownProgress * 0.55).toFixed(3);
    if (audio) {
      audio.pad = 0.5 * (1 - 0.72 * shownProgress);
      setPad(audio.pad);
    }
    // draw
    var dpr = window.devicePixelRatio || 1;
    if (canvas.width !== SIZE * dpr) {
      canvas.width = SIZE * dpr;
      canvas.height = SIZE * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    // starfield, dimming with progress
    var starAlpha = 0.85 - shownProgress * 0.45;
    for (var s = 0; s < STAR_DOTS.length; s++) {
      var st = STAR_DOTS[s];
      var tw = 0.45 + 0.55 * Math.abs(Math.sin(now / 1400 + st.tw));
      ctx.beginPath();
      ctx.arc(CX + Math.cos(st.a) * st.r, CY + Math.sin(st.a) * st.r, st.s, 0, TAU);
      ctx.fillStyle = "rgba(232, 228, 245, " + (starAlpha * tw * 0.8).toFixed(3) + ")";
      ctx.fill();
    }
    // soft halo behind the puzzle
    var halo = ctx.createRadialGradient(CX, CY, 40, CX, CY, 300);
    halo.addColorStop(0, "rgba(120, 128, 200, 0.20)");
    halo.addColorStop(1, "rgba(120, 128, 200, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(CX, CY, 300, 0, TAU);
    ctx.fill();
    for (var k2 = 0; k2 < 3; k2++) drawRing(k2, now);
    // centre: a small sleeping moon that brightens as rings lock
    drawMoon(CX, CY, 15 + shownProgress * 6, shownProgress);
    requestAnimationFrame(frame);
  }

  updateProgress();
  requestAnimationFrame(frame);
})();
</script>
</body>
</html>
`;

const NOTE = `Lullock — the bedtime puzzle that dims you to sleep
=====================================================

How to open it
--------------
Open index.html in desktop Chrome. No install, no network, no account.
Just double-click the file, or serve the folder with any static server
and visit it in Chrome.

How a session goes
-----------------
Press "Begin" (sound starts only after you press it, as browsers require).
Three rings turn slowly on their own. Drag a ring — or focus the board
and use the arrow keys (1, 2, 3 choose a ring) — to rest each little moon
at the top. A moon that reaches the top settles with a soft chime.
As the moons come home the scene dims and the sound quiets. When all
three moons rest at the top, the puzzle fades and a short breathing cue
closes the session: four slow breaths, in for four seconds, out for six,
then "Sleep well."

There is no score, no timer, no fail state and no fast action.
`;

function main() {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || path.join(process.cwd(), "output");
  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, "index.html");
  const notePath = path.join(outDir, "HOW-TO-OPEN.txt");
  fs.writeFileSync(htmlPath, APP_HTML, "utf8");
  fs.writeFileSync(notePath, NOTE, "utf8");
  console.log("lullock: wrote " + htmlPath + " (" + Buffer.byteLength(APP_HTML, "utf8") + " bytes)");
  console.log("lullock: wrote " + notePath + " (" + Buffer.byteLength(NOTE, "utf8") + " bytes)");
}

main();
