// content.js - 内容脚本，提取链接并创建悬浮窗

console.log('[Link Extractor] Content script loaded');

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractLinks') {
    const links = extractAllLinks();
    
    if (links.length > 0) {
      createFloatingWindow(links);
      sendResponse({ success: true, count: links.length });
    } else {
      sendResponse({ success: false, error: '未找到链接' });
    }
  }
});

// 提取页面上所有可点击的链接
function extractAllLinks() {
  const links = [];
  const seen = new Set(); // 用来去重
  
  // 策略1: 提取<a>标签
  const aElements = document.querySelectorAll('a[href]');
  for (const element of aElements) {
    const href = element.getAttribute('href');
    const text = element.textContent.trim();
    
    // 过滤有效链接
    if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      const fullUrl = normalizeUrl(href);
      const displayText = text || getHostname(fullUrl);
      const key = `${fullUrl}|${displayText}`;
      
      if (!seen.has(key)) {
        links.push({
          url: fullUrl,
          title: displayText.substring(0, 100), // 限制长度
          type: 'link'
        });
        seen.add(key);
      }
    }
  }
  
  // 策略2: 提取按钮元素（如果有onclick或data-href）
  const buttons = document.querySelectorAll('button[onclick], button[data-href], [role="button"][href]');
  for (const element of buttons) {
    let href = element.getAttribute('data-href') || element.getAttribute('href');
    
    if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      const text = element.textContent.trim();
      const fullUrl = normalizeUrl(href);
      const displayText = text || getHostname(fullUrl);
      const key = `${fullUrl}|${displayText}`;
      
      if (!seen.has(key)) {
        links.push({
          url: fullUrl,
          title: displayText.substring(0, 100),
          type: 'button'
        });
        seen.add(key);
      }
    }
  }
  
  // 策略3: 提取其他可能有href或onclick的元素
  const clickables = document.querySelectorAll('[data-url], [onclick*="http"], span[data-href]');
  for (const element of clickables) {
    let href = element.getAttribute('data-url') || element.getAttribute('data-href');
    
    if (href && !href.startsWith('#')) {
      const text = element.textContent.trim();
      const fullUrl = normalizeUrl(href);
      const displayText = text || getHostname(fullUrl);
      const key = `${fullUrl}|${displayText}`;
      
      if (!seen.has(key)) {
        links.push({
          url: fullUrl,
          title: displayText.substring(0, 100),
          type: 'element'
        });
        seen.add(key);
      }
    }
  }
  
  console.log('[Link Extractor] 提取到链接数:', links.length);
  return links;
}

// 规范化URL
function normalizeUrl(url) {
  try {
    // 如果是相对URL，转换为绝对URL
    if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('//')) {
      return new URL(url, window.location.href).href;
    }
    // 验证URL
    new URL(url);
    return url;
  } catch (e) {
    return url;
  }
}

// 从URL获取主机名
function getHostname(url) {
  try {
    return new URL(url).hostname;
  } catch (e) {
    return url.substring(0, 50);
  }
}

