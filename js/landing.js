/* landing.js — small interactions for the landing page */
(function () {
  "use strict";

  /* Coming back to the homepage (with a link or the browser's Back button) always starts at the top,
     so you see the hero again instead of where you left off */
  if ("scrollRestoration" in history) { history.scrollRestoration = "manual"; }
  window.scrollTo(0, 0);
  window.addEventListener("pageshow", function (e) { if (e.persisted) { window.scrollTo(0, 0); } });

  /* 1) Logo row: copy the logos once so the loop never shows a gap */
  var logos = document.querySelector(".logos");
  if (logos) {
    var track = logos.querySelector(".logos__track");
    var set = track.querySelector(".logos__set");
    var copy = set.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.querySelectorAll("img").forEach(function (img) { img.alt = ""; });
    track.appendChild(copy);
    logos.classList.add("is-ready");
  }

  /* 2) Reduced motion: if the still logo row is cut off, let the keyboard select it
        (then the Left and Right arrow keys scroll it) */
  if (logos) {
    var stillRow = window.matchMedia("(prefers-reduced-motion: reduce)");
    var updateLogos = function () {
      if (stillRow.matches && logos.scrollWidth > logos.clientWidth + 1) {
        logos.setAttribute("tabindex", "0");
        logos.setAttribute("role", "group");
        logos.setAttribute("aria-label", "Company logos, scrolls sideways");
      } else {
        logos.removeAttribute("tabindex");
        logos.removeAttribute("role");
        logos.removeAttribute("aria-label");
        logos.scrollLeft = 0;
      }
    };
    window.addEventListener("resize", updateLogos);
    window.addEventListener("load", updateLogos);
    if (stillRow.addEventListener) { stillRow.addEventListener("change", updateLogos); }
    updateLogos();
  }

  /* 3) Hero magnifier: a round lens that follows the mouse */
  var lensStage = null;
  var wrap = document.querySelector(".hero-logo");
  var lens = wrap && wrap.querySelector(".lens");
  var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (wrap && lens && canHover) {
    var ZOOM = 1.6;         // how much the lens enlarges the drawing
    var SIZE = 184;         // size of the lens box: the 160px visible circle + a 12px ring that gets bent at the edge (also in landing.css)
    /* the lens holds a live copy of the hero (logo + words); the orbit code below keeps its words moving */
    var orbitSrc = wrap.querySelector(".orbit");
    if (orbitSrc) {
      lensStage = orbitSrc.cloneNode(true);
      lensStage.className = "lens__stage";
      lensStage.removeAttribute("style");
      lens.querySelector(".lens__glass").appendChild(lensStage);
    }

    /* Liquid glass: draw the "bend map" the SVG filter uses. Near the edge, pixels are pulled in from further out,
       so the picture squeezes together like the rim of a glass ball. Safari draws these filters unreliably,
       so there the lens keeps just the shiny rim. */
    var isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
    var mapImage = document.getElementById("lens-map");
    var canvas = document.createElement("canvas");
    if (mapImage && !isSafari && canvas.getContext) {
      canvas.width = canvas.height = SIZE;
      var ctx = canvas.getContext("2d");
      var img = ctx.createImageData(SIZE, SIZE), half = SIZE / 2;
      for (var py = 0; py < SIZE; py++) {
        for (var px = 0; px < SIZE; px++) {
          var dx = px + .5 - half, dy = py + .5 - half, dist = Math.sqrt(dx * dx + dy * dy) || 1;
          var t = Math.min(Math.max((dist / half - .55) / .35, 0), 1);       // 0 in the middle, 1 at the rim
          var bend = t * t;                                                   // eases in, strongest at the edge
          var i = (py * SIZE + px) * 4;
          img.data[i]     = 128 + 127 * bend * (dx / dist);                   // red   = push left/right
          img.data[i + 1] = 128 + 127 * bend * (dy / dist);                   // green = push up/down
          img.data[i + 2] = 128; img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      mapImage.setAttribute("href", canvas.toDataURL());
      document.documentElement.classList.add("lens-refract");
    }
    wrap.addEventListener("pointermove", function (e) {
      var r = wrap.getBoundingClientRect();
      var x = e.clientX - r.left;
      var y = e.clientY - r.top;
      lens.style.transform = "translate(" + (x - SIZE / 2) + "px," + (y - SIZE / 2) + "px)";
      if (lensStage) { lensStage.style.transform = "translate(" + (SIZE / 2 - x * ZOOM) + "px," + (SIZE / 2 - y * ZOOM) + "px) scale(" + ZOOM + ")"; }
      wrap.classList.add("is-hovering");
    });
    wrap.addEventListener("pointerleave", function () { wrap.classList.remove("is-hovering"); });
  }

  /* 4) Hero orbit: the four words circle the logo like the rings of Saturn.
        The ring is a tilted ellipse (fitted to where your Figma design places the words).
        Counter-clockwise. Words in the back half pass behind the logo, the front half in front.
        Everything you might want to tweak is in this block. */
  var stage = document.querySelector(".orbit");
  if (stage) {
    var RING = { cx: 255.7, cy: 135.2, a: 157.4, b: 52.5, tilt: -9.14 };   // centre, half-width, half-height, tilt in degrees
    var SPEED = 43;           // how fast a word travels, in pixels per second (the client logos move about 34)
    var WORDS = {             // text centre inside each word's picture, and the start angle (degrees)
      designer: { cx: 73.6,  cy: 15.0, start: 209 },
      artist:   { cx: 62.3,  cy: 13.7, start: 119 },
      drummer:  { cx: 41.1,  cy: 13.9, start: 29  },
      friend:   { cx: 44.5,  cy: 13.7, start: 299 }
    };
    /* Your Figma layout (words bunched at the front). Used when "reduce motion" is on. */
    var STILL = { designer: 209, artist: 113, drummer: 64, friend: 21 };

    var items = Array.prototype.map.call(stage.querySelectorAll(".orbit__word"), function (el) {
      var name = el.getAttribute("data-name");
      return { el: el, conf: WORDS[name], name: name, front: true,
               twin: lensStage ? lensStage.querySelector('[data-name="' + name + '"]') : null };   // the copy inside the magnifier
    }).filter(function (it) { return it.conf; });

    var tilt = RING.tilt * Math.PI / 180, cosT = Math.cos(tilt), sinT = Math.sin(tilt);
    var DEG = Math.PI / 180;
    // length of the ring, so SPEED can be turned into "how long one lap takes"
    var perimeter = Math.PI * (3 * (RING.a + RING.b) - Math.sqrt((3 * RING.a + RING.b) * (RING.a + 3 * RING.b)));

    function place(it, angleDeg) {
      var t = angleDeg * DEG;
      var u = RING.a * Math.cos(t), v = RING.b * Math.sin(t);
      var x = RING.cx + u * cosT - v * sinT;
      var y = RING.cy + u * sinT + v * cosT;
      var move = "translate(" + (x - it.conf.cx).toFixed(2) + "px," + (y - it.conf.cy).toFixed(2) + "px)";
      it.el.style.transform = move;
      var front = v > 0;                       // lower half of the ring = in front of the logo
      if (front !== it.front) { it.front = front; it.el.classList.toggle("is-front", front); if (it.twin) { it.twin.classList.toggle("is-front", front); } }
      if (it.twin) { it.twin.style.transform = move; }
    }

    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var running = false, visible = true, last = 0, turn = 0, raf = 0;   // turn = degrees travelled so far

    function frame(now) {
      raf = 0;
      if (!running) { return; }
      var scale = stage.getBoundingClientRect().width / 535;        // 1 on desktop, about 0.72 on phones
      var lap = (perimeter * scale / SPEED) * 1000;                   // milliseconds for one full lap
      turn += ((now - last) / lap) * 360;
      last = now;
      items.forEach(function (it) { place(it, it.conf.start - turn); }); // minus = counter-clockwise
      raf = requestAnimationFrame(frame);
    }
    function sync() {
      var shouldRun = !motion.matches && visible && !document.hidden;
      if (shouldRun && !running) {
        running = true;
        last = performance.now();                                     // carries on from where it paused
        raf = requestAnimationFrame(frame);
      } else if (!shouldRun && running) {
        running = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      }
      if (motion.matches) { items.forEach(function (it) { place(it, STILL[it.name]); }); }
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; sync(); }).observe(stage);
    }
    document.addEventListener("visibilitychange", sync);
    if (motion.addEventListener) { motion.addEventListener("change", sync); }
    sync();
  }
})();

