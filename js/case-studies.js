/* =====================================================
   case-studies.js — switches between the three tabs
   (LoanMatcha, SEL, Santi). Each tab has its own link:
   case-studies.html#loanmatcha  /  #sel  /  #santi
   ===================================================== */
(function () {
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.cs-tab'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.cs-panel'));
  var titles = { loanmatcha: 'LoanMatcha', sel: 'SEL', santi: 'Santi' };
  var current = null;

  /* Phone dropdown (replaces the tabs under 768px) */
  var selBtn = document.querySelector('.cs-select__btn');
  var selList = document.querySelector('.cs-select__list');
  var selLabel = document.querySelector('.cs-select__label');
  var selLinks = Array.prototype.slice.call(document.querySelectorAll('.cs-select__list a'));
  function setSelect(open) {
    if (!selBtn) { return; }
    selBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    selList.classList.toggle('is-open', open);
  }
  if (selBtn) {
    selBtn.addEventListener('click', function (e) { e.stopPropagation(); setSelect(!selList.classList.contains('is-open')); });
    selList.addEventListener('click', function () { setSelect(false); });   // picking one closes it
    document.addEventListener('click', function () { setSelect(false); });  // tapping anywhere else closes it
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && selList.classList.contains('is-open')) { setSelect(false); selBtn.focus(); }
    });
  }

  function show(name) {
    if (!titles[name]) { name = 'loanmatcha'; }   // unknown or empty link → first tab

    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-tab') === name;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.setAttribute('tabindex', on ? '0' : '-1');
    });
    var switched = current !== null && current !== name;   // false on first load
    panels.forEach(function (panel) {
      var on = panel.id === 'panel-' + name;
      if (switched) { panel.classList.toggle('is-entering', on); }   // starts the soft fade
      panel.hidden = !on;
    });

    if (selLabel) { selLabel.textContent = titles[name]; }
    selLinks.forEach(function (a) { a.setAttribute('aria-current', a.getAttribute('data-select') === name ? 'true' : 'false'); });

    document.title = titles[name] + ' — Case studies — Markuss Javier';
    if (switched) { window.scrollTo(0, 0); }   // new tab starts at the top
    if (switched && window.revealTitle) { window.revealTitle(document.querySelector('#panel-' + name + ' [data-reveal]')); }   // title comes into focus again
    current = name;
  }

  function fromHash() { show(window.location.hash.replace('#', '')); }

  /* Keyboard: Left and Right arrows switch tabs, Home and End jump to the
     first or last one, and Space or Enter opens the selected one */
  tabs.forEach(function (tab, i) {
    tab.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) { return; }   // leave browser shortcuts alone
      var next = null;
      if (e.key === 'ArrowRight') { next = (i + 1) % tabs.length; }
      else if (e.key === 'ArrowLeft') { next = (i - 1 + tabs.length) % tabs.length; }
      else if (e.key === 'Home') { next = 0; }
      else if (e.key === 'End') { next = tabs.length - 1; }
      else if (e.key === ' ') { next = i; }
      if (next === null) { return; }
      e.preventDefault();                       // stops the page from scrolling
      tabs[next].focus();
      window.location.hash = tabs[next].getAttribute('data-tab');
    });
  });

  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
