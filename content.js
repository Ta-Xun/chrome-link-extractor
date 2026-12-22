(() => {
  function extractLinks() {
    const links = [];
    const seen = new Map();
    for (const element of document.querySelectorAll('a[href], [href][role="button"], [data-href], [data-url], [onclick]')) {
      const address = element.getAttribute('href') ||
        element.getAttribute('data-href') ||
        element.getAttribute('data-url') ||
        readOnclickAddress(element.getAttribute('onclick'));
      const url = normalizeUrl(address);
      if (!url) continue;

      const title = (element.textContent.trim() || url.hostname).slice(0, 100);
      if (!seen.has(url.href)) seen.set(url.href, new Set());
      const titles = seen.get(url.href);
      if (titles.has(title)) continue;

      titles.add(title);
      links.push({ url: url.href, title });
    }
    return links;
  }

  function readOnclickAddress(handler) {
    if (!handler) return null;
    // 只读取简单的字面量地址。
    const assignment = handler.match(/^\s*(?:window\.)?location(?:\.href)?\s*=\s*(["'])(.*?)\1\s*;?\s*$/);
    const open = handler.match(/^\s*(?:window\.)?open\(\s*(["'])(.*?)\1(?:\s*,\s*(["'])[_\w-]+\3)?\s*\)\s*;?\s*$/);
    return assignment?.[2] ?? open?.[2] ?? null;
  }

  function normalizeUrl(address) {
    const value = address?.trim();
    if (!value || value.startsWith('#')) return null;
    try {
      const url = new URL(value, document.baseURI);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
    } catch {
      return null;
    }
  }

  function createElement(tag, { id, className, text } = {}) {
    const element = document.createElement(tag);
    if (id) element.id = id;
    if (className) element.className = className;
    if (text) element.textContent = text;
    if (tag === 'button') element.type = 'button';
    return element;
  }

  function showLinks(links) {
    const host = document.createElement('div');
    host.setAttribute('data-link-extractor', '');
    const root = host.attachShadow({ mode: 'open' });
    const stylesheet = new CSSStyleSheet();
    stylesheet.replaceSync(panelStyles());
    root.adoptedStyleSheets = [stylesheet];

    const panel = createElement('section', { id: 'link-extractor-window' });
    panel.setAttribute('aria-label', '提取的链接');

    const header = createElement('header', { id: 'link-extractor-header' });
    header.append(createElement('div', {
      id: 'link-extractor-title',
      text: `🔗 提取的链接 (${links.length})`
    }));
    const minimize = createElement('button', { className: 'link-extractor-btn', text: '−' });
    minimize.setAttribute('aria-label', '最小化');
    minimize.setAttribute('aria-expanded', 'true');
    const close = createElement('button', { className: 'link-extractor-btn', text: '✕' });
    close.setAttribute('aria-label', '关闭');
    header.append(minimize, close);

    const content = createElement('div', { id: 'link-extractor-content' });
    for (const link of links) {
      content.append(renderLink(link, root));
    }
    const footer = createElement('footer', {
      id: 'link-extractor-footer',
      text: '点击链接打开，或使用复制和新标签页按钮。'
    });
    const resize = createElement('div', { className: 'link-extractor-resize' });
    panel.append(header, content, footer, resize);
    root.append(panel);
    document.documentElement.append(host);

    close.addEventListener('click', () => host.remove());
    minimize.addEventListener('click', () => {
      const minimized = panel.classList.toggle('minimized');
      minimize.textContent = minimized ? '+' : '−';
      minimize.setAttribute('aria-label', minimized ? '还原' : '最小化');
      minimize.setAttribute('aria-expanded', String(!minimized));
    });

    trackPointer(header, (event, bounds) => {
      const x = bounds.left + event.dx;
      const y = bounds.top + event.dy;
      panel.style.left = `${Math.max(0, Math.min(x, innerWidth - bounds.width))}px`;
      panel.style.top = `${Math.max(0, Math.min(y, innerHeight - bounds.height))}px`;
      panel.style.right = 'auto';
    }, panel);

    trackPointer(resize, (event, bounds) => {
      panel.style.left = `${bounds.left}px`;
      panel.style.right = 'auto';
      panel.style.width = `${Math.min(bounds.width + event.dx, innerWidth - bounds.left)}px`;
      panel.style.height = `${Math.min(bounds.height + event.dy, innerHeight - bounds.top)}px`;
    }, panel);
    return host;
  }

  function renderLink(link, root) {
    const item = createElement('div', { className: 'link-item' });
    const address = createElement('a', { className: 'link-url', text: link.url });
    address.href = link.url;
    address.target = '_self';
    address.title = link.url;
    const title = createElement('div', { className: 'link-title', text: link.title });

    const actions = createElement('div', { className: 'link-actions' });
    const copy = createElement('button', { className: 'link-action-btn', text: '📋 复制' });
    copy.addEventListener('click', async () => {
      copy.disabled = true;
      try {
        await copyAddress(link.url, root);
        copy.textContent = '✓ 已复制';
      } catch {
        copy.textContent = '复制失败';
      }
      setTimeout(() => {
        copy.textContent = '📋 复制';
        copy.disabled = false;
      }, 1500);
    });

    const open = createElement('a', { className: 'link-action-btn', text: '🔗 打开' });
    open.href = link.url;
    open.target = '_self';
    const newTab = createElement('a', { className: 'link-action-btn', text: '🆕 新标签页' });
    newTab.href = link.url;
    newTab.target = '_blank';
    newTab.rel = 'noopener noreferrer';
    actions.append(copy, open, newTab);
    item.append(address, title, actions);
    return item;
  }

  async function copyAddress(address, root) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(address);
        return;
      } catch {
        // 继续尝试兼容旧页面的复制方式。
      }
    }
    const input = document.createElement('textarea');
    input.value = address;
    input.readOnly = true;
    input.style.cssText = 'position:fixed;left:-9999px';
    root.append(input);
    try {
      input.select();
      if (!document.execCommand('copy')) throw new Error('Copy failed');
    } finally {
      input.remove();
    }
  }

  function trackPointer(handle, move, panel) {
    let pointer;
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointer || event.target.closest('button')) return;
      pointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        bounds: panel.getBoundingClientRect()
      };
      handle.setPointerCapture(pointer.id);
      event.preventDefault();
    });
    handle.addEventListener('pointermove', event => {
      if (pointer?.id !== event.pointerId) return;
      move({ dx: event.clientX - pointer.x, dy: event.clientY - pointer.y }, pointer.bounds);
    });
    handle.addEventListener('lostpointercapture', () => { pointer = null; });
  }

  function panelStyles() {
    return `
      #link-extractor-window {
        position: fixed;
        top: 20px;
        right: 20px;
        min-width: min(350px, 100vw);
        min-height: min(300px, 100vh);
        max-width: min(800px, 100vw);
        max-height: min(600px, 100vh);
        background: white;
        border-radius: 12px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
        z-index: 999999;
        display: flex;
        flex-direction: column;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        overflow: hidden;
      }

      #link-extractor-header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 15px;
        font-weight: 600;
        cursor: move;
        touch-action: none;
        display: flex;
        justify-content: space-between;
        align-items: center;
        user-select: none;
      }

      #link-extractor-title {
        flex: 1;
        font-size: 14px;
      }

      .link-extractor-btn {
        background: rgba(255, 255, 255, 0.2);
        color: white;
        border: none;
        padding: 5px 10px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        margin-left: 8px;
        transition: all 0.2s;
      }

      .link-extractor-btn:hover {
        background: rgba(255, 255, 255, 0.3);
      }

      .link-extractor-btn:active {
        background: rgba(255, 255, 255, 0.4);
      }

      #link-extractor-content {
        flex: 1;
        overflow-y: auto;
        padding: 15px;
        background: white;
      }

      .link-item {
        margin-bottom: 15px;
        padding: 12px;
        background: #f9f9f9;
        border-radius: 8px;
        border-left: 3px solid #667eea;
        transition: all 0.2s;
        cursor: pointer;
      }

      .link-item:hover {
        background: #f0f3ff;
        box-shadow: 0 2px 8px rgba(102, 126, 234, 0.1);
      }

      .link-url {
        font-size: 12px;
        color: #667eea;
        font-weight: 600;
        word-break: break-all;
        margin-bottom: 6px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .link-title {
        font-size: 12px;
        color: #666;
        word-break: break-word;
      }

      .link-actions {
        display: flex;
        gap: 5px;
        margin-top: 8px;
      }

      .link-action-btn {
        flex: 1;
        padding: 4px 8px;
        font-size: 11px;
        border: 1px solid #ddd;
        background: white;
        color: #333;
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.2s;
      }

      .link-action-btn:hover {
        border-color: #667eea;
        color: #667eea;
        background: #f0f3ff;
      }

      #link-extractor-footer {
        background: #f9f9f9;
        padding: 12px 15px;
        border-top: 1px solid #e0e0e0;
        font-size: 12px;
        color: #666;
        text-align: center;
      }

      .link-extractor-resize {
        position: absolute;
        bottom: 0;
        right: 0;
        width: 20px;
        height: 20px;
        background: linear-gradient(135deg, transparent 0%, #667eea 100%);
        cursor: se-resize;
        touch-action: none;
        border-radius: 0 0 12px 0;
      }

      /* 滚动条样式 */
      #link-extractor-content::-webkit-scrollbar {
        width: 6px;
      }

      #link-extractor-content::-webkit-scrollbar-track {
        background: #f0f0f0;
        border-radius: 10px;
      }

      #link-extractor-content::-webkit-scrollbar-thumb {
        background: #667eea;
        border-radius: 10px;
      }

      #link-extractor-content::-webkit-scrollbar-thumb:hover {
        background: #5568d3;
      }

      :host {
        all: initial;
      }

      #link-extractor-window.minimized {
        height: auto !important;
        min-height: 0;
      }

      .minimized #link-extractor-content,
      .minimized #link-extractor-footer,
      .minimized .link-extractor-resize {
        display: none;
      }

      .link-action-btn {
        text-decoration: none;
        text-align: center;
      }
    `;
  }

  const links = extractLinks();
  globalThis.linkExtractorOverlay?.remove();
  if (links.length) {
    globalThis.linkExtractorOverlay = showLinks(links);
  } else {
    delete globalThis.linkExtractorOverlay;
  }
  return links.length;
})();