/* Card pictures: the hover and pressed pictures (about 660 KB) wait until the page has loaded, so they don't
   slow down the first view. They load right away if you point at, tab to or touch a card first, and are
   decoded ahead of time so the first hover doesn't stutter. Phones never show the pressed picture, so they skip it. */
(function () {
  "use strict";
  var cards = document.querySelectorAll(".card");
  if (!cards.length) { return; }
  var touch = window.matchMedia("(hover: none)").matches;
  function load(img) {
    var src = img.getAttribute("data-src");
    if (!src) { return; }
    img.removeAttribute("data-src");
    img.src = src;
    if (img.decode) { img.decode().catch(function () {}); }
  }
  Array.prototype.forEach.call(cards, function (card) {
    ["pointerenter", "focusin", "touchstart"].forEach(function (type) {
      card.addEventListener(type, function () { card.querySelectorAll("img[data-src]").forEach(load); }, { once: true, passive: true });
    });
  });
  function loadAll() {
    Array.prototype.forEach.call(cards, function (card) {
      card.querySelectorAll("img[data-src]").forEach(function (img) {
        if (touch && img.classList.contains("card__art--active")) { return; }
        load(img);
      });
    });
  }
  function whenIdle() { (window.requestIdleCallback || function (fn) { setTimeout(fn, 200); })(loadAll); }
  if (document.readyState === "complete") { whenIdle(); } else { window.addEventListener("load", whenIdle); }
})();
