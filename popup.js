// State
let parsedData = null;
let currentView = 'tree';

// Theme toggle
const themeToggle = document.getElementById('themeToggle');
themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('light');
  const isLight = document.body.classList.contains('light');
  themeToggle.innerHTML = isLight ? '&#9788;' : '&#9790;';
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
});

// Load saved theme
if (localStorage.getItem('theme') === 'light') {
  document.body.classList.add('light');
  themeToggle.innerHTML = '&#9788;';
}

// View toggle
document.getElementById('treeViewBtn').addEventListener('click', () => {
  currentView = 'tree';
  document.getElementById('treeView').style.display = 'block';
  document.getElementById('listView').style.display = 'none';
  document.getElementById('treeViewBtn').classList.add('active');
  document.getElementById('listViewBtn').classList.remove('active');
});

document.getElementById('listViewBtn').addEventListener('click', () => {
  currentView = 'list';
  document.getElementById('treeView').style.display = 'none';
  document.getElementById('listView').style.display = 'block';
  document.getElementById('listViewBtn').classList.add('active');
  document.getElementById('treeViewBtn').classList.remove('active');
  if (parsedData) {
    displayListView(flattenTree(parsedData));
  }
});

// Parse button
document.getElementById('parseBtn').addEventListener('click', async () => {
  const statusText = document.getElementById('statusText');
  statusText.textContent = 'Parsing...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.tabs.sendMessage(tab.id, { action: 'parse' }, (response) => {
      if (chrome.runtime.lastError) {
        statusText.textContent = 'Error: ' + chrome.runtime.lastError.message;
        return;
      }

      if (response && response.data) {
        parsedData = response.data;
        displayTreeView(parsedData);
        const count = countNodes(parsedData);
        statusText.textContent = 'Parsed successfully';
        document.getElementById('elementCount').textContent = `${count} elements`;
      }
    });
  } catch (error) {
    statusText.textContent = 'Error: ' + error.message;
  }
});

// Search functionality
document.getElementById('searchBtn').addEventListener('click', performSearch);
document.getElementById('searchInput').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    performSearch();
  }
});

async function performSearch() {
  const query = document.getElementById('searchInput').value.trim();
  if (!query) return;

  const statusText = document.getElementById('statusText');
  statusText.textContent = 'Searching...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.tabs.sendMessage(tab.id, { action: 'search', query: query }, (response) => {
      if (chrome.runtime.lastError) {
        statusText.textContent = 'Search error: ' + chrome.runtime.lastError.message;
        return;
      }

      if (response && response.results) {
        displaySearchResults(response.results);
        statusText.textContent = `Found ${response.results.length} results`;
      }
    });
  } catch (error) {
    statusText.textContent = 'Search error: ' + error.message;
  }
}

// Display search results
function displaySearchResults(results) {
  const listView = document.getElementById('listView');
  listView.innerHTML = '';

  if (results.length === 0) {
    listView.innerHTML = '<p class="placeholder">No results found</p>';
    return;
  }

  results.forEach((item, index) => {
    const div = document.createElement('div');
    div.className = 'element-item';

    const tag = document.createElement('div');
    tag.className = 'element-tag';
    tag.innerHTML = `<${item.tag}> <span class="search-method">${item.method}</span>`;

    const details = document.createElement('div');
    details.className = 'element-details';
    details.textContent = item.text.substring(0, 60) + (item.text.length > 60 ? '...' : '');

    if (item.matchedAttr) {
      const attr = document.createElement('div');
      attr.className = 'element-attr';
      attr.textContent = item.matchedAttr;
      div.appendChild(attr);
    }

    div.appendChild(tag);
    div.appendChild(details);

    // Hover to highlight
    div.addEventListener('mouseenter', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.tabs.sendMessage(tab.id, {
        action: 'highlight',
        selector: item.selector,
        xpath: item.xpath
      });
    });

    div.addEventListener('mouseleave', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.tabs.sendMessage(tab.id, { action: 'removeHighlight' });
    });

    // Click to show details
    div.addEventListener('click', () => {
      document.querySelectorAll('.element-item.selected').forEach(el => el.classList.remove('selected'));
      div.classList.add('selected');
      showElementDetails(item);
    });

    listView.appendChild(div);
  });

  // Switch to list view
  currentView = 'list';
  document.getElementById('treeView').style.display = 'none';
  document.getElementById('listView').style.display = 'block';
  document.getElementById('listViewBtn').classList.add('active');
  document.getElementById('treeViewBtn').classList.remove('active');
}

