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

(function () {
  'use strict';

  var sections = Array.prototype.slice.call(
    document.querySelectorAll('section.poem-block[id]')
  );
  if (!sections.length) return;

  // 仅窄屏启用：宽屏交给站点原顶栏与侧栏目录
  var narrowMQ = window.matchMedia('(max-width:560px)');
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  function prefersReduced() {
    return reduceMQ.matches;
  }

  // 标记 JS 可用，CSS 据此隐藏移动端内联目录（渐进增强）
  document.documentElement.classList.add('md1-js');

  /* ---------------- 1. 取诗名 ---------------- */
  function titleOf(sec) {
    var h = sec.querySelector('.poem-title, h2, h3');
    var t = h ? (h.textContent || '').trim() : '';
    return t || sec.id;
  }
  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  var poems = sections.map(function (sec, i) {
    return { id: sec.id, title: titleOf(sec), index: i + 1, el: sec };
  });

  /* ---------------- 2. 注入结构 ---------------- */
  var bar = document.createElement('header');
  bar.id = 'md1-sticky-header';
  bar.className = 'md1-sticky-bar';
  bar.innerHTML =
    '<div class="md1-sticky-inner">' +
      '<a class="md1-bar-back" href="../" aria-label="返回诗词列表">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
          '<path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>' +
        '</svg>' +
      '</a>' +
      '<span id="md1-current-poem" class="md1-sticky-title" role="status" aria-live="polite"></span>' +
      '<button type="button" id="md1-open-toc-btn" class="md1-toc-trigger" aria-haspopup="dialog" aria-expanded="false">目录</button>' +
    '</div>' +
    '<div class="md1-progress-track" aria-hidden="true">' +
      '<div id="md1-progress-fill" class="md1-progress-fill"></div>' +
    '</div>';

  var backdrop = document.createElement('div');
  backdrop.id = 'md1-toc-backdrop';
  backdrop.className = 'md1-backdrop';
  backdrop.hidden = true;

  var sheet = document.createElement('aside');
  sheet.id = 'md1-toc-sheet';
  sheet.className = 'md1-bottom-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'md1-sheet-heading');
  sheet.hidden = true;
  sheet.innerHTML =
    '<div class="md1-sheet-top" id="md1-sheet-top">' +
      '<div class="md1-sheet-handle" aria-hidden="true"></div>' +
      '<div class="md1-sheet-bar">' +
        '<h2 id="md1-sheet-heading" class="md1-sheet-title">目录' +
          '<span class="md1-sheet-count">共 ' + poems.length + ' 首</span>' +
        '</h2>' +
        '<button type="button" id="md1-close-toc-btn" class="md1-close-btn" aria-label="关闭目录">关闭</button>' +
      '</div>' +
    '</div>' +
    '<nav id="md1-toc-list" class="md1-toc-list" aria-label="诗歌列表"></nav>';

  var frag = document.createDocumentFragment();
  frag.appendChild(bar);
  frag.appendChild(backdrop);
  frag.appendChild(sheet);
  document.body.appendChild(frag);

  var titleEl = bar.querySelector('#md1-current-poem');
  var fillEl = bar.querySelector('#md1-progress-fill');
  var openBtn = bar.querySelector('#md1-open-toc-btn');
  var closeBtn = sheet.querySelector('#md1-close-toc-btn');
  var listEl = sheet.querySelector('#md1-toc-list');
  var topEl = sheet.querySelector('#md1-sheet-top');

  // 目录条目
  poems.forEach(function (p) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'md1-toc-item';
    btn.setAttribute('data-target', p.id);
    btn.innerHTML =
      '<span class="md1-toc-index">' + pad2(p.index) + '</span>' +
      '<span class="md1-toc-label"></span>';
    btn.querySelector('.md1-toc-label').textContent = p.title;
    btn.addEventListener('click', function () {
      closeSheet(function () {
        goTo(p.id);
      });
    });
    listEl.appendChild(btn);
  });
  var items = Array.prototype.slice.call(listEl.querySelectorAll('.md1-toc-item'));

  /* ---------------- 3. 吸顶条显隐 + 进度 + 当前诗 ---------------- */
  var enterY = 0;
  var currentIndex = -1;

  function measure() {
    var hero = document.querySelector('.hero');
    var anchor = hero ? hero : poems[0].el;
    var rect = anchor.getBoundingClientRect();
    var bottom = rect.top + (window.pageYOffset || 0) + rect.height;
    enterY = Math.max(0, bottom - 16);
  }

  function renderTitle(index) {
    var p = poems[index];
    if (!p) return;
    titleEl.innerHTML = '';
    var i = document.createElement('span');
    i.className = 'md1-title-index';
    i.textContent = pad2(p.index) + '/' + pad2(poems.length);
    titleEl.appendChild(i);
    titleEl.appendChild(document.createTextNode(p.title));
    bar.setAttribute('aria-label', '当前诗：' + p.title);
  }

  function setCurrent(index) {
    if (index === currentIndex) return;
    currentIndex = index;
    renderTitle(index);
    items.forEach(function (el, i) {
      if (i === index) {
        el.setAttribute('aria-current', 'true');
      } else {
        el.removeAttribute('aria-current');
      }
    });
  }

  var ticking = false;
  function update() {
    if (!narrowMQ.matches) {
      bar.classList.remove('is-visible');
      fillEl.style.width = '0%';
      return;
    }
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var docH = document.documentElement.scrollHeight;
    var max = Math.max(1, docH - window.innerHeight);
    var p = Math.min(1, Math.max(0, y / max));
    fillEl.style.width = (p * 100).toFixed(2) + '%';

    if (y > enterY) {
      bar.classList.add('is-visible');
    } else {
      bar.classList.remove('is-visible');
    }

    var barH = bar.offsetHeight || 50;
    var threshold = barH + 12;
    var idx = 0;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top <= threshold) {
        idx = i;
      } else {
        break;
      }
    }
    setCurrent(idx);
  }

  function onNarrowChange() {
    if (!narrowMQ.matches && isOpen) closeSheet();
    measure();
    update();
  }
  if (narrowMQ.addEventListener) {
    narrowMQ.addEventListener('change', onNarrowChange);
  } else if (narrowMQ.addListener) {
    narrowMQ.addListener(onNarrowChange);
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      update();
    });
  }

  /* ---------------- 4. 抽屉开合 ---------------- */
  var isOpen = false;
  var lastFocus = null;
  var hideTimer = null;

  function focusables() {
    return Array.prototype.filter.call(
      sheet.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      function (el) {
        return !el.disabled && el.offsetParent !== null;
      }
    );
  }

  function openSheet() {
    if (isOpen || !narrowMQ.matches) return;
    isOpen = true;
    window.clearTimeout(hideTimer);
    lastFocus = document.activeElement;

    backdrop.hidden = false;
    sheet.hidden = false;
    // 强制一次布局，保证 transition 生效
    void sheet.offsetHeight;
    window.requestAnimationFrame(function () {
      backdrop.classList.add('is-open');
      sheet.classList.add('is-open');
    });

    document.documentElement.classList.add('md1-sheet-open');
    openBtn.setAttribute('aria-expanded', 'true');
    syncCurrentIntoList();
    document.addEventListener('keydown', onKeydown, true);

    var target =
      items[currentIndex] && items[currentIndex].offsetParent !== null
        ? items[currentIndex]
        : items[0];
    if (target) {
      try {
        target.focus({ preventScroll: true });
      } catch (err) {
        target.focus();
      }
      target.scrollIntoView({ block: 'center' });
    }
  }

  function closeSheet(done) {
    if (!isOpen) {
      if (typeof done === 'function') done();
      return;
    }
    isOpen = false;
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    sheet.style.transform = '';
    document.documentElement.classList.remove('md1-sheet-open');
    openBtn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', onKeydown, true);

    var wait = prefersReduced() ? 0 : 260;
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(function () {
      backdrop.hidden = true;
      sheet.hidden = true;
    }, wait);

    if (lastFocus && typeof lastFocus.focus === 'function') {
      try {
        lastFocus.focus({ preventScroll: true });
      } catch (err) {
        lastFocus.focus();
      }
    }
    if (typeof done === 'function') window.setTimeout(done, prefersReduced() ? 0 : 40);
  }

  function syncCurrentIntoList() {
    if (currentIndex < 0) return;
    var el = items[currentIndex];
    if (el) el.scrollIntoView({ block: 'center' });
  }

  /* 焦点陷阱 + Esc 关闭 */
  function onKeydown(e) {
    if (e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      closeSheet();
      openBtn.focus();
      return;
    }
    if (e.key !== 'Tab') return;
    var f = focusables();
    if (!f.length) return;
    var first = f[0];
    var last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---------------- 5. 目录跳转（补偿吸顶条高度） ---------------- */
  function goTo(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var barH = bar.offsetHeight || 0;
    var top =
      el.getBoundingClientRect().top +
      (window.pageYOffset || document.documentElement.scrollTop || 0) -
      (barH + 8);
    window.scrollTo({
      top: Math.max(0, top),
      behavior: prefersReduced() ? 'auto' : 'smooth'
    });
    if (history && history.replaceState) {
      history.replaceState(null, '', '#' + id);
    }
  }

  /* 站内原有锚点（内联目录 / 摘要链接）也走同一套偏移逻辑 */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.length < 2) return;
    var id = decodeURIComponent(href.slice(1));
    if (!document.getElementById(id)) return;
    if (!a.closest('.poems-toc') && !a.closest('.md1-toc-list')) return;
    e.preventDefault();
    goTo(id);
  });

  /* ---------------- 6. 下拉手势关闭 ---------------- */
  var drag = { active: false, startY: 0, startT: 0, dy: 0, pointerId: null };

  function sheetHeight() {
    return sheet.offsetHeight || 1;
  }

  function onPointerDown(e) {
    if (!isOpen) return;
    if (e.target.closest('button, a')) return; // 按钮自身点击不触发拖拽
    drag.active = true;
    drag.startY = e.clientY;
    drag.startT = e.timeStamp || Date.now();
    drag.dy = 0;
    drag.pointerId = e.pointerId;
    sheet.classList.add('is-dragging');
    if (topEl.setPointerCapture) {
      try {
        topEl.setPointerCapture(e.pointerId);
      } catch (err) {}
    }
  }

  function onPointerMove(e) {
    if (!drag.active) return;
    var dy = e.clientY - drag.startY;
    if (dy < 0) dy = dy / 3; // 上推给一点阻尼，不真正拉起
    drag.dy = dy;
    sheet.style.transform = 'translateY(' + Math.max(0, dy) + 'px)';
    if (e.cancelable) e.preventDefault();
  }

  function onPointerUp(e) {
    if (!drag.active) return;
    drag.active = false;
    sheet.classList.remove('is-dragging');
    var delta = Math.max(0, drag.dy);
    var dt = Math.max(1, (e.timeStamp || Date.now()) - drag.startT);
    var velocity = delta / dt;
    if (delta > sheetHeight() * 0.25 || velocity > 0.6) {
      sheet.style.transform = '';
      closeSheet();
    } else {
      sheet.style.transform = '';
    }
  }

  /* ---------------- 7. 触感水波 ---------------- */
  function attachRipple(el) {
    el.addEventListener('pointerdown', function (e) {
      if (prefersReduced()) return;
      var rect = el.getBoundingClientRect();
      var size = Math.max(rect.width, rect.height) * 2;
      var span = document.createElement('span');
      span.className = 'md1-ripple';
      span.style.width = span.style.height = size + 'px';
      span.style.left = (e.clientX - rect.left - size / 2) + 'px';
      span.style.top = (e.clientY - rect.top - size / 2) + 'px';
      el.appendChild(span);
      window.setTimeout(function () {
        if (span.parentNode) span.parentNode.removeChild(span);
      }, 460);
    });
  }
  [openBtn, closeBtn].concat(items).forEach(attachRipple);

  /* ---------------- 8. 事件绑定 ---------------- */
  openBtn.addEventListener('click', openSheet);
  closeBtn.addEventListener('click', function () {
    closeSheet();
    openBtn.focus();
  });
  backdrop.addEventListener('click', function () {
    closeSheet();
    openBtn.focus();
  });
  topEl.addEventListener('pointerdown', onPointerDown);
  topEl.addEventListener('pointermove', onPointerMove);
  topEl.addEventListener('pointerup', onPointerUp);
  topEl.addEventListener('pointercancel', onPointerUp);

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () {
    measure();
    update();
  });
  window.addEventListener('load', function () {
    measure();
    update();
  });

  measure();
  update();
})();
