/* Liquid UI bridge v1.40.31: respects the locally selected Liquid Glass preference. */
(() => {
  'use strict';
  const glassSelector = [
    '.glass-card', '.glass-panel', '.window', '.desktop-topline', '.taskbar',
    '.start-menu', '.dialog-card', '.toast', '.context-menu', '.modal',
    '.settings-note', '.provider-card', '.chat-row', '.settings-card',
    '.people-chat-head', '.people-composer', '.composer', '.auth-card',
    '.sidebar', '.top', '.card', '.wallpaper-device-card'
  ].join(',');
  const buttonSelector = [
    'button.primary', 'button.secondary', 'button.start-button', 'button.task-item',
    'button.tab', 'button.theme-swatch', 'button.people-tab', 'button.music-tab',
    'button.code-tab', 'button.game-card', 'button.gift-choice', 'button.coin-tap',
    'button.chatitem', 'button.new', 'button.logout', 'button.mobilemenu',
    'button.logout-menu', 'button[aria-label]', 'button[data-open]',
    '.window-controls button', '.dialog-actions button', '.pages-update-reload',
    '.pages-update-dismiss', '.chat-row-actions button', '.people-composer button',
    '.composer button', '.window-header button', '.media-viewer-close',
    '.chat-image-remove', '.gift-picker-close'
  ].join(',');
  const smallSelector = [
    '.window-controls button', '.dialog-actions button', '.pages-update-dismiss',
    '.chat-row-actions button', '.people-composer button', '.composer button',
    '.window-header button', '.media-viewer-close', '.chat-image-remove',
    '.gift-picker-close'
  ].join(',');
  const enabled = () => document.documentElement.dataset.liquidGlass === 'on';
  function backdrop() {
    if (!document.body) return;
    const image = document.getElementById('siteWallpaperImage');
    if (image) {
      document.body.dataset.glassSource = '#siteWallpaperImage';
      document.documentElement.style.setProperty('--site-wallpaper-image', `url("${image.currentSrc || image.src}")`);
      return;
    }
    document.body.dataset.glassSource = '#liquidGlassBackdrop';
    let canvas = document.getElementById('liquidGlassBackdrop');
    if (!canvas) {
      canvas = document.createElement('canvas'); canvas.id = 'liquidGlassBackdrop';
      canvas.setAttribute('aria-hidden', 'true'); canvas.tabIndex = -1;
      document.body.insertBefore(canvas, document.body.firstChild);
    }
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(window.innerWidth * dpr));
      const h = Math.max(1, Math.round(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const ctx = canvas.getContext('2d', { alpha: true }); if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const width = window.innerWidth, height = window.innerHeight;
      ctx.clearRect(0, 0, width, height);
      const glow = (x, y, radius, color) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, color); g.addColorStop(1, 'rgba(10,18,32,0)');
        ctx.fillStyle = g; ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
      };
      glow(width*.18, height*.12, Math.max(width,height)*.54, 'rgba(84,166,235,.20)');
      glow(width*.82, height*.72, Math.max(width,height)*.48, 'rgba(136,114,235,.18)');
      glow(width*.48, height*.98, Math.max(width,height)*.36, 'rgba(108,218,218,.13)');
    };
    draw();
    if (!canvas.dataset.resizeBound) {
      canvas.dataset.resizeBound = '1'; let pending = false;
      window.addEventListener('resize', () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; draw(); }); }, { passive: true });
    }
  }
  function visit(el) {
    if (!(el instanceof Element)) return;
    if (el.matches(glassSelector)) {
      if (enabled()) {
        if (!el.hasAttribute('data-glass')) el.setAttribute('data-glass', 'panel');
      } else if (el.hasAttribute('data-glass')) {
        try { window.LiquidGlass?.glass?.remove?.(el); } catch (_) {}
        el.removeAttribute('data-glass');
      }
    }
    if (el.matches(buttonSelector) && !el.classList.contains('no-apple-button')) {
      if (enabled()) {
        el.classList.add('apple-button');
        if (el.matches(smallSelector)) el.classList.add('small');
      } else {
        el.classList.remove('apple-button');
      }
    }
  }
  function enhance(root) {
    if (!root) return;
    visit(root); root.querySelectorAll?.(glassSelector + ',' + buttonSelector).forEach(visit);
  }
  function syncMode() {
    if (enabled()) enhance(document);
    else document.querySelectorAll('[data-glass]').forEach(el => {
      try { window.LiquidGlass?.glass?.remove?.(el); } catch (_) {}
      el.removeAttribute('data-glass');
    });
  }
  backdrop(); enhance(document);
  window.addEventListener('liquid-glass-change', syncMode);
  if (document.body && !window.__liquidUiObserver) {
    window.__liquidUiObserver = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) enhance(node);
    });
    window.__liquidUiObserver.observe(document.body, { childList: true, subtree: true });
  }
})();
