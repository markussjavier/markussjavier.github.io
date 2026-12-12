/* section-bg.js — Services page.
   While a section marked data-page-bg="#colour" reaches about a third of the way down the screen, the WHOLE page fades to that colour.
   Scroll past it and the page fades back to the normal background (or to the next section's colour).
   The section also gets the class "is-on" so its text can change colour at the same time (see .svc-tools in services.css). */
(function () {
  "use strict";
  var sections = Array.prototype.slice.call(document.querySelectorAll("[data-page-bg]"));
  if (!sections.length || !("IntersectionObserver" in window)) { return; }
  var root = document.documentElement;
  var inView = new Map();

  function apply() {
    var active = null;
    sections.forEach(function (s) { if (inView.get(s)) { active = s; } });
    sections.forEach(function (s) { s.classList.toggle("is-on", s === active); });
    if (active) { root.style.setProperty("--page-bg", active.getAttribute("data-page-bg")); }
    else { root.style.removeProperty("--page-bg"); }
  }
  // a section counts as "on screen" when it touches the band about a third of the way down the screen
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { inView.set(e.target, e.isIntersecting); });
    apply();
  }, { rootMargin: "-30% 0px -65% 0px", threshold: 0 });
  sections.forEach(function (s) { io.observe(s); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { root.style.removeProperty("--page-bg"); } });
})();
