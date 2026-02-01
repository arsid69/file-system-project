# Terminal Tree Explorer - Python Version

A minimal file system visualization tool with virtual environment support.

## Project Structure (Only Essential Files)

```
├── app.py              # Flask web server and API endpoints
├── filesystem.py       # File system logic and data structures  
├── requirements.txt    # Python dependencies
├── run.txt            # Command to run the application
├── templates/
│   └── index.html     # Web interface (HTML/CSS/JS)
├── static/
│   ├── css/
│   │   └── styles.css # Styling
│   └── js/
│       └── app.js     # Frontend JavaScript
└── venv/              # Virtual environment (auto-created)
```

## Quick Start

```bash
# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run the application
python app.py
```

Or simply run:
```bash
source venv/bin/activate && python app.py
```

## Features

- Interactive file system tree with expand/collapse
- Command interface: `mkdir`, `touch`, `find`, `rm -rf`
- DFS traversal animations
- Real-time statistics and logging
- Terminal-style interface

## Commands

- `mkdir <path>` - Create directory
- `touch <path>` - Create file
- `find <name>` - Search with DFS animation
- `rm -rf <path>` - Delete file/directory

Access at: http://localhost:5000
