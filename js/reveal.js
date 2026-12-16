/* reveal.js — the opening animations.
   • Big titles ("Focusing Blur In"): the page loads showing ONLY the title; its letters come into focus
     one after another. When it is nearly done, everything else on the page fades in.
     (mark a title with data-reveal)
   • About page ("Slide Left"): the photo and text slide in, then, after a short pause, the rest fades in.
     (mark them with data-reveal-slide)
   • Get in touch page: the billiard balls pop in one by one, and the rest of the page fades in once the last
     ball has popped (js/lets-talk.js tells us when). (mark the balls' box with data-reveal-balls)
   Tweak the numbers just below. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var LETTER_DELAY = 20;    // milliseconds between one letter and the next
  var LETTER_TIME = 900;    // how long each letter takes to come into focus
  var TITLE_REST_AT = 0.8;  // the rest of the page starts fading in when the title is this far along (0 to 1)
  var SLIDE_TIME = 900;     // how long a slide takes
  var SLIDE_STAGGER = 150;  // the second slide starts this much later
  var SLIDE_PAUSE = 450;    // pause after the slides land, before the rest of the page fades in
  var GRAIN_TIME = 800;     // how long the grain takes to ease in, once a grainy title's letters have landed
  var REST_FADE = 900;      // how long the rest of the page takes to fade in

  /* ---- Split a title into words and letters ----
     Letters are separate boxes, which would lose the font's letter pairs (kerning) and make the text
     jump when the original is put back. So we measure where every letter sits in the ORIGINAL text
     and nudge each box so the split text lands in exactly the same place. */
  function split(el) {
    if (el.__rv) { return el.__rv.count; }
    var original = el.innerHTML;
    var label = el.textContent.replace(/\s+/g, " ").trim();

    // 1) where does each character sit right now?
    var measured = Array.prototype.map.call(el.childNodes, function (node) {
      if (node.nodeType !== 3) { return null; }
      var range = document.createRange(), boxes = [];
      for (var i = 0; i < node.length; i++) {
        range.setStart(node, i); range.setEnd(node, i + 1);
        boxes.push(range.getBoundingClientRect());
      }
      return boxes;
    });

    // 2) build words and letters
    var frag = document.createDocumentFragment();
    var words = [];            // each: [{span, left}] in order
    var count = 0;
    Array.prototype.forEach.call(el.childNodes, function (node, n) {
      if (node.nodeType !== 3) { frag.appendChild(node.cloneNode(true)); return; }   // <br> and so on stay as they are
      var offset = 0;
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) { return; }
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); offset += part.length; return; }
        var word = document.createElement("span");
        word.className = "rv-word";
        word.setAttribute("aria-hidden", "true");
        var letters = [];
        Array.prototype.forEach.call(part, function (ch, k) {
          var s = document.createElement("span");
          s.className = "rv-ch";
          s.style.setProperty("--i", count++);
          s.textContent = ch;
          word.appendChild(s);
          letters.push({ span: s, left: measured[n][offset + k].left });
        });
        offset += part.length;
        words.push(letters);
        frag.appendChild(word);
      });
    });
    el.setAttribute("aria-label", label);
    el.innerHTML = "";
    el.appendChild(frag);

    // 3) nudge: the gap between two letters should match the original (which includes kerning)
    words.forEach(function (letters) {
      for (var i = 0; i < letters.length - 1; i++) {
        var width = letters[i].span.getBoundingClientRect().width;
        var wanted = letters[i + 1].left - letters[i].left;
        letters[i].span.style.marginRight = (wanted - width).toFixed(3) + "px";
      }
    });

    el.__rv = { original: original, count: count };
    return count;
  }

  /* ---- Play the animation, then put the original text back ---- */
  function play(el) {
    var info = el.__rv;
    el.classList.add("rv-play");
    window.setTimeout(function () {
      el.innerHTML = info.original;
      el.removeAttribute("aria-label");
      el.classList.remove("rv-play");
      el.__rv = null;
      if (el.classList.contains("grain")) { easeGrain(el); }
    }, (info.count - 1) * LETTER_DELAY + LETTER_TIME + 100);
    return (info.count - 1) * LETTER_DELAY + LETTER_TIME;
  }

  /* ---- Ease into the grain ----
     A url() filter can't be transitioned, so the title (grain already on, so it is drawn only once) fades in
     while a clean copy laid on top of it fades out. Done entirely from here, with no help from the stylesheet,
     so a visitor with an older cached base.css never sees the copy unstyled. */
  function easeGrain(el) {
    if (!el.animate || !el.offsetParent) { return; }   // very old browser, or title not on screen: grain just appears
    var copy = el.cloneNode(true);
    copy.removeAttribute("id");
    copy.removeAttribute("data-reveal");
    copy.removeAttribute("data-reveal-scroll");
    copy.setAttribute("aria-hidden", "true");
    var box = el.getBoundingClientRect();
    var s = copy.style;
    s.position = "absolute"; s.margin = "0"; s.boxSizing = "border-box";
    s.left = el.offsetLeft + "px"; s.top = el.offsetTop + "px";
    s.width = box.width + "px"; s.height = box.height + "px";
    s.filter = "none"; s.pointerEvents = "none";
    el.parentNode.insertBefore(copy, el.nextSibling);
    var at = copy.getBoundingClientRect();              // offsetLeft/Top are whole pixels: correct the fraction
    s.left = (el.offsetLeft + box.left - at.left) + "px";
    s.top = (el.offsetTop + box.top - at.top) + "px";

    function done() { if (copy.parentNode) { copy.parentNode.removeChild(copy); } }
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: GRAIN_TIME, easing: "ease-out" });
    copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GRAIN_TIME, easing: "ease-in", fill: "forwards" });
    window.setTimeout(done, GRAIN_TIME + 50);
  }

  function fontOf(t) { var c = window.getComputedStyle(t); return c.fontWeight + " " + c.fontSize + " " + c.fontFamily; }

  /* ---- Wait until fonts and the pictures we animate are ready (but never longer than 1.2 seconds) ---- */
  function whenReady(targets, fn, ownFontOnly) {
    var done = false;
    function go() { if (!done) { done = true; fn(); } }
    var waits = [];
    if (document.fonts && document.fonts.load) {
      targets.forEach(function (t) {
        void t.offsetWidth;                                   // make the browser start loading the font
        waits.push(document.fonts.load(fontOf(t), t.textContent || "A"));
      });
      if (!ownFontOnly) { waits.push(document.fonts.ready); }   // a title needn't wait for the other fonts on the page
    }
    targets.forEach(function (t) { if (t.decode) { waits.push(t.decode().catch(function () {})); } });   // pictures
    Promise.all(waits).then(go, go);
    window.setTimeout(go, 1200);
  }

  /* ---- Everything on the page that is NOT one of the animated things gets faded in later ---- */
  function collectRest(targets) {
    var keep = [];
    targets.forEach(function (t) {
      for (var n = t; n && n !== document.documentElement; n = n.parentElement) { if (keep.indexOf(n) < 0) { keep.push(n); } }
    });
    var rest = [];
    keep.forEach(function (k) {
      if (k === document.documentElement) { return; }
      if (targets.indexOf(k) >= 0) { return; }   // the title's own pieces (like line breaks) are not "the rest"
      Array.prototype.forEach.call(k.children, function (c) {
        if (keep.indexOf(c) >= 0 || rest.indexOf(c) >= 0) { return; }
        if (/^(SCRIPT|STYLE|NOSCRIPT|LINK|TEMPLATE)$/.test(c.tagName)) { return; }
        if (c.classList.contains("menu")) { return; }
        if (c.classList.contains("site-header") || c.classList.contains("cards")) { return; }   // the header (with its button) and the homepage cards never wait for the title
        rest.push(c);
      });
    });
    return rest;
  }

  function visibleTitle() {
    var all = document.querySelectorAll("[data-reveal]");
    for (var i = 0; i < all.length; i++) { if (all[i].offsetParent !== null) { return all[i]; } }
    return null;
  }

  function fadeInRest(rest, after) {
    window.setTimeout(function () {
      rest.forEach(function (el) { el.classList.add("rv-rest"); });             // switch the fade on...
      void document.body.offsetWidth;                                           // ...let the browser notice...
      rest.forEach(function (el) { el.classList.remove("rv-rest-hidden"); });   // ...then fade in
      window.setTimeout(function () {
        rest.forEach(function (el) { el.classList.remove("rv-rest"); });
      }, REST_FADE + 200);
    }, after);
  }

  /* ---- Page load ---- */
  var title = visibleTitle();
  var slides = Array.prototype.slice.call(document.querySelectorAll("[data-reveal-slide]"));
  var balls = document.querySelector("[data-reveal-balls]");
  var targets = title ? [title] : slides.length ? slides : balls ? [balls] : [];

  if (reduce || !targets.length) {
    root.classList.remove("has-intro");
  } else {
    var rest = collectRest(targets);
    rest.forEach(function (el) { el.classList.add("rv-rest-hidden"); });         // hidden instantly (no fade-out)
    if (!balls) { targets.forEach(function (t) { t.classList.add(title ? "rv-pending" : "rv-pending-slide"); }); }   // the balls hide themselves until they pop
    root.classList.remove("has-intro");           // page is visible now: only the rest + the pending items are hidden

    if (balls) {
      // lets-talk.js calls this when the last ball has popped (the timer is only a safety net)
      var restShown = false;
      window.revealRest = function () { if (!restShown) { restShown = true; fadeInRest(rest, 0); } };
      window.setTimeout(window.revealRest, 3000);
    } else whenReady(targets, function () {
      if (title) {
        split(title);
        title.classList.remove("rv-pending");
        var total = play(title);
        fadeInRest(rest, total * TITLE_REST_AT);
      } else {
        slides.forEach(function (el, i) {
          el.style.animationDelay = (i * SLIDE_STAGGER) + "ms";
          el.classList.remove("rv-pending-slide");
          el.classList.add("rv-slide-play");
        });
        fadeInRest(rest, SLIDE_TIME + (slides.length - 1) * SLIDE_STAGGER + SLIDE_PAUSE);
      }
    }, !!title);
  }

  /* ---- Titles that animate when you SCROLL to them (mark them with data-reveal-scroll) ---- */
  var scrollTitles = Array.prototype.slice.call(document.querySelectorAll("[data-reveal-scroll]"));
  if (scrollTitles.length && !reduce && "IntersectionObserver" in window) {
    scrollTitles.forEach(function (t) { t.classList.add("rv-pending"); });          // hidden until it is their turn
    var scrollIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        var t = entry.target;
        scrollIO.unobserve(t);
        whenReady([t], function () { split(t); t.classList.remove("rv-pending"); play(t); }, true);
      });
    }, { threshold: 0.6 });
    scrollTitles.forEach(function (t) { scrollIO.observe(t); });
  }

  /* ---- Blocks that SLIDE LEFT into place when you scroll to them (mark them with data-reveal-slide-scroll) ---- */
  var slideScroll = Array.prototype.slice.call(document.querySelectorAll("[data-reveal-slide-scroll]"));
  if (slideScroll.length && !reduce && "IntersectionObserver" in window) {
    slideScroll.forEach(function (el) { el.classList.add("rv-pending-slide"); });
    var slideIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        slideIO.unobserve(entry.target);
        entry.target.classList.remove("rv-pending-slide");
        entry.target.classList.add("rv-slide-play");
      });
    }, { threshold: 0.25 });
    slideScroll.forEach(function (el) { slideIO.observe(el); });
  }

  /* case-studies.js calls this when you switch to another case study */
  window.revealTitle = function (el) {
    if (reduce || !el) { return; }
    split(el);
    play(el);
  };
  window.revealTitle.split = split;   // (used by my tests)
})();
