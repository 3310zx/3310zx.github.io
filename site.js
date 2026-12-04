/* 3310zx 个人站 · 轻量脚本（无依赖） */
(function () {
  'use strict';

  /* 页脚年份：取本机当前年份，避免手工逐年改 */
  var y = document.getElementById('year');
  if (y) {
    y.textContent = String(new Date().getFullYear());
  }
})();
