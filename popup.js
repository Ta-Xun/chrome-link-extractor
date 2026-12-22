const extractBtn = document.getElementById('extractBtn');
const statusEl = document.getElementById('status');

function setStatus(kind, message) {
  statusEl.className = `status ${kind}`;
  statusEl.textContent = message;
}

extractBtn.addEventListener('click', async () => {
  extractBtn.disabled = true;
  setStatus('info', '正在提取链接…');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) {
      setStatus('error', '找不到当前标签页。');
      return;
    }
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
    if (!Number.isInteger(result?.result)) {
      setStatus('error', '未能获取提取结果，请重试。');
      return;
    }
    if (result.result === 0) {
      setStatus('info', '没有找到可打开的 HTTP 或 HTTPS 链接。');
      return;
    }
    setStatus('success', `成功提取 ${result.result} 个链接`);
    setTimeout(() => window.close(), 750);
  } catch {
    setStatus('error', '此页面无法提取链接，请在普通网页上重试。');
  } finally {
    extractBtn.disabled = false;
  }
});
