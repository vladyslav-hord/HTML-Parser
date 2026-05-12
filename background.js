// Background service worker
chrome.runtime.onInstalled.addListener(() => {
  console.log('HTML Parser Pro installed');
});

// Handle messages from content script or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveData') {
    // Store parsed data
    chrome.storage.local.set({ parsedData: request.data }, () => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (request.action === 'getData') {
    // Retrieve parsed data
    chrome.storage.local.get(['parsedData'], (result) => {
      sendResponse({ data: result.parsedData || [] });
    });
    return true;
  }
});
