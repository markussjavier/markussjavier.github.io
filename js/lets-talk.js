/* lets-talk.js — the "LET'S TALK" billiard balls on the Get in touch page.

   What it does
   - Pop in: the balls (and the apostrophe) pop onto the screen quickly, one by one.
   - Idle: every ball rolls very slightly, like it's resting on a table. The apostrophe sways a little.
   - Hover: the ball gets a small nudge away from your mouse and rolls a bit, then settles back.
   - Click / tap: the ball is struck in a random direction, bounces off the edges of the screen like a
     billiard ball (and knocks into other balls), slows down, and rolls back to its original place.

   How the 3D works: each ball is a flat ring picture (it never turns) with the letter printed on a tiny
   "sphere" inside it. The sphere keeps its own rotation, so when the ball moves, the letter rolls with it,
   gets squeezed near the edge and slips out of view, with a second copy of the letter on the far side.

   When the last ball has popped, it tells reveal.js to fade in the rest of the page (header, buttons, footer).

   Numbers you may want to tweak are all in the SETTINGS block below.
   Everything is measured in "design pixels" (the lock-up is 386 x 364). On phones the lock-up is scaled down. */
(function () {
  "use strict";

  var root = document.getElementById("letsTalk");
  if (!root) { return; }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }   // stays a still picture

  var stage = root.querySelector(".lets-talk__stage");
  var DESIGN_W = 386;

  /* ---------- SETTINGS ---------- */
  var POP_START = 200;        // ms before the first ball pops
  var POP_GAP = 95;           // ms between one ball and the next
  var POP_TIME = 380;         // ms each pop takes
  var ROLL = 2;               // how much a ball's letter turns when it rolls (2 = like a real ball seen from above)
  var HOVER_PUSH = 80;        // how hard the mouse nudges a ball (px per second)
  var HIT_MIN = 1300, HIT_MAX = 2300;   // how hard a click strikes the ball (px per second)
  var RUN_MIN = 2.0, RUN_MAX = 3.0;     // seconds a struck ball runs around before it heads home
  var DRAG = 0.55, FRICTION = 120;      // how quickly a rolling ball slows down
  var BOUNCE = 0.9;                     // 1 = never loses speed on a wall, 0 = dead stop
  var HOME_K = 70, HOME_DAMP = 0.7;     // the pull back to the home spot (stiffness) and how much it settles (1 = no wobble)
  var FACE_UP = 2.5;                    // how quickly a ball turns its letter face up again once it isn't being struck (per second)

  /* ---------- tiny 3x3 matrix helpers (rotation matrices as flat arrays, row by row) ---------- */
  function ident() { return [1, 0, 0, 0, 1, 0, 0, 0, 1]; }
  function mul(a, b) {
    return [
      a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
      a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
      a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]
    ];
  }
  function rotX(t) { var c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function rotY(t) { var c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function rotZ(t) { var c = Math.cos(t), s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function axisAngle(x, y, z, t) {          // rotation by angle t around the unit axis (x, y, z)
    var c = Math.cos(t), s = Math.sin(t), k = 1 - c;
    return [c + x * x * k, x * y * k - z * s, x * z * k + y * s,
            y * x * k + z * s, c + y * y * k, y * z * k - x * s,
            z * x * k - y * s, z * y * k + x * s, c + z * z * k];
  }
  function tidy(m) {                         // keeps the matrix a true rotation after many small turns
    var ax = m[0], ay = m[1], az = m[2], n = Math.sqrt(ax * ax + ay * ay + az * az);
    ax /= n; ay /= n; az /= n;
    var d = ax * m[3] + ay * m[4] + az * m[5], bx = m[3] - d * ax, by = m[4] - d * ay, bz = m[5] - d * az;
    n = Math.sqrt(bx * bx + by * by + bz * bz); bx /= n; by /= n; bz /= n;
    return [ax, ay, az, bx, by, bz, ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  }
  function faceUp(m, amount) {              // turns the sphere part of the way back to "letter facing you, upright"
    var c = Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2)), th = Math.acos(c);
    if (th < 1e-4) { return m; }
    var x, y, z, sn = Math.sin(th);
    if (sn > 1e-3) { x = (m[7] - m[5]) / (2 * sn); y = (m[2] - m[6]) / (2 * sn); z = (m[3] - m[1]) / (2 * sn); }
    else {                                   // turned exactly half way round: find the axis another way
      var xx = (m[0] + 1) / 2, yy = (m[4] + 1) / 2, zz = (m[8] + 1) / 2;
      if (xx >= yy && xx >= zz) { x = Math.sqrt(xx); y = (m[1] + m[3]) / (4 * x); z = (m[2] + m[6]) / (4 * x); }
      else if (yy >= zz) { y = Math.sqrt(yy); x = (m[1] + m[3]) / (4 * y); z = (m[5] + m[7]) / (4 * y); }
      else { z = Math.sqrt(zz); x = (m[2] + m[6]) / (4 * z); y = (m[5] + m[7]) / (4 * z); }
    }
    return mul(axisAngle(x, y, z, -th * amount), m);
  }
  function css3d(m) {                        // CSS wants the matrix column by column
    return "matrix3d(" + m[0] + "," + m[3] + "," + m[6] + ",0," + m[1] + "," + m[4] + "," + m[7] + ",0," + m[2] + "," + m[5] + "," + m[8] + ",0,0,0,0,1)";
  }
  function easeOutBack(t) { var c1 = 2.2, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ---------- build the bodies ---------- */
  var scale = 1;                             // how much the whole lock-up is shrunk (phones)
  var bodies = Array.prototype.map.call(stage.querySelectorAll("[data-ball]"), function (el, i) {
    var r = parseFloat(el.getAttribute("data-r"));
    el.style.setProperty("--r", r);
    var hx = parseFloat(el.style.left), hy = parseFloat(el.style.top);
    var isMark = el.classList.contains("ball--mark");
    return {
      el: el, spin: el.querySelector(".ball__spin"), mark: isMark, r: r,
      hx: hx, hy: hy, x: hx, y: hy, vx: 0, vy: 0,
      free: false, freeFor: 0, runFor: 0,
      M: ident(),
      startAt: POP_START + i * POP_GAP, live: false, bornAt: 0, scale: 0,
      popSpinX: rand(-1.4, 1.4), popSpinY: rand(1.0, 1.8) * (Math.random() < .5 ? -1 : 1),
      f: [rand(1.0, 1.7), rand(1.0, 1.7), rand(0.8, 1.4)], p: [rand(0, 6.28), rand(0, 6.28), rand(0, 6.28)]
    };
  });
  // balls that already overlap in the design are allowed to overlap, so they don't fight each other at home
  var exempt = bodies.map(function (a) {
    return bodies.map(function (b) { return Math.hypot(a.hx - b.hx, a.hy - b.hy) < (a.r + b.r) * 0.98; });
  });

  /* ---------- fit to the screen (phones shrink the lock-up) ---------- */
  var shortLandscape = window.matchMedia("(orientation: landscape) and (max-height: 500px) and (max-width: 1199px)");
  function fit() {
    scale = Math.min(1, (window.innerWidth - 30) / DESIGN_W);
    if (shortLandscape.matches) { scale = Math.min(scale, 0.42); }
    root.style.setProperty("--s", scale);
  }
  fit();
  window.addEventListener("resize", fit);

  /* ---------- the mouse / finger ---------- */
  function strike(b) {
    var a = rand(0, Math.PI * 2), sp = rand(HIT_MIN, HIT_MAX) * (b.mark ? 1.15 : 1);
    b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
    b.free = true; b.freeFor = 0; b.runFor = rand(RUN_MIN, RUN_MAX);
    b.el.style.zIndex = 10;
  }
  bodies.forEach(function (b) {
    var hit = b.el.querySelector(".ball__hit");
    hit.addEventListener("pointerdown", function (e) { if (b.live) { e.preventDefault(); strike(b); } });
    hit.addEventListener("pointerenter", function (e) {
      if (!b.live || b.free || e.pointerType !== "mouse") { return; }
      var rect = b.el.getBoundingClientRect(), dx = rect.left - e.clientX, dy = rect.top - e.clientY, d = Math.hypot(dx, dy) || 1;
      b.vx += dx / d * HOVER_PUSH; b.vy += dy / d * HOVER_PUSH;     // nudged away from the mouse
    });
  });

  /* ---------- the loop ---------- */
  var startTime = performance.now(), last = startTime;

  function frame(now) {
    var dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    var t = (now - startTime) / 1000;
    var rect = stage.getBoundingClientRect();
    var minX = -rect.left / scale, maxX = (window.innerWidth - rect.left) / scale;
    var minY = -rect.top / scale, maxY = (window.innerHeight - rect.top) / scale;

    bodies.forEach(function (b) {
      /* pop in */
      if (!b.bornAt) {
        if (now - startTime < b.startAt) { return; }
        b.bornAt = now; b.el.classList.add("is-in");
      }
      var age = (now - b.bornAt) / POP_TIME;
      b.scale = age >= 1 ? 1 : Math.max(0, easeOutBack(age));
      if (age > 0.5) { b.live = true; }

      /* forces */
      var sp;
      if (b.free) {
        sp = Math.hypot(b.vx, b.vy);
        var slow = Math.max(0, 1 - DRAG * dt - (FRICTION * dt) / (sp || 1));
        b.vx *= slow; b.vy *= slow;
        b.freeFor += dt;
        if (b.freeFor > b.runFor || sp < 200) { b.free = false; }        // time to head home
      } else {
        var c = 2 * Math.sqrt(HOME_K) * HOME_DAMP;
        b.vx += (-HOME_K * (b.x - b.hx) - c * b.vx) * dt;
        b.vy += (-HOME_K * (b.y - b.hy) - c * b.vy) * dt;
        if (b.el.style.zIndex && Math.hypot(b.x - b.hx, b.y - b.hy) < 2 && Math.hypot(b.vx, b.vy) < 25) { b.el.style.zIndex = ""; }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;

      /* bounce off the edges of the screen */
      var r = b.r;
      if (b.x < minX + r) { b.x = minX + r; b.vx = Math.abs(b.vx) * BOUNCE; }
      else if (b.x > maxX - r) { b.x = maxX - r; b.vx = -Math.abs(b.vx) * BOUNCE; }
      if (b.y < minY + r) { b.y = minY + r; b.vy = Math.abs(b.vy) * BOUNCE; }
      else if (b.y > maxY - r) { b.y = maxY - r; b.vy = -Math.abs(b.vy) * BOUNCE; }
    });

    /* balls knocking into each other */
    for (var i = 0; i < bodies.length; i++) {
      for (var j = i + 1; j < bodies.length; j++) {
        var a = bodies[i], b2 = bodies[j];
        if (!a.live || !b2.live || exempt[i][j]) { continue; }
        if (!(a.free || b2.free || Math.hypot(a.vx, a.vy) > 80 || Math.hypot(b2.vx, b2.vy) > 80)) { continue; }
        var dx = b2.x - a.x, dy = b2.y - a.y, min = a.r + b2.r, d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) { continue; }
        var d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        var push = (min - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b2.x += nx * push; b2.y += ny * push;
        var rel = (b2.vx - a.vx) * nx + (b2.vy - a.vy) * ny;
        if (rel < 0) {
          var ma = a.mark ? 0.35 : 1, mb = b2.mark ? 0.35 : 1;           // the apostrophe is light
          var jn = -(1 + BOUNCE) * rel / (1 / ma + 1 / mb);
          a.vx -= jn / ma * nx; a.vy -= jn / ma * ny; b2.vx += jn / mb * nx; b2.vy += jn / mb * ny;
        }
      }
    }

    /* draw */
    bodies.forEach(function (b) {
      if (!b.bornAt) { return; }
      var tt = (now - b.bornAt) / 1000;
      var s1 = Math.sin(t * b.f[0] + b.p[0]), s2 = Math.sin(t * b.f[1] + b.p[1]), s3 = Math.sin(t * b.f[2] + b.p[2]);
      var ox, oy;
      if (b.mark) {
        // the apostrophe: a little sway, and it spins when it flies
        b.spinZ = (b.spinZ || 0) + b.vx * dt * 0.012;
        b.el.style.transform = "translate(" + (b.x - b.hx + s1 * 1.2).toFixed(2) + "px," + (b.y - b.hy + s2 * 1.2).toFixed(2) + "px) rotate(" + (s3 * 0.13 + b.spinZ + (1 - Math.min(1, tt / 0.3)) * b.popSpinX * 0.5).toFixed(3) + "rad) scale(" + b.scale.toFixed(3) + ")";
        return;
      }
      /* roll the sphere along with the movement */
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > 0.5) {
        var ang = ROLL * sp * dt / b.r, ux = -b.vy / sp, uy = b.vx / sp;    // turning axis: sideways to the movement
        b.M = tidy(mul(axisAngle(ux, uy, 0, ang), b.M));
      }
      if (!b.free) {                                                          // not being struck: ease the letter back face up
        var near = 1 - Math.min(1, Math.hypot(b.x - b.hx, b.y - b.hy) / 120);   // pulls harder the closer it is to home
        b.M = tidy(faceUp(b.M, 1 - Math.exp(-dt * FACE_UP * (0.4 + near))));
      }
      var k = Math.exp(-tt / 0.3);                                            // the spin it arrives with, fading out
      var M = mul(mul(rotX(s1 * 0.1 + b.popSpinX * k), rotY(s2 * 0.1 + b.popSpinY * k)), mul(rotZ(s3 * 0.04), b.M));
      b.spin.style.transform = css3d(M);
      ox = s2 * 1.4; oy = s1 * 1.4;                                           // a hair of movement that goes with the idle roll
      b.el.style.transform = "translate(" + (b.x - b.hx + ox).toFixed(2) + "px," + (b.y - b.hy + oy).toFixed(2) + "px) scale(" + b.scale.toFixed(3) + ")";
    });

    if (!announced && bodies.every(function (b) { return b.bornAt && now - b.bornAt > POP_TIME * 0.6; })) {
      announced = true;
      if (window.revealRest) { window.revealRest(); }                         // now the rest of the page can fade in
    }
    requestAnimationFrame(frame);
  }
  var announced = false;
  requestAnimationFrame(frame);
})();
