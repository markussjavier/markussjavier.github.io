/* journey.js — the "Career Journey" cards on the About me page.

   DESKTOP (769px and wider): a grid of cards.
     • when you scroll to the section the cards are laid down on the table one by one
     • hover pushes a card up 8px; click flips it; "Open all cards" / "Close all cards" flips everything
     • the first card starts in its hovered state

   PHONES: one deck.
     • the deck is shuffled onto the table, then reveals the stack underneath, then says "Tap or swipe"
     • tap or swipe flips the first card; tap or swipe again throws it away and the next card is already open
     • after the last card the deck shuffles again

   The numbers you may want to change are at the top of each part. */
(function () {
  "use strict";

  var grid = document.getElementById("journey-grid");
  var list = document.getElementById("journey-cards");
  var toggle = document.getElementById("journey-toggle");
  if (!grid || !list) { return; }

  var cards = Array.prototype.slice.call(list.querySelectorAll(".jcard"));
  var N = cards.length;
  var phone = window.matchMedia("(max-width: 767px)");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var timers = [];
  var played = false;     // has the "laying cards" / "shuffle" intro already run?

  function later(fn, ms) { var t = window.setTimeout(fn, ms); timers.push(t); return t; }
  function clearTimers() { timers.forEach(window.clearTimeout); timers = []; }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function btnOf(c) { return c.querySelector(".jcard__btn"); }
  function flipOf(c) { return c.querySelector(".jcard__flip"); }

  /* open or close one card (instant = no flip animation) */
  function setOpen(card, open, instant) {
    var flip = flipOf(card), btn = btnOf(card);
    if (instant) { flip.classList.add("is-instant"); }
    card.classList.toggle("is-open", open);
    btn.setAttribute("aria-pressed", open ? "true" : "false");
    card.querySelector(".jcard__face--closed").setAttribute("aria-hidden", open ? "true" : "false");
    card.querySelector(".jcard__face--open").setAttribute("aria-hidden", open ? "false" : "true");
    if (open) { btn.removeAttribute("aria-label"); }
    else { btn.setAttribute("aria-label", card.querySelector(".jcard__date").textContent + ": reveal this part of my career"); }
    if (instant) { void flip.offsetWidth; flip.classList.remove("is-instant"); }
  }

  /* put everything back to the starting point */
  function resetAll() {
    clearTimers();
    list.classList.remove("is-shuffling", "is-cue");
    cards.forEach(function (c) {
      c.classList.remove("is-gone", "is-dragging", "is-settling", "is-top", "is-hover");
      ["transform", "transition", "opacity"].forEach(function (prop) { c.style.removeProperty(prop); });
      c.style.removeProperty("--p");
      c.style.removeProperty("--z");
      flipOf(c).style.transitionDelay = "";
      setOpen(c, false, true);
      btnOf(c).removeAttribute("tabindex");
      btnOf(c).removeAttribute("aria-hidden");
    });
  }

  /* =========================================================
     DESKTOP
     ========================================================= */
  function allOpen() { return cards.every(function (c) { return c.classList.contains("is-open"); }); }

  function syncToggle() {
    if (!toggle) { return; }
    var all = allOpen();
    toggle.textContent = all ? "Close all cards" : "Open all cards";   // stays "Open all cards" while at least one card is closed
    toggle.classList.toggle("btn--secondary", all);
  }

  function dropFirstHover() { cards[0].classList.remove("is-hover"); }

  function onDesktopClick(e) {
    if (phone.matches) { return; }
    var card = e.currentTarget.parentNode;
    dropFirstHover();
    setOpen(card, !card.classList.contains("is-open"), false);
    syncToggle();
  }

  function onToggleClick() {
    if (phone.matches) { return; }
    dropFirstHover();
    var open = !allOpen();            // everything closed or half open -> open all;  everything open -> close all
    var k = 0;
    cards.forEach(function (c) {
      if (c.classList.contains("is-open") === open) { return; }
      var flip = flipOf(c);
      flip.style.transitionDelay = (k++ * 70) + "ms";           // flip them one after another
      setOpen(c, open, false);
    });
    later(function () { cards.forEach(function (c) { flipOf(c).style.transitionDelay = ""; }); }, k * 70 + 900);
    syncToggle();
  }

  function startDesktop() {
    resetAll();
    cards[0].classList.add("is-hover");     // the first card starts in its hovered state
    syncToggle();
    if (reduce || played || !("IntersectionObserver" in window)) { grid.classList.remove("is-pre"); }
    else { grid.classList.add("is-pre"); }
  }

  /* =========================================================
     PHONES — the deck
     ========================================================= */
  var idx = 0;              // which card is on top
  var busy = true;          // ignore touches while something is animating
  var swipes = 0;
  var start = null;         // finger / mouse that is down right now

  function topCard() { return cards[idx]; }

  /* stack positions: the top card at 0, the next two peek out 4px and 8px to the bottom-right, the rest hide under them */
  function layoutStack() {
    cards.forEach(function (c, k) {
      if (k < idx) { return; }
      var pos = k - idx;
      c.style.setProperty("--p", Math.min(pos, 2));
      c.style.setProperty("--z", N - k);
      c.classList.toggle("is-top", pos === 0);
      var b = btnOf(c);
      if (pos === 0) { b.removeAttribute("tabindex"); b.removeAttribute("aria-hidden"); }
      else { b.setAttribute("tabindex", "-1"); b.setAttribute("aria-hidden", "true"); }
    });
  }

  function finishShuffle() {
    list.classList.remove("is-shuffling");
    cards.forEach(function (c) {
      c.style.transition = ""; c.style.transform = ""; c.style.opacity = "";
      if (c !== cards[0]) { setOpen(c, true, true); }   // the cards underneath are already open (nobody can see them yet)
    });
    layoutStack();
  }

  function shuffle() {
    clearTimers();
    resetAll();
    idx = 0; busy = true; swipes = 0;
    list.classList.remove("is-cue");
    cards.forEach(function (c, k) { c.style.setProperty("--p", 0); c.style.setProperty("--z", N - k); });
    cards[0].classList.add("is-top");

    if (reduce) {                                     // no motion: show the finished deck
      finishShuffle(); busy = false; list.classList.add("is-cue"); return;
    }

    var w = list.offsetWidth;
    list.classList.add("is-shuffling");
    // 1. every card starts outside the deck, alternating left and right, like a riffle shuffle
    cards.forEach(function (c, k) {
      var side = k % 2 ? 1 : -1;
      c.style.transition = "none";
      c.style.opacity = "0";
      c.style.transform = "translate(" + (side * (w * 0.9 + rand(0, 50))) + "px," + rand(-90, 90) + "px) rotate(" + (side * rand(18, 34)) + "deg)";
    });
    void list.offsetWidth;
    // 2. they drop onto the pile one by one (bottom card first), a little messy
    var STEP = 95;
    cards.slice().reverse().forEach(function (c, order) {
      later(function () {
        c.style.transition = "transform .75s cubic-bezier(.2,.8,.25,1), opacity .25s ease";
        c.style.opacity = "1";
        c.style.transform = "translate(" + rand(-12, 12) + "px," + rand(-10, 10) + "px) rotate(" + rand(-7, 7) + "deg)";
      }, order * STEP);
    });
    var landed = (N - 1) * STEP + 800;
    // 3. the pile is squared up
    later(function () {
      cards.forEach(function (c) {
        c.style.transition = "transform .4s cubic-bezier(.3,.8,.3,1)";
        c.style.transform = "translate(0,0) rotate(0deg)";
      });
    }, landed);
    later(finishShuffle, landed + 450);
    // 4. after a very brief pause the stack underneath is revealed
    later(function () { cards.forEach(function (c, k) { c.style.setProperty("--p", Math.min(k, 2)); }); }, landed + 450 + 300);
    // 5. 0.8 seconds later: "Tap or swipe" fades in and the deck is ready
    later(function () { list.classList.add("is-cue"); busy = false; }, landed + 450 + 300 + 800);
  }

  function flipTop() {
    busy = true;
    setOpen(topCard(), true, false);
    list.classList.remove("is-cue");
    later(function () { busy = false; }, 650);
  }

  function swipeAway(vx, vy) {
    var c = topCard();
    busy = true;
    var len = Math.hypot(vx, vy) || 1;
    var ux = vx / len, uy = vy / len;
    var far = Math.max(window.innerWidth, 500) * 1.15;
    c.classList.remove("is-dragging", "is-settling", "is-top");
    c.classList.add("is-gone");
    c.style.transform = "translate(" + (ux * far) + "px," + (uy * far * 0.7) + "px) rotate(" + Math.max(-45, Math.min(45, ux * 38)) + "deg)";
    idx++;
    swipes++;
    if (idx < N) {
      layoutStack();                                  // the next card is already open; the stack moves up
      later(function () { busy = false; }, 420);
    } else {
      later(shuffle, 650);                            // nothing left underneath: shuffle the deck again, almost immediately
    }
  }

  function advance(vx, vy) {
    if (busy) { return; }
    var c = topCard();
    if (!c.classList.contains("is-open")) { flipTop(); }
    else {
      if (vx === undefined) { vx = swipes % 2 ? -1 : 1; vy = -0.25; }
      swipeAway(vx, vy);
    }
  }

  function springBack(c) {
    c.classList.remove("is-dragging");
    c.classList.add("is-settling");
    c.style.transform = "";
    later(function () { c.classList.remove("is-settling"); }, 380);
  }

  function onDown(e) {
    if (!phone.matches || busy) { return; }
    if (e.pointerType === "mouse" && e.button !== 0) { return; }
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false };
    try { list.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function onMove(e) {
    if (!start || e.pointerId !== start.id) { return; }
    var c = topCard();
    var dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!c.classList.contains("is-open")) { return; }       // the first card flips when released; no dragging yet
    if (!start.dragging && Math.hypot(dx, dy) > 8) { start.dragging = true; c.classList.add("is-dragging"); }
    if (start.dragging) { c.style.transform = "translate(" + dx + "px," + (dy * 0.6) + "px) rotate(" + (dx / 16) + "deg)"; }
  }
  function onUp(e) {
    if (!start || e.pointerId !== start.id) { return; }
    var s = start; start = null;
    var c = topCard();
    var dx = e.clientX - s.x, dy = e.clientY - s.y, d = Math.hypot(dx, dy);
    if (busy) { springBack(c); return; }
    if (!c.classList.contains("is-open")) { flipTop(); return; }         // first card: any tap or swipe flips it
    if (s.dragging && d > 60) { swipeAway(dx, dy); }
    else if (d < 10) { advance(); }                                      // a tap
    else { springBack(c); }
  }
  function onCancel() {
    if (!start) { return; }
    start = null;
    var c = topCard();
    if (c.classList.contains("is-dragging")) { springBack(c); }
  }
  function onKey(e) {                       // keyboard: Enter / Space on the top card (click with no mouse position)
    if (!phone.matches) { return; }
    if (e.detail === 0 && e.currentTarget.parentNode === topCard()) { advance(); }
  }

  function startPhone() {
    resetAll();
    grid.classList.remove("is-pre");
    idx = 0; busy = true; swipes = 0;
    cards.forEach(function (c, k) { c.style.setProperty("--p", 0); c.style.setProperty("--z", N - k); });
    cards[0].classList.add("is-top");
    layoutStack();
    if (played || reduce || !("IntersectionObserver" in window)) { shuffle(); }
  }

  /* =========================================================
     Wiring
     ========================================================= */
  cards.forEach(function (c) {
    var b = btnOf(c);
    b.addEventListener("click", function (e) { if (phone.matches) { onKey.call(b, e); } else { onDesktopClick.call(b, e); } });
    b.addEventListener("pointerenter", function (e) { if (!phone.matches && e.pointerType === "mouse") { dropFirstHover(); } });
  });
  if (toggle) { toggle.addEventListener("click", onToggleClick); }
  list.addEventListener("pointerdown", onDown);
  list.addEventListener("pointermove", onMove);
  list.addEventListener("pointerup", onUp);
  list.addEventListener("pointercancel", onCancel);

  function init() {
    if (phone.matches) { startPhone(); } else { startDesktop(); }
  }

  /* play the entrance the first time the section is on screen */
  function onSeen() {
    played = true;
    if (phone.matches) { shuffle(); }
    else { window.requestAnimationFrame(function () { grid.classList.remove("is-pre"); }); }
  }
  init();
  if (!reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !played) { io.disconnect(); onSeen(); }
      });
    }, { threshold: phone.matches ? 0.35 : 0.25 });
    io.observe(phone.matches ? list : grid);
  } else {
    played = true;
  }

  /* turning the phone / resizing across the breakpoint: start over in the right layout */
  var onChange = function () { init(); };
  if (phone.addEventListener) { phone.addEventListener("change", onChange); } else if (phone.addListener) { phone.addListener(onChange); }
})();
