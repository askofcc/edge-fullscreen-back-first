// ==UserScript==
// @name         全屏右键：返回优先
// @namespace    https://github.com/askofcc/edge-fullscreen-back-first
// @version      1.4.0
// @description  全屏时空白处右键：返回放第一，「退出全屏」挪到底，减少误触
// @author       askofcc
// @match        *://*/*
// @match        <all_urls>
// @run-at       document-start
// @grant        none
// @downloadURL  https://raw.githubusercontent.com/askofcc/edge-fullscreen-back-first/main/edge-fullscreen-back-first.user.js
// @updateURL    https://raw.githubusercontent.com/askofcc/edge-fullscreen-back-first/main/edge-fullscreen-back-first.user.js
// ==/UserScript==

(() => {
  'use strict';

  if (window.top !== window.self) return;
  if (window.__fsBackFirstInstalled) return;
  window.__fsBackFirstInstalled = true;

  const MENU_ID = 'fs-back-first-menu';
  const ACTION_ATTR = 'data-fs-action';
  let menu = null;
  let suppressNativeUntil = 0;
  let armedAction = null;
  let armedAt = 0;

  function isBrowserLikeFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) return true;
    try {
      if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
    } catch (_) {}
    return Math.abs(window.outerWidth - screen.width) <= 2 &&
           Math.abs(window.outerHeight - screen.height) <= 2;
  }

  function isEditable(t) {
    if (!(t instanceof Element)) return false;
    if (t instanceof HTMLElement && t.isContentEditable) return true;
    return !!t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  }

  function hasSelection() {
    const s = window.getSelection();
    return !!(s && String(s).length);
  }

  // 对齐浏览器原生：只有「页面空白菜单」才会把退出全屏置顶
  function isBlankPageContext(target) {
    if (!(target instanceof Element)) return true;
    if (hasSelection()) return false;
    if (isEditable(target)) return false;
    if (target.closest('a[href]')) return false;
    if (target.closest('img, video, audio, canvas, svg, picture, source')) return false;
    return true;
  }

  function hide() {
    if (menu) menu.remove();
    menu = null;
    armedAction = null;
    armedAt = 0;
  }

  // 必须同步调用；导航 API 有时“调用成功但不走”，所以多路兜底
  function goBack() {
    const targets = [window, window.top, window.parent].filter(Boolean);
    for (const w of targets) {
      try {
        if (w.navigation && typeof w.navigation.back === 'function' && w.navigation.canGoBack) {
          w.navigation.back();
          return true;
        }
      } catch (_) {}
    }
    for (const w of targets) {
      try {
        w.history.go(-1);
        return true;
      } catch (_) {}
      try {
        w.history.back();
        return true;
      } catch (_) {}
    }
    // 最后一招：用 referrer（仅跨站直达时有效）
    try {
      if (document.referrer) {
        location.assign(document.referrer);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function goForward() {
    const targets = [window, window.top, window.parent].filter(Boolean);
    for (const w of targets) {
      try {
        if (w.navigation && typeof w.navigation.forward === 'function' && w.navigation.canGoForward) {
          w.navigation.forward();
          return true;
        }
      } catch (_) {}
    }
    for (const w of targets) {
      try {
        w.history.go(1);
        return true;
      } catch (_) {}
      try {
        w.history.forward();
        return true;
      } catch (_) {}
    }
    return false;
  }

  function reloadPage() {
    const targets = [window, window.top].filter(Boolean);
    for (const w of targets) {
      try {
        w.location.reload();
        return true;
      } catch (_) {}
      try {
        w.location.href = w.location.href;
        return true;
      } catch (_) {}
    }
    return false;
  }

  function exitFullscreenBestEffort() {
    const el = document.fullscreenElement || document.webkitFullscreenElement;
    if (el) {
      const fn = document.exitFullscreen || document.webkitExitFullscreen;
      if (fn) {
        try { fn.call(document); return true; } catch (_) {}
      }
    }
    // 浏览器窗口全屏：油猴权限有限，Esc 不一定总能退
    try {
      const opts = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
      window.dispatchEvent(new KeyboardEvent('keydown', opts));
      document.dispatchEvent(new KeyboardEvent('keydown', opts));
    } catch (_) {}
    return false;
  }

  const ACTIONS = {
    back: goBack,
    forward: goForward,
    reload: reloadPage,
    exit: exitFullscreenBestEffort
  };

  function runAction(name) {
    const fn = ACTIONS[name];
    if (!fn) return false;
    try {
      return !!fn();
    } catch (err) {
      console.warn('[全屏右键] action failed', name, err);
      return false;
    }
  }

  function eventPath(e) {
    try {
      if (typeof e.composedPath === 'function') {
        const p = e.composedPath();
        if (p && p.length) return p;
      }
    } catch (_) {}
    const out = [];
    let n = e.target;
    while (n) {
      out.push(n);
      n = n.parentNode;
    }
    return out;
  }

  function findActionEl(e) {
    if (!menu) return null;
    for (const node of eventPath(e)) {
      if (!(node instanceof Element)) continue;
      if (!menu.contains(node)) continue;
      const hit = node.closest('[' + ACTION_ATTR + ']');
      if (hit && menu.contains(hit)) return hit;
    }
    return null;
  }

  // 关键：在 window 捕获阶段处理菜单点击。
  // 很多站点（YouTube）会在 document 捕获阶段 stopPropagation，
  // 按钮自己的 listener 根本收不到事件。
  function onMenuPointer(e) {
    if (!menu) return;
    // 只响应主键
    if (e.button != null && e.button !== 0) return;

    const actionEl = findActionEl(e);
    if (!actionEl) {
      // 点在菜单空白处：吞掉，避免关掉后落到页面
      const onMenu = eventPath(e).some((n) => n === menu || (n instanceof Node && menu.contains(n)));
      if (onMenu) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      }
      return;
    }

    const action = actionEl.getAttribute(ACTION_ATTR);
    if (!action || actionEl.hasAttribute('disabled')) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

    // pointerdown/mousedown 先武装；click/pointerup 再执行一次兜底
    // 有些环境合成点击不走完整 pointer 序列
    if (e.type === 'pointerdown' || e.type === 'mousedown') {
      armedAction = action;
      armedAt = Date.now();
      runAction(action);
      // 不立刻 hide：等 click 完成，避免某些站点丢手势
      setTimeout(() => hide(), 0);
      return;
    }

    if (e.type === 'pointerup' || e.type === 'click') {
      const same = armedAction === action && Date.now() - armedAt < 800;
      if (!same) runAction(action);
      hide();
      return;
    }
  }

  function mkItem(label, shortcut, enabled, action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute(ACTION_ATTR, action);
    if (!enabled) btn.setAttribute('disabled', 'true');
    btn.style.cssText = 'display:flex;justify-content:space-between;align-items:center;width:100%;gap:16px;border:0;border-radius:7px;background:transparent;color:inherit;text-align:left;padding:8px 10px;font:inherit;cursor:default;pointer-events:auto;';
    if (!enabled) btn.style.opacity = '.4';
    const left = document.createElement('span');
    left.textContent = label;
    left.style.pointerEvents = 'none';
    btn.appendChild(left);
    if (shortcut) {
      const right = document.createElement('span');
      right.textContent = shortcut;
      right.style.cssText = 'opacity:.45;font-size:12px;pointer-events:none;';
      btn.appendChild(right);
    }
    // 再挂一层直连监听，防止 window 捕获链被奇怪页面搞坏
    const direct = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
      if (!enabled) return;
      armedAction = action;
      armedAt = Date.now();
      runAction(action);
      setTimeout(() => hide(), 0);
    };
    btn.addEventListener('pointerdown', direct);
    btn.addEventListener('click', direct);
    return btn;
  }

  function mkSep() {
    const d = document.createElement('div');
    d.style.cssText = 'height:1px;margin:5px 6px;background:rgba(0,0,0,.1);';
    try {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        d.style.background = 'rgba(255,255,255,.12)';
      }
    } catch (_) {}
    return d;
  }

  function show(x, y) {
    hide();

    menu = document.createElement('div');
    menu.id = MENU_ID;
    const dark = (() => {
      try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (_) { return false; }
    })();
    menu.style.cssText = [
      'position:fixed',
      'z-index:2147483647',
      'min-width:180px',
      'padding:6px',
      `border:1px solid ${dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)'}`,
      'border-radius:10px',
      `background:${dark ? 'rgba(36,36,36,.98)' : 'rgba(250,250,250,.98)'}`,
      `color:${dark ? '#f3f3f3' : '#1f1f1f'}`,
      'box-shadow:0 10px 28px rgba(0,0,0,.18)',
      'font:13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'user-select:none',
      'pointer-events:auto'
    ].join(';');

    // 核心：返回第一，退出全屏垫底
    // 不根据 history.length 禁用返回：SPA 里这个值不可靠
    menu.appendChild(mkItem('返回', '⌘[', true, 'back'));
    menu.appendChild(mkItem('前进', '⌘]', true, 'forward'));
    menu.appendChild(mkItem('重新加载', '⌘R', true, 'reload'));
    menu.appendChild(mkSep());
    menu.appendChild(mkItem('退出全屏', 'Esc', true, 'exit'));

    (document.documentElement || document.body).appendChild(menu);

    const pad = 8;
    const r = menu.getBoundingClientRect();
    let left = x;
    let top = y;
    if (left + r.width > innerWidth - pad) left = Math.max(pad, innerWidth - r.width - pad);
    if (top + r.height > innerHeight - pad) top = Math.max(pad, innerHeight - r.height - pad);
    menu.style.left = Math.max(pad, left) + 'px';
    menu.style.top = Math.max(pad, top) + 'px';
  }

  window.addEventListener('contextmenu', (e) => {
    if (Date.now() < suppressNativeUntil) {
      e.preventDefault();
      return;
    }
    if (!isBrowserLikeFullscreen()) return;
    if (!isBlankPageContext(e.target)) return;

    if (e.target instanceof Element && e.target.closest('#' + MENU_ID)) {
      e.preventDefault();
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
    suppressNativeUntil = Date.now() + 300;
    show(e.clientX, e.clientY);
  }, true);

  // 捕获阶段：比站点脚本更早接到菜单点击
  window.addEventListener('pointerdown', onMenuPointer, true);
  window.addEventListener('mousedown', onMenuPointer, true);
  window.addEventListener('pointerup', onMenuPointer, true);
  window.addEventListener('click', onMenuPointer, true);

  // 点菜单外部才关闭
  window.addEventListener('pointerdown', (e) => {
    if (!menu) return;
    const onMenu = eventPath(e).some((n) => n === menu || (n instanceof Node && menu.contains(n)));
    if (onMenu) return;
    hide();
  }, true);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  }, true);
  window.addEventListener('blur', hide, true);
  window.addEventListener('scroll', hide, true);
  document.addEventListener('fullscreenchange', hide, true);
  document.addEventListener('webkitfullscreenchange', hide, true);
})();
