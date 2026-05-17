// popup.js - 弹出窗口的逻辑

document.getElementById('extractBtn').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // 向content script发送提取命令
    chrome.tabs.sendMessage(tab.id, { action: 'extractLinks' }, (response) => {
      const statusEl = document.getElementById('status');
      
      if (chrome.runtime.lastError) {
        statusEl.className = 'status error';
        statusEl.textContent = '⚠️ 无法在此页面提取链接';
        return;
      }
      
      if (response && response.success) {
        statusEl.className = 'status success';
        statusEl.textContent = `✅ 成功提取 ${response.count} 个链接`;
      } else {
        statusEl.className = 'status error';
        statusEl.textContent = '❌ 提取失败，请重试';
      }
      
      // 3秒后自动关闭
      setTimeout(() => {
        window.close();
      }, 1500);
    });
  } catch (error) {
    const statusEl = document.getElementById('status');
    statusEl.className = 'status error';
    statusEl.textContent = '⚠️ 出错：' + error.message;
  }
});