// Display tree view
function displayTreeView(node) {
  const treeView = document.getElementById('treeView');
  treeView.innerHTML = '';

  if (!node) {
    treeView.innerHTML = '<p class="placeholder">No data</p>';
    return;
  }

  const tree = renderTreeNode(node, 0);
  treeView.appendChild(tree);
}

// Render tree node
function renderTreeNode(node, depth) {
  const container = document.createElement('div');
  container.className = 'tree-node';

  const item = document.createElement('div');
  item.className = 'tree-item';
  item.style.paddingLeft = `${depth * 20 + 8}px`;

  // Toggle button
  if (node.children && node.children.length > 0) {
    const toggle = document.createElement('span');
    toggle.className = 'tree-toggle';
    toggle.textContent = '▶';
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const children = container.querySelector('.tree-children');
      if (children) {
        children.classList.toggle('expanded');
        toggle.textContent = children.classList.contains('expanded') ? '▼' : '▶';
      }
    });
    item.appendChild(toggle);
  } else {
    const spacer = document.createElement('span');
    spacer.style.width = '16px';
    spacer.style.display = 'inline-block';
    item.appendChild(spacer);
  }

  // Tag name
  const tag = document.createElement('span');
  tag.className = 'tree-tag';
  tag.textContent = `<${node.tag}>`;
  item.appendChild(tag);

  // ID
  if (node.id) {
    const id = document.createElement('span');
    id.className = 'tree-id';
    id.textContent = `#${node.id}`;
    item.appendChild(id);
  }

  // Classes
  if (node.classes && node.classes.length > 0) {
    const cls = document.createElement('span');
    cls.className = 'tree-class';
    cls.textContent = `.${node.classes.join('.')}`;
    item.appendChild(cls);
  }

  // Hover to highlight
  item.addEventListener('mouseenter', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, {
      action: 'highlight',
      selector: node.selector,
      xpath: node.xpath
    });
  });

  item.addEventListener('mouseleave', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { action: 'removeHighlight' });
  });

  // Click to show details
  item.addEventListener('click', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.tree-item.selected').forEach(el => el.classList.remove('selected'));
    item.classList.add('selected');
    showElementDetails(node);
  });

  container.appendChild(item);

  // Children
  if (node.children && node.children.length > 0) {
    const childrenDiv = document.createElement('div');
    childrenDiv.className = 'tree-children';
    node.children.forEach(child => {
      childrenDiv.appendChild(renderTreeNode(child, depth + 1));
    });
    container.appendChild(childrenDiv);
  }

  return container;
}

// Display list view
function displayListView(items) {
  const listView = document.getElementById('listView');
  listView.innerHTML = '';

  if (items.length === 0) {
    listView.innerHTML = '<p class="placeholder">No elements found</p>';
    return;
  }

  items.forEach((item, index) => {
    const div = document.createElement('div');
    div.className = 'element-item';

    const tag = document.createElement('div');
    tag.className = 'element-tag';
    tag.textContent = `<${item.tag}>`;

    const details = document.createElement('div');
    details.className = 'element-details';
    details.textContent = item.text.substring(0, 60) + (item.text.length > 60 ? '...' : '');

    div.appendChild(tag);
    div.appendChild(details);

    // Hover to highlight
    div.addEventListener('mouseenter', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.tabs.sendMessage(tab.id, {
        action: 'highlight',
        selector: item.selector,
        xpath: item.xpath
      });
    });

    div.addEventListener('mouseleave', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.tabs.sendMessage(tab.id, { action: 'removeHighlight' });
    });

    // Click to show details
    div.addEventListener('click', () => {
      document.querySelectorAll('.element-item.selected').forEach(el => el.classList.remove('selected'));
      div.classList.add('selected');
      showElementDetails(item);
    });

    listView.appendChild(div);
  });
}

