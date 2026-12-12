/* menu.js — the sidebar menu and the header's scrolled state, used by every page.
   It builds the menu itself, so the list of links lives HERE and only here:
   to add or rename a page, edit the MENU list below and every page updates. */
(function () {
  "use strict";

  /* ---- The links (edit here) ---- */
  var MENU = [
    { label: "Home",         href: "index.html" },
    { label: "About me",     href: "about.html" },
    { label: "Case studies", children: [
        { label: "LoanMatcha", href: "case-studies.html#loanmatcha" },
        { label: "SEL",        href: "case-studies.html#sel" },
        { label: "Santi",      href: "case-studies.html#santi" }
    ] },
    { label: "Services",     href: "services.html" },
    { label: "Get in touch", href: "contact.html" }
  ];

  var openBtn = document.querySelector(".menu-btn");
  if (!openBtn) { return; }

  var NS = "http://www.w3.org/2000/svg";
  var page = (window.location.pathname.split("/").pop() || "index.html");
  var root = document.documentElement;
  var lastFocus = null;

  /* ---- Header: html.is-scrolled fades in the glass bar and its line (see Header in base.css) ---- */
  function markScrolled() { root.classList.toggle("is-scrolled", window.scrollY > 4); }
  window.addEventListener("scroll", markScrolled, { passive: true });
  markScrolled();
  var xTimer = 0;

  /* ---- Build the menu ---- */
  var menu = document.createElement("div");
  menu.className = "menu";
  menu.id = "site-menu";
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-label", "Menu");

  var scrim = document.createElement("div");
  scrim.className = "menu__scrim";

  var panel = document.createElement("div");
  panel.className = "menu__panel";

  /* the X: a second copy of the hamburger that sits exactly over the real one and turns into an X.
     It lives outside the panel, so it does not slide in with it. */
  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "menu__x";
  closeBtn.setAttribute("aria-label", "Close menu");
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="bar-1" x="3" y="5" width="18" height="2"/><rect class="bar-2" x="3" y="11" width="18" height="2"/><rect class="bar-3" x="3" y="17" width="18" height="2"/></svg>';

  var mark = document.createElement("img");
  mark.className = "menu__mark";
  mark.src = "assets/images/markuss-mark.svg";
  mark.alt = "";
  mark.width = 138; mark.height = 162;

  var nav = document.createElement("nav");
  nav.className = "menu__nav";
  nav.setAttribute("aria-label", "Main");
  var list = document.createElement("ul");
  list.className = "menu__list";

  function link(item, extra) {
    var a = document.createElement("a");
    a.className = "menu__link" + (extra ? " " + extra : "");
    a.href = item.href;
    a.textContent = item.label;
    if (item.href.split("#")[0] === page) { a.setAttribute("aria-current", "page"); }
    return a;
  }

  MENU.forEach(function (item, i) {
    var li = document.createElement("li");
    if (!item.children) {
      li.appendChild(link(item));
    } else {
      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "menu__toggle";
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-controls", "menu-sub-" + i);
      toggle.appendChild(document.createTextNode(item.label));
      var chev = document.createElementNS(NS, "svg");
      chev.setAttribute("class", "menu__chevron");
      chev.setAttribute("viewBox", "0 0 16 16");
      chev.setAttribute("aria-hidden", "true");
      var pth = document.createElementNS(NS, "path");
      pth.setAttribute("d", "M3 6l5 5 5-5");
      chev.appendChild(pth);
      toggle.appendChild(chev);

      var sub = document.createElement("div");
      sub.className = "menu__sub";
      sub.id = "menu-sub-" + i;
      var ul = document.createElement("ul");
      item.children.forEach(function (child) {
        var cli = document.createElement("li");
        cli.appendChild(link(child));
        ul.appendChild(cli);
      });
      sub.appendChild(ul);

      toggle.addEventListener("click", function () {
        var open = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        sub.classList.toggle("is-open", open);
      });
      li.appendChild(toggle);
      li.appendChild(sub);
    }
    list.appendChild(li);
  });

  nav.appendChild(list);
  panel.appendChild(mark);
  panel.appendChild(nav);
  menu.appendChild(scrim);
  menu.appendChild(panel);
  menu.appendChild(closeBtn);
  document.body.appendChild(menu);

  /* ---- Open and close ---- */
  var others = [];
  function setBackgroundInert(on) {
    if (on) {
      others = Array.prototype.filter.call(document.body.children, function (el) {
        return el !== menu && el.tagName !== "SCRIPT";
      });
      others.forEach(function (el) { el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true"); });
    } else {
      others.forEach(function (el) { el.removeAttribute("inert"); el.removeAttribute("aria-hidden"); });
      others = [];
    }
  }

  function openMenu() {
    if (menu.classList.contains("is-open")) { return; }
    lastFocus = document.activeElement;
    window.clearTimeout(xTimer);
    root.classList.add("menu-x");                // hides the real hamburger; the X copy takes its place
    menu.classList.add("is-open");
    root.classList.add("menu-open");
    openBtn.setAttribute("aria-expanded", "true");
    setBackgroundInert(true);
    window.setTimeout(function () { closeBtn.focus(); }, 30);
  }

  function closeMenu(skipFocus) {
    if (!menu.classList.contains("is-open")) { return; }
    menu.classList.remove("is-open");
    root.classList.remove("menu-open");
    openBtn.setAttribute("aria-expanded", "false");
    setBackgroundInert(false);
    // the X turns back into a hamburger first, then the real button comes back
    window.clearTimeout(xTimer);
    xTimer = window.setTimeout(function () {
      root.classList.remove("menu-x");
      if (!skipFocus) { (lastFocus || openBtn).focus(); }
    }, skipFocus ? 0 : 400);
  }

  openBtn.addEventListener("click", openMenu);
  closeBtn.addEventListener("click", function () { closeMenu(); });
  scrim.addEventListener("click", function () { closeMenu(); });
  menu.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a") : null;
    if (a) { closeMenu(true); }                 // moving to another page (or another case study tab)
  });

  document.addEventListener("keydown", function (e) {
    if (!menu.classList.contains("is-open")) { return; }
    if (e.key === "Escape") { e.preventDefault(); closeMenu(); return; }
    if (e.key === "Tab") {                      // keep the keyboard inside the menu
      var items = Array.prototype.filter.call(
        menu.querySelectorAll("a, button"),
        function (el) { return el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden"; }
      );
      if (!items.length) { return; }
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* coming back with the browser's Back button should never show an open menu */
  window.addEventListener("pageshow", function () { closeMenu(true); });
})();
