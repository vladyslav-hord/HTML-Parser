// State
let parsedData = [];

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
        displayResults(parsedData);
        statusText.textContent = 'Parsed successfully';
        document.getElementById('elementCount').textContent = `${parsedData.length} elements`;
      }
    });
  } catch (error) {
    statusText.textContent = 'Error: ' + error.message;
  }
});

// Display results
function displayResults(data) {
  const resultsPanel = document.getElementById('results');
  resultsPanel.innerHTML = '';

  if (data.length === 0) {
    resultsPanel.innerHTML = '<p class="placeholder">No elements found</p>';
    return;
  }

  data.forEach((item, index) => {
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
    resultsPanel.appendChild(div);
  });
}

// Export button
document.getElementById('exportBtn').addEventListener('click', () => {
  if (parsedData.length === 0) {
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
  parsedData = [];
  document.getElementById('results').innerHTML = '<p class="placeholder">Click "Parse Page" to start</p>';
  document.getElementById('statusText').textContent = 'Ready';
  document.getElementById('elementCount').textContent = '0 elements';
});
