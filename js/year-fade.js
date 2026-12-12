/* year-fade.js — About me page.
   While the "2026" section is in the middle of the screen, the whole page turns green (#C0FFBD);
   when you scroll past it, the page fades back to the usual dark background.
   (The fade itself is CSS: see "html.is-year" in base.css and .year in about.css.) */
(function () {
  "use strict";
  var section = document.getElementById("year-2026");
  if (!section || !("IntersectionObserver" in window)) { return; }
  var root = document.documentElement;
  // The page changes colour when the section reaches the middle band of the screen (45% from the top and the bottom are ignored).
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) { root.classList.toggle("is-year", entry.isIntersecting); });
  }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
  io.observe(section);
  // coming back with the Back button: start from the normal colour, the observer will switch it again if needed
  window.addEventListener("pageshow", function (e) { if (e.persisted) { root.classList.remove("is-year"); } });
})();