// Flatten tree to list
function flattenTree(node) {
  const result = [];

  function traverse(n) {
    result.push(n);
    if (n.children) {
      n.children.forEach(child => traverse(child));
    }
  }

  traverse(node);
  return result;
}

// Count nodes in tree
function countNodes(node) {
  let count = 1;
  if (node.children) {
    node.children.forEach(child => {
      count += countNodes(child);
    });
  }
  return count;
}

// Show element details in right panel
function showElementDetails(node) {
  const detailsContent = document.querySelector('.details-content');

  let html = '';

  // Tag
  html += `<div class="details-section">
    <div class="details-label">Tag</div>
    <div class="details-value">&lt;${node.tag}&gt;</div>
  </div>`;

  // ID
  if (node.id) {
    html += `<div class="details-section">
      <div class="details-label">ID</div>
      <div class="details-value">#${node.id}</div>
    </div>`;
  }

  // Classes
  if (node.classes && node.classes.length > 0) {
    html += `<div class="details-section">
      <div class="details-label">Classes</div>
      <div class="details-value">${node.classes.map(c => '.' + c).join(' ')}</div>
    </div>`;
  }

  // Attributes
  if (node.attributes && Object.keys(node.attributes).length > 0) {
    html += `<div class="details-section">
      <div class="details-label">Attributes</div>
      <ul class="attr-list">`;
    for (let [name, value] of Object.entries(node.attributes)) {
      html += `<li class="attr-item"><span class="attr-name">${name}</span>="<span class="attr-value">${escapeHtml(value)}</span>"</li>`;
    }
    html += `</ul></div>`;
  }

  // CSS Selector
  html += `<div class="details-section">
    <div class="details-label">CSS Selector</div>
    <div class="code-block">${escapeHtml(node.selector)}</div>
  </div>`;

  // XPath
  html += `<div class="details-section">
    <div class="details-label">XPath</div>
    <div class="code-block">${escapeHtml(node.xpath)}</div>
  </div>`;

  // Text Content
  if (node.text) {
    html += `<div class="details-section">
      <div class="details-label">Text Content</div>
      <div class="details-value">${escapeHtml(node.text)}</div>
    </div>`;
  }

  // Raw HTML
  if (node.html) {
    html += `<div class="details-section">
      <div class="details-label">Raw HTML</div>
      <div class="code-block">${escapeHtml(node.html)}</div>
    </div>`;
  }

  detailsContent.innerHTML = html;
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Export button
document.getElementById('exportBtn').addEventListener('click', () => {
  if (!parsedData) {
    alert('No data to export. Parse a page first.');
    return;
  }

  const dataStr = JSON.stringify(parsedData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `parsed-data-${Date.now()}.json`;
  a.click();

  URL.revokeObjectURL(url);
  document.getElementById('statusText').textContent = 'Data exported';
});

// Clear button
document.getElementById('clearBtn').addEventListener('click', () => {
  parsedData = null;
  document.getElementById('treeView').innerHTML = '<p class="placeholder">Click "Parse Page" to start</p>';
  document.getElementById('listView').innerHTML = '<p class="placeholder">Click "Parse Page" to start</p>';
  document.getElementById('statusText').textContent = 'Ready';
  document.getElementById('elementCount').textContent = '0 elements';
  document.getElementById('searchInput').value = '';
});
