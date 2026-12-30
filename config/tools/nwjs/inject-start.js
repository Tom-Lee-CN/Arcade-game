/**
 * NW.js 注入脚本（inject_js_start，在 DOM 构建之前执行）
 * 对齐 Phaser-Nw-Framework 的防白屏方案：
 * 1. 立即设置深黑背景，避免窗口显示前/页面加载时出现白色闪烁
 * 2. 页面加载完成后显示窗口（配合 manifest window.show=false）
 */
console.log('[inject-start] NW.js 注入脚本已执行');

/* 立即设置文档根元素内联背景色（比 CSS 选择器更早生效） */
if (document.documentElement) {
  document.documentElement.style.backgroundColor = '#0d0d0d';
}

/* 注入深黑背景 CSS（覆盖 html/body） */
var style = document.createElement('style');
style.textContent = 'html,body{background:#0d0d0d!important;}';
if (document.documentElement) {
  document.documentElement.appendChild(style);
}

/* 页面加载完成后显示窗口（window.show=false 时窗口初始隐藏，加载完深黑背景就绪后再显示） */
window.addEventListener('load', function () {
  try {
    if (typeof nw !== 'undefined' && nw.Window) {
      nw.Window.get().show();
    }
  } catch (e) {
    console.warn('[inject-start] 显示窗口失败:', e.message);
  }
});
