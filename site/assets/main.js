/* dshplugin.aiagt.dev — small, dependency-free interactions. CSP friendly (external file only). */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  root.classList.add('js');

  /* ── mobile navigation ── */
  var navToggle = doc.getElementById('navToggle');
  var navLinks = doc.getElementById('navLinks');
  if (navToggle && navLinks) {
    var setNavOpen = function (open) {
      navLinks.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    };
    navToggle.addEventListener('click', function () {
      setNavOpen(!navLinks.classList.contains('is-open'));
    });
    navLinks.addEventListener('click', function (event) {
      if (event.target && event.target.closest && event.target.closest('a')) setNavOpen(false);
    });
    doc.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && navLinks.classList.contains('is-open')) {
        setNavOpen(false);
        navToggle.focus();
      }
    });
  }

  /* ── header shadow once scrolled ── */
  var nav = doc.querySelector('.nav');
  var onScroll = function () {
    if (!nav) return;
    if (window.scrollY > 8) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ── copy buttons ── */
  var fallbackSelect = function (target) {
    try {
      var selection = window.getSelection ? window.getSelection() : null;
      if (!selection) return false;
      var range = doc.createRange();
      range.selectNodeContents(target);
      selection.removeAllRanges();
      selection.addRange(range);
      return true;
    } catch (err) {
      return false;
    }
  };

  var restoreLabelLater = function (btn) {
    window.setTimeout(function () {
      btn.classList.remove('copied', 'failed');
      var label = btn.querySelector('span');
      if (label) label.textContent = btn.dataset.label || '复制';
      btn.setAttribute('aria-live', 'off');
    }, 2200);
  };

  var copyButtons = doc.querySelectorAll('[data-copy]');
  Array.prototype.forEach.call(copyButtons, function (btn) {
    var label = btn.querySelector('span');
    if (label) btn.dataset.label = label.textContent;
    btn.addEventListener('click', function () {
      var selector = btn.getAttribute('data-copy');
      var target = selector ? doc.querySelector(selector) : null;
      if (!target) {
        btn.classList.add('failed');
        if (label) label.textContent = '找不到要复制的内容';
        restoreLabelLater(btn);
        return;
      }
      var text = target.textContent.trim();
      var done = function (ok) {
        btn.classList.remove('copied', 'failed');
        if (ok) {
          btn.classList.add('copied');
          if (label) label.textContent = '已复制';
        } else {
          btn.classList.add('failed');
          var selected = fallbackSelect(target);
          if (label) label.textContent = selected ? '已选中，请按 Ctrl+C' : '复制失败，请手动选择';
        }
        btn.setAttribute('aria-live', 'polite');
        restoreLabelLater(btn);
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
  });

  /* ── plugin filters ── */
  var filterButtons = doc.querySelectorAll('.filter-chip');
  var cards = doc.querySelectorAll('.plugin-card');
  var filterStatus = doc.getElementById('filterStatus');
  var applyFilter = function (filter) {
    var visible = 0;
    Array.prototype.forEach.call(cards, function (card) {
      var tags = (card.getAttribute('data-tags') || '').split(/\s+/);
      var show = filter === 'all' || tags.indexOf(filter) !== -1;
      card.hidden = !show;
      if (show) visible += 1;
    });
    Array.prototype.forEach.call(filterButtons, function (button) {
      var active = button.getAttribute('data-filter') === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (filterStatus) filterStatus.textContent = '显示 ' + visible + ' 个插件';
  };
  Array.prototype.forEach.call(filterButtons, function (button) {
    button.addEventListener('click', function () {
      applyFilter(button.getAttribute('data-filter') || 'all');
    });
  });

  /* ── reveal on scroll (content stays readable without JS / with reduced motion) ── */
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealItems = doc.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reducedMotion) {
    Array.prototype.forEach.call(revealItems, function (item) { item.classList.add('in'); });
  } else {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.05 });
    Array.prototype.forEach.call(revealItems, function (item) { observer.observe(item); });
    // Anything already above the fold (hero section) is not .reveal; if filters hide/reveal cards, reveal state stays.
  }
})();