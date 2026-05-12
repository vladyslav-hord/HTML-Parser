# Python Analysis Scripts

This folder contains Python scripts for analyzing data exported from the HTML Parser extension.

## Setup

```bash
pip install -r requirements.txt
```

## Usage

```python
from analyzer import HTMLAnalyzer

# Load exported JSON data
analyzer = HTMLAnalyzer('parsed-data-123456.json')

# Get tag statistics
stats = analyzer.get_tag_statistics()
print(stats)

# Find patterns (coming soon)
patterns = analyzer.find_patterns()
```

## Planned Features

- Pattern detection and clustering
- Data transformation and cleaning
- Statistical analysis
- Export to multiple formats (CSV, Excel, SQL)
- Visualization tools
