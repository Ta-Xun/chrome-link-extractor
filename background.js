// background.js - Service Worker (Manifest V3)

console.log('[Link Extractor] Service Worker started');

// 监听来自content script的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'openNewTab') {
    // 在新标签页打开链接
    chrome.tabs.create({ url: request.url });
    sendResponse({ success: true });
  }
});

// 扩展安装/更新事件
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('[Link Extractor] 扩展已安装');
  } else if (details.reason === 'update') {
    console.log('[Link Extractor] 扩展已更新');
  }
});

console.log('[Link Extractor] Service Worker 初始化完成');
