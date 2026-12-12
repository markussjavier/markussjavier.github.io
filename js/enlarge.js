/* =====================================================
   enlarge.js — tap or click a small picture to see it bigger
   (services.html: Prints and Tattoo Flashes)

   Turn it on with <img data-enlarge="group-name">. Pictures with the
   same name share one Previous / Next loop. Prints also have
   data-zoom="..." : the artwork file to show when enlarged, with
   data-zoom-size="width x height".
   ===================================================== */
(function () {
  "use strict";
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) { return; }  // very old browser: leave pictures as they are

  var pictures = Array.prototype.slice.call(document.querySelectorAll("img[data-enlarge]"));
  if (!pictures.length) { return; }
  var MAX_W = 605;       // widest a picture opens, in screen pixels

  /* ---------- Build the dark overlay (once) ---------- */
  var view = document.createElement("dialog");
  view.className = "zoom";
  view.setAttribute("aria-label", "Enlarged picture");
  view.innerHTML =
    '<div class="zoom__layout">' +
      '<div class="zoom__top">' +
        '<button type="button" class="zoom__btn zoom__close">Close</button>' +
      '</div>' +
      '<div class="zoom__stage"><div class="zoom__frame"><img class="zoom__img" alt=""></div></div>' +
      '<div class="zoom__bottom">' +
        '<button type="button" class="zoom__btn zoom__prev">Previous</button>' +
        '<p class="zoom__count" aria-live="polite"></p>' +
        '<button type="button" class="zoom__btn zoom__next">Next</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(view);

  var frame = view.querySelector(".zoom__frame");
  var picture = view.querySelector(".zoom__img");
  var count = view.querySelector(".zoom__count");
  var bottomBar = view.querySelector(".zoom__bottom");
  var group = null;      // what we opened: { items, buttons }
  var index = 0;         // which picture in that group is showing
  var returnY = 0;       // page position to go back to

  function render() {
    var item = group.items[index];
    var size = item.size();        // { ratio, maxW }
    frame.style.setProperty("--screen-ratio", size.ratio);
    frame.style.setProperty("--max-w", size.maxW + "px");
    picture.src = item.src;
    picture.alt = item.name;
    count.textContent = (index + 1) + " of " + group.items.length;
    bottomBar.hidden = group.items.length < 2;
  }

  function step(by) {                                        // wraps around: last → first and first → last
    if (group.items.length < 2) { return; }
    index = (index + by + group.items.length) % group.items.length;
    render();
  }

  function open(g, i) {
    group = g; index = i; returnY = window.scrollY;
    render();
    document.documentElement.classList.add("zoom-open");     // stops the page behind from scrolling
    view.showModal();
    view.querySelector(".zoom__close").focus();
  }

  view.addEventListener("close", function () {               // runs for Close, Esc and the dark background
    document.documentElement.classList.remove("zoom-open");
    if (!group) { return; }
    window.scrollTo({ top: returnY, behavior: "instant" });
    group.buttons[index].focus({ preventScroll: true });     // back to the picture you were last looking at
    group = null;
  });

  view.querySelector(".zoom__close").addEventListener("click", function () { view.close(); });
  view.querySelector(".zoom__prev").addEventListener("click", function () { step(-1); });
  view.querySelector(".zoom__next").addEventListener("click", function () { step(1); });

  // a click on the dark area around the picture also closes it
  view.addEventListener("click", function (e) {
    if (e.target === view || /zoom__(layout|top|stage|bottom)\b/.test(e.target.className)) { view.close(); }
  });

  view.addEventListener("keydown", function (e) {            // Esc is handled by the browser
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  });

  /* ---------- Wrap each small picture in a button ---------- */
  var sets = {};
  pictures.forEach(function (img) {
    var key = img.getAttribute("data-enlarge");
    if (!sets[key]) { sets[key] = []; }
    sets[key].push(img);
  });
  Object.keys(sets).forEach(function (key) {
    var g = { items: [], buttons: [] };
    sets[key].forEach(function (img, i) {
      var name = (img.getAttribute("data-zoom-name") || img.alt) + " " + (i + 1) + " of " + sets[key].length;
      var own = (img.getAttribute("data-zoom-size") || "").split("x");   // size of the data-zoom file
      g.items.push({
        src: img.getAttribute("data-zoom") || img.getAttribute("src"), name: name,
        size: function () {
          var w = +own[0] || img.naturalWidth || +img.getAttribute("width");
          var h = +own[1] || img.naturalHeight || +img.getAttribute("height");
          // never wider than the file itself, so it stays sharp; bigger files grow automatically
          return { ratio: w / h, maxW: Math.min(w, MAX_W) };
        }
      });
      var button = document.createElement("button");
      button.type = "button";
      button.className = "zoom-thumb";
      button.setAttribute("aria-label", "Enlarge: " + name);
      button.setAttribute("aria-haspopup", "dialog");
      button.addEventListener("click", function () { open(g, i); });
      g.buttons.push(button);
      img.parentNode.insertBefore(button, img);
      button.appendChild(img);
    });
  });
})();
