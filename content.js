// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'parse') {
    const data = parsePageElements();
    sendResponse({ data: data });
  }

  if (request.action === 'search') {
    const results = combinedSearch(request.query);
    sendResponse({ results: results });
  }

  if (request.action === 'highlight') {
    highlightElement(request.selector, request.xpath);
    sendResponse({ success: true });
  }

  if (request.action === 'removeHighlight') {
    removeHighlight();
    sendResponse({ success: true });
  }

  return true;
});

// Highlight tracking
let highlightedElement = null;

// Highlight element on page
function highlightElement(selector, xpath) {
  removeHighlight();

  let element = null;

  // Try CSS selector first
  try {
    element = document.querySelector(selector);
  } catch(e) {}

  // Try XPath if selector failed
  if (!element && xpath) {
    try {
      const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
      element = result.singleNodeValue;
    } catch(e) {}
  }

  if (element) {
    element.style.outline = '3px solid #3b82f6';
    element.style.outlineOffset = '2px';
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    highlightedElement = element;
  }
}

// Remove highlight
function removeHighlight() {
  if (highlightedElement) {
    highlightedElement.style.outline = '';
    highlightedElement.style.outlineOffset = '';
    highlightedElement = null;
  }
}

// Combined search with multiple strategies
function combinedSearch(query) {
  if (!query || query.trim() === '') {
    return [];
  }

  const results = [];
  const foundElements = new Set();

  // Strategy 1: CSS Selector
  try {
    const elements = document.querySelectorAll(query);
    elements.forEach(el => {
      if (!foundElements.has(el)) {
        foundElements.add(el);
        results.push({
          element: el,
          method: 'CSS Selector',
          ...extractElementData(el)
        });
      }
    });
  } catch(e) {}

  // Strategy 2: XPath
  try {
    const xpathResult = document.evaluate(query, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    for (let i = 0; i < xpathResult.snapshotLength; i++) {
      const el = xpathResult.snapshotItem(i);
      if (!foundElements.has(el)) {
        foundElements.add(el);
        results.push({
          element: el,
          method: 'XPath',
          ...extractElementData(el)
        });
      }
    }
  } catch(e) {}

  // Strategy 3: Text search
  if (results.length === 0) {
    const allElements = document.querySelectorAll('*');
    allElements.forEach(el => {
      if (el.textContent.toLowerCase().includes(query.toLowerCase())) {
        if (!foundElements.has(el)) {
          foundElements.add(el);
          results.push({
            element: el,
            method: 'Text Search',
            ...extractElementData(el)
          });
        }
      }
    });
  }

  // Strategy 4: Attribute search (fallback)
  if (results.length === 0) {
    const allElements = document.querySelectorAll('*');
    allElements.forEach(el => {
      for (let attr of el.attributes) {
        if (attr.value.toLowerCase().includes(query.toLowerCase())) {
          if (!foundElements.has(el)) {
            foundElements.add(el);
            results.push({
              element: el,
              method: 'Attribute Search',
              matchedAttr: `${attr.name}="${attr.value}"`,
              ...extractElementData(el)
            });
          }
          break;
        }
      }
    });
  }

  return results.slice(0, 100); // Limit to 100 results
}

// Extract element data
function extractElementData(element) {
  return {
    tag: element.tagName.toLowerCase(),
    id: element.id || null,
    classes: element.className ? Array.from(element.classList) : [],
    text: element.textContent.trim().substring(0, 100),
    xpath: getXPath(element),
    selector: getSelector(element),
    html: element.outerHTML
  };
}

// Parse page elements with tree structure
function parsePageElements() {
  const body = document.body;
  if (!body) {
    return null;
  }
  return buildTree(body, 0);
}

// Build tree structure
function buildTree(element, depth) {
  if (!element) {
    return null;
  }

  // Skip script, style, and meta tags
  if (['SCRIPT', 'STYLE', 'META', 'LINK', 'NOSCRIPT', 'HEAD'].includes(element.tagName)) {
    return null;
  }

  try {
    const node = {
      tag: element.tagName.toLowerCase(),
      id: element.id || null,
      classes: element.className ? Array.from(element.classList) : [],
      text: getDirectText(element),
      attributes: getAttributes(element),
      xpath: getXPath(element),
      selector: getSelector(element),
      html: element.outerHTML,
      depth: depth,
      children: []
    };

    // Build children
    Array.from(element.children).forEach(child => {
      const childNode = buildTree(child, depth + 1);
      if (childNode) {
        node.children.push(childNode);
      }
    });

    return node;
  } catch(e) {
    return null;
  }
}

// Get direct text content (not from children)
function getDirectText(element) {
  let text = '';
  for (let node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent;
    }
  }
  return text.trim().substring(0, 100);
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
