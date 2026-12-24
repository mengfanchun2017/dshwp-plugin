/* dsh.aiagt.dev — 新手起步页的小交互。CSP friendly：只有外部脚本，无内联样式/事件；不引用外部资源。 */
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

  /* ── beginner progress (three checkboxes, saved in localStorage) ── */
  var storageKey = 'dsh-getting-started-v1';
  var stepInputs = doc.querySelectorAll('input[data-step]');
  var progressTrack = doc.querySelector('.progress-track');
  var progressLabel = doc.querySelector('[data-progress-label]');
  var progressNote = doc.querySelector('[data-progress-note]');
  var pathCard = doc.querySelector('.path-card');
  var doneSteps = new Set();

  try {
    var stored = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) {
      stored.forEach(function (v) {
        var n = String(v);
        if (n === '1' || n === '2' || n === '3') doneSteps.add(n);
      });
    }
  } catch (err) {
    // localStorage may be unavailable in private / file contexts; progress just won't persist.
  }

  var updateProgressUI = function () {
    var count = doneSteps.size;
    Array.prototype.forEach.call(stepInputs, function (input) {
      input.checked = doneSteps.has(input.getAttribute('data-step'));
    });
    if (progressTrack) {
      progressTrack.setAttribute('data-progress', String(count));
      progressTrack.setAttribute('aria-valuenow', String(count));
    }
    if (progressLabel) progressLabel.textContent = '我的进度：' + count + ' / 3';
    if (progressNote) {
      progressNote.textContent = count === 3
        ? '三步完成，去发第一条消息吧'
        : (count === 0 ? '做完一步就打个勾' : '还差 ' + (3 - count) + ' 步，继续');
    }
    Array.prototype.forEach.call(doc.querySelectorAll('[data-path-step]'), function (item) {
      item.classList.toggle('is-done', doneSteps.has(item.getAttribute('data-path-step')));
    });
    if (pathCard) pathCard.classList.toggle('complete', count === 3);
  };

  var persistProgress = function () {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(Array.from(doneSteps)));
    } catch (err) {
      // ignore write failures (storage disabled)
    }
  };

  Array.prototype.forEach.call(stepInputs, function (input) {
    input.addEventListener('change', function () {
      var n = input.getAttribute('data-step');
      if (input.checked) doneSteps.add(n);
      else doneSteps.delete(n);
      persistProgress();
      updateProgressUI();
    });
  });
  updateProgressUI();

  /* ── sticky header state and active nav link ── */
  var nav = doc.querySelector('.nav');
  var navItems = doc.querySelectorAll('.nav-links a[data-nav]');
  var tracked = [];
  Array.prototype.forEach.call(navItems, function (link) {
    var section = doc.getElementById(link.getAttribute('data-nav'));
    if (section) tracked.push({ id: link.getAttribute('data-nav'), section: section });
  });

  var updateScrollState = function () {
    var y = window.scrollY || 0;
    if (nav) {
      if (y > 8) nav.classList.add('scrolled');
      else nav.classList.remove('scrolled');
    }
    var current = '';
    for (var i = 0; i < tracked.length; i += 1) {
      if (tracked[i].section.getBoundingClientRect().top <= 140) current = tracked[i].id;
    }
    Array.prototype.forEach.call(navItems, function (link) {
      link.classList.toggle('is-active', link.getAttribute('data-nav') === current);
    });
  };

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      updateScrollState();
      ticking = false;
    });
  }, { passive: true });
  window.addEventListener('resize', updateScrollState);
  updateScrollState();
})();