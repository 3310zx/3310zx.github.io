/* 3310zx 个人站 · Quantum Paper 交互层
   只做五件事：
   1) 年份
   2) 卡片瀑布的错峰序号（--card-index）
   3) 指腹落纸的墨迹波纹（.md1-ink-wave）
   4) 注解折纸展开（.is-folding）
   5) App Bar 滚动抬升（.is-lifted）与回到顶部 FAB
   刻意不做「卡片放大铺满整屏再跳转」：链接卡片的点击必须立刻导航，
   任何前置动画在慢网下都会把页面卡在一张被放大的纸上。
   全局尊重 prefers-reduced-motion：降级时不加波纹、不做变形。 */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  var FOLD_MS = 320;

  /* ---------- 1. 页脚年份 ---------- */
  function setYear() {
    var el = document.getElementById('year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  /* ---------- 2. 卡片瀑布序号 ---------- */
  function indexCards() {
    if (reduceMotion) return;
    var items = document.querySelectorAll('.card, .plain-list, .post-list');
    Array.prototype.forEach.call(items, function (item, i) {
      item.style.setProperty('--card-index', String(i));
    });
  }

  /* ---------- 3. 墨迹波纹 ---------- */
  function spawnInk(host, x, y) {
    var rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var size = Math.max(rect.width, rect.height) * 2;
    var wave = document.createElement('span');
    wave.className = 'md1-ink-wave';

    var left = (typeof x === 'number' ? x : rect.width / 2) - size / 2;
    var top = (typeof y === 'number' ? y : rect.height / 2) - size / 2;

    wave.style.width = size + 'px';
    wave.style.height = size + 'px';
    wave.style.left = left + 'px';
    wave.style.top = top + 'px';

    host.appendChild(wave);
    window.setTimeout(function () {
      if (wave.parentNode) wave.parentNode.removeChild(wave);
    }, 520);
  }

  function hostOf(target) {
    return target && target.closest
      ? target.closest('.card, .post-item a, .plain-list li')
      : null;
  }

  function bindInk() {
    if (reduceMotion) return;

    document.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      var host = hostOf(e.target);
      if (!host) return;
      var rect = host.getBoundingClientRect();
      spawnInk(host, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: true });

    /* 键盘激活时从中心落墨，保留触感反馈 */
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var host = hostOf(e.target);
      if (!host) return;
      spawnInk(host);
    }, { passive: true });
  }

  /* ---------- 4.5 注解折纸展开 ---------- */
  function bindFold() {
    if (reduceMotion) return;

    document.addEventListener('click', function (e) {
      var sum = e.target.closest ? e.target.closest('.poem-note > summary') : null;
      if (!sum) return;
      var note = sum.parentElement;
      /* 点击时 open 尚未切换：此刻为 false 表示即将展开 */
      if (note.open) return;

      note.classList.remove('is-folding');
      window.requestAnimationFrame(function () {
        note.classList.add('is-folding');
        window.setTimeout(function () {
          note.classList.remove('is-folding');
        }, FOLD_MS + 80);
      });
    });
  }

  /* ---------- 4.6 App Bar 滚动抬升 ---------- */
  /* 停在页顶时 App Bar 与大标题区同属一块主色纸，不投影；
     一旦离开页顶就抬到 6dp，与滚走的内容分层。 */
  function bindAppBar() {
    var bar = document.querySelector('.site-head');
    if (!bar) return;

    var ticking = false;

    function sync() {
      if (window.scrollY > 4) {
        bar.classList.add('is-lifted');
      } else {
        bar.classList.remove('is-lifted');
      }
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(sync);
    }, { passive: true });

    sync();
  }

  /* ---------- 5. 回到顶部 FAB ---------- */
  function bindFab() {
    var fab = document.querySelector('.fab');
    if (!fab) return;

    var ticking = false;

    function sync() {
      if (window.scrollY > 320) {
        fab.classList.add('is-shown');
      } else {
        fab.classList.remove('is-shown');
      }
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(sync);
    }, { passive: true });

    fab.addEventListener('click', function () {
      window.scrollTo({
        top: 0,
        behavior: reduceMotion ? 'auto' : 'smooth'
      });
    });

    sync();
  }

  /* 诗词页目录：宽屏常显侧栏、窄屏折叠；滚动时高亮当前所在的那首 */
  function bindToc() {
    var fold = document.querySelector('.toc-fold');
    if (!fold) return;
    var wide = window.matchMedia('(min-width:900px)');
    var list = fold.querySelector('.toc-list');

    function syncFold() { fold.open = wide.matches; }
    syncFold();
    if (wide.addEventListener) wide.addEventListener('change', syncFold);

    if (list) {
      list.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a') : null;
        if (a && !wide.matches) fold.open = false;
      });
    }

    var links = [].slice.call(document.querySelectorAll('.toc-list a[href^="#"]')).map(function (a) {
      var href = a.getAttribute('href');
      var el = document.getElementById(decodeURIComponent(href.slice(1)));
      return el ? { a: a, el: el } : null;
    }).filter(Boolean);
    if (!links.length) return;

    var current = null, ticking = false;
    function syncCurrent() {
      ticking = false;
      var bar = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bar-h'), 10) || 56;
      var line = window.scrollY + bar + 72;
      var active = links[0];
      for (var i = 0; i < links.length; i++) {
        if (links[i].el.getBoundingClientRect().top + window.scrollY <= line) active = links[i];
        else break;
      }
      if (active === current) return;
      if (current) {
        current.a.classList.remove('is-current');
        current.a.removeAttribute('aria-current');
      }
      current = active;
      current.a.classList.add('is-current');
      current.a.setAttribute('aria-current', 'true');
      var box = fold.parentElement;
      if (wide.matches && box && box.scrollHeight > box.clientHeight + 4) {
        var r = current.a.getBoundingClientRect(), rb = box.getBoundingClientRect();
        if (r.top < rb.top + 8) box.scrollTop -= (rb.top + 8 - r.top);
        else if (r.bottom > rb.bottom - 8) box.scrollTop += (r.bottom - rb.bottom + 8);
      }
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(syncCurrent);
    }, { passive: true });
    window.addEventListener('resize', syncCurrent);
    syncCurrent();
  }

  setYear();
  indexCards();
  bindInk();
  bindFold();
  bindAppBar();
  bindFab();
  bindToc();
})();