// 创建可拖动和拉伸的悬浮窗
function createFloatingWindow(links) {
  // 移除已存在的窗口
  const existingWindow = document.getElementById('link-extractor-window');
  if (existingWindow) {
    existingWindow.remove();
  }
  
  // 创建样式
  const style = document.createElement('style');
  style.id = 'link-extractor-styles';
  style.textContent = `
    #link-extractor-window {
      position: fixed;
      top: 20px;
      right: 20px;
      min-width: 350px;
      min-height: 300px;
      max-width: 800px;
      max-height: 600px;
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
  `;
  document.head.appendChild(style);
  
  // 创建窗口HTML
  const windowHTML = `
    <div id="link-extractor-window">
      <div id="link-extractor-header">
        <div id="link-extractor-title">🔗 提取的链接 (${links.length})</div>
        <div>
          <button class="link-extractor-btn" id="link-extractor-minimize">−</button>
          <button class="link-extractor-btn" id="link-extractor-close">✕</button>
        </div>
      </div>
      <div id="link-extractor-content"></div>
      <div id="link-extractor-footer">提示: 点击链接进入，或使用复制/新标签页按钮</div>
      <div class="link-extractor-resize" id="link-extractor-resize"></div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('afterbegin', windowHTML);
  
  const window = document.getElementById('link-extractor-window');
  const header = document.getElementById('link-extractor-header');
  const content = document.getElementById('link-extractor-content');
  const closeBtn = document.getElementById('link-extractor-close');
  const minimizeBtn = document.getElementById('link-extractor-minimize');
  const resizeHandle = document.getElementById('link-extractor-resize');
  
  // 填充链接内容
  links.forEach((link, index) => {
    const linkElement = document.createElement('div');
    linkElement.className = 'link-item';
    linkElement.innerHTML = `
      <div class="link-url">
        <span title="${link.url}">${link.url}</span>
      </div>
      <div class="link-title">${escapeHtml(link.title)}</div>
      <div class="link-actions">
        <button class="link-action-btn copy-btn" data-url="${link.url}">📋 复制</button>
        <button class="link-action-btn open-btn" data-url="${link.url}">🔗 打开</button>
        <button class="link-action-btn new-tab-btn" data-url="${link.url}">🆕 新标签页</button>
      </div>
    `;
    content.appendChild(linkElement);
  });
  
  // 关闭按钮
  closeBtn.addEventListener('click', () => {
    window.remove();
    style.remove();
  });
  
  // 最小化按钮
  let isMinimized = false;
  minimizeBtn.addEventListener('click', () => {
    isMinimized = !isMinimized;
    if (isMinimized) {
      content.style.display = 'none';
      resizeHandle.style.display = 'none';
      document.getElementById('link-extractor-footer').style.display = 'none';
      minimizeBtn.textContent = '+';
    } else {
      content.style.display = 'block';
      resizeHandle.style.display = 'block';
      document.getElementById('link-extractor-footer').style.display = 'block';
      minimizeBtn.textContent = '−';
    }
  });
  
  // 复制链接
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const url = btn.dataset.url;
      navigator.clipboard.writeText(url).then(() => {
        const originalText = btn.textContent;
        btn.textContent = '✓ 已复制';
        setTimeout(() => {
          btn.textContent = originalText;
        }, 1500);
      });
    });
  });
  
  // 打开链接
  document.querySelectorAll('.open-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const url = btn.dataset.url;
      window.location.href = url;
    });
  });
  
  // 新标签页打开
  document.querySelectorAll('.new-tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const url = btn.dataset.url;
      chrome.runtime.sendMessage({ 
        action: 'openNewTab', 
        url: url 
      });
    });
  });
  
  // 拖动功能
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;
  
  header.addEventListener('mousedown', (e) => {
    isDragging = true;
    offsetX = e.clientX - window.offsetLeft;
    offsetY = e.clientY - window.offsetTop;
    header.style.cursor = 'grabbing';
  });
  
  document.addEventListener('mousemove', (e) => {
    if (isDragging) {
      window.style.left = (e.clientX - offsetX) + 'px';
      window.style.top = (e.clientY - offsetY) + 'px';
      window.style.right = 'auto';
      window.style.bottom = 'auto';
    }
  });
  
  document.addEventListener('mouseup', () => {
    isDragging = false;
    header.style.cursor = 'move';
  });
  
  // 拉伸功能
  let isResizing = false;
  let startX = 0;
  let startY = 0;
  let startWidth = 0;
  let startHeight = 0;
  
  resizeHandle.addEventListener('mousedown', (e) => {
    isResizing = true;
    startX = e.clientX;
    startY = e.clientY;
    startWidth = window.offsetWidth;
    startHeight = window.offsetHeight;
    e.preventDefault();
  });
  
  document.addEventListener('mousemove', (e) => {
    if (isResizing) {
      const newWidth = startWidth + (e.clientX - startX);
      const newHeight = startHeight + (e.clientY - startY);
      
      // 限制最小和最大尺寸
      if (newWidth >= 300) window.style.width = newWidth + 'px';
      if (newHeight >= 200) window.style.height = newHeight + 'px';
    }
  });
  
  document.addEventListener('mouseup', () => {
    isResizing = false;
  });
  
  console.log('[Link Extractor] 浮动窗口已创建');
}

// 转义HTML字符
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
