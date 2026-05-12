// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'parse') {
    const data = parsePageElements();
    sendResponse({ data: data });
  }
  return true;
});

// Parse page elements
function parsePageElements() {
  const elements = document.querySelectorAll('*');
  const parsed = [];

  elements.forEach((element, index) => {
    // Skip script, style, and meta tags
    if (['SCRIPT', 'STYLE', 'META', 'LINK', 'NOSCRIPT'].includes(element.tagName)) {
      return;
    }

    try {
      const data = {
        index: index,
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        classes: element.className ? Array.from(element.classList) : [],
        text: element.textContent.trim().substring(0, 200),
        attributes: getAttributes(element),
        xpath: getXPath(element),
        selector: getSelector(element)
      };

      parsed.push(data);
    } catch (error) {
      console.error('Error parsing element:', error);
    }
  });

  return parsed;
}

// Get element attributes
function getAttributes(element) {
  const attrs = {};
  for (let attr of element.attributes) {
    attrs[attr.name] = attr.value;
  }
  return attrs;
}

// Generate XPath
function getXPath(element) {
  if (!element || !element.parentNode) {
    return '';
  }

  if (element.id) {
    return `//*[@id="${element.id}"]`;
  }

  if (element === document.body) {
    return '/html/body';
  }

  if (element === document.documentElement) {
    return '/html';
  }

  let ix = 0;
  const siblings = element.parentNode.childNodes;

  for (let i = 0; i < siblings.length; i++) {
    const sibling = siblings[i];
    if (sibling === element) {
      const parentPath = getXPath(element.parentNode);
      return parentPath + '/' + element.tagName.toLowerCase() + '[' + (ix + 1) + ']';
    }
    if (sibling.nodeType === 1 && sibling.tagName === element.tagName) {
      ix++;
    }
  }

  return '';
}

// Generate CSS selector
function getSelector(element) {
  if (!element) {
    return '';
  }

  if (element.id) {
    return `#${element.id}`;
  }

  const path = [];
  while (element && element.nodeType === Node.ELEMENT_NODE) {
    let selector = element.nodeName.toLowerCase();
    if (element.id) {
      selector += `#${element.id}`;
      path.unshift(selector);
      break;
    }
    path.unshift(selector);
    element = element.parentNode;
  }

  return path.join(' > ');
}
