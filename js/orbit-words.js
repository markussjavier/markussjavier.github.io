/* orbit-words.js — Services page.
   The six service words circle the "Services" title, counter-clockwise, the same way the words circle the
   logo on the homepage (same speed: 43 pixels per second).
   The ring is a slightly tilted ellipse fitted to where your Figma design places the words.
   Settings live on the .svc-orbit element in services.html (data-a, data-b, data-tilt, data-cx, data-cy). */
(function () {
  "use strict";
  var orbit = document.querySelector(".svc-orbit");
  if (!orbit) { return; }

  var SPEED = 43;                                            // pixels per second along the ring (homepage: 43)
  var DEG = Math.PI / 180;
  var a = parseFloat(orbit.getAttribute("data-a")), b = parseFloat(orbit.getAttribute("data-b"));
  var tilt = parseFloat(orbit.getAttribute("data-tilt")) * DEG;
  var cx = parseFloat(orbit.getAttribute("data-cx")), cy = parseFloat(orbit.getAttribute("data-cy"));
  var cosT = Math.cos(tilt), sinT = Math.sin(tilt);
  var perimeter = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  var lapMs = perimeter / SPEED * 1000;

  var words = Array.prototype.map.call(orbit.querySelectorAll(".svc-word"), function (el) {
    var dx = parseFloat(el.getAttribute("data-dx")), dy = parseFloat(el.getAttribute("data-dy"));
    // where on the ring is this word in the design? (turn the design position into an angle)
    var px = dx - cx, py = dy - cy;
    var u = px * cosT + py * sinT, v = -px * sinT + py * cosT;
    return { el: el, dx: dx, dy: dy, start: Math.atan2(v / b, u / a) / DEG, w: 0, h: 0 };
  });

  function measure() { words.forEach(function (w) { w.w = w.el.offsetWidth; w.h = w.el.offsetHeight; }); }
  function put(w, x, y) { w.el.style.transform = "translate(" + (x - w.w / 2).toFixed(2) + "px," + (y - w.h / 2).toFixed(2) + "px)"; }
  function place(w, angle) {
    var t = angle * DEG, uu = a * Math.cos(t), vv = b * Math.sin(t);
    put(w, cx + uu * cosT - vv * sinT, cy + uu * sinT + vv * cosT);
  }

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var running = false, visible = true, last = 0, turn = 0, raf = 0;

  function frame(now) {
    raf = 0;
    if (!running) { return; }
    turn += ((now - last) / lapMs) * 360;
    last = now;
    words.forEach(function (w) { place(w, w.start - turn); });   // minus = counter-clockwise
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    var shouldRun = !motion.matches && visible && !document.hidden;
    if (shouldRun && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!shouldRun && running) { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    if (motion.matches) { words.forEach(function (w) { put(w, w.dx, w.dy); }); }     // still: exactly as in the design
  }

  measure();
  words.forEach(function (w) { put(w, w.dx, w.dy); });          // first paint = the design layout
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { measure(); sync(); }); }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; sync(); }).observe(orbit.parentNode);
  }
  document.addEventListener("visibilitychange", sync);
  if (motion.addEventListener) { motion.addEventListener("change", sync); }
  sync();
})();
