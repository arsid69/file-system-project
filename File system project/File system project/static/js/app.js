// Global state
let currentFilesystem = null;
let currentLogs = [];
let highlightedPath = null;
let searchResults = [];
let isAnimating = false;
let expandedNodes = new Set(['/']); // Track expanded nodes

// DOM elements
const commandInput = document.getElementById('command-input');
const executeBtn = document.getElementById('execute-btn');
const outputLog = document.getElementById('output-log');
const filesystemTree = document.getElementById('filesystem-tree');
const searchResultsPanel = document.getElementById('search-results');
const searchResultsList = document.getElementById('search-results-list');
const closeSearchBtn = document.getElementById('close-search');
const dfsStatus = document.getElementById('dfs-status');

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
    await loadInitialData();
    setupEventListeners();
    startAutoRefresh();
});

// Load initial data
async function loadInitialData() {
    try {
        const [filesystemResponse, statsResponse, logsResponse] = await Promise.all([
            fetch('/api/filesystem'),
            fetch('/api/stats'),
            fetch('/api/logs')
        ]);
        
        currentFilesystem = await filesystemResponse.json();
        const stats = await statsResponse.json();
        currentLogs = await logsResponse.json();
        
        renderFilesystemTree(currentFilesystem);
        updateStats(stats);
        renderLogs(currentLogs);
    } catch (error) {
        console.error('Error loading initial data:', error);
    }
}

// Setup event listeners
function setupEventListeners() {
    executeBtn.addEventListener('click', executeCommand);
    commandInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            executeCommand();
        }
    });
    
    closeSearchBtn.addEventListener('click', closeSearch);
}

// Execute command
async function executeCommand() {
    const command = commandInput.value.trim();
    if (!command) return;
    
    const parts = command.split(' ');
    const cmd = parts[0];
    const args = parts.slice(1).join(' ');
    
    let result = null;
    
    try {
        switch (cmd) {
            case 'mkdir':
                result = await fetch('/api/create-directory', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: args })
                });
                break;
                
            case 'touch':
                result = await fetch('/api/create-file', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: args })
                });
                break;
                
            case 'find':
                result = await fetch('/api/search', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ query: args })
                });
                break;
                
            case 'rm':
                if (parts[1] === '-rf') {
                    const path = parts.slice(2).join(' ');
                    result = await fetch('/api/delete', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ path })
                    });
                } else {
                    addLogEntry('error', 'Use "rm -rf <path>" for deletion');
                    commandInput.value = '';
                    return;
                }
                break;
                
            default:
                addLogEntry('error', `Unknown command: ${cmd}`);
                commandInput.value = '';
                return;
        }
        
        if (result) {
            const data = await result.json();
            
            if (cmd === 'find') {
                await handleSearchResults(data);
            } else {
                await refreshData();
            }
        }
        
        commandInput.value = '';
        
    } catch (error) {
        console.error('Error executing command:', error);
        addLogEntry('error', 'Failed to execute command');
    }
}

// Handle search results
async function handleSearchResults(data) {
    searchResults = data.results;
    
    if (searchResults.length > 0) {
        renderSearchResults(searchResults, data.query);
        await animateDFSTraversal(data.traversal_order);
    } else {
        renderSearchResults([], data.query);
    }
}

// Animate DFS traversal
async function animateDFSTraversal(traversalOrder) {
    if (isAnimating) return;
    
    isAnimating = true;
    dfsStatus.classList.remove('hidden');
    const visitedPaths = new Set();
    
    for (let i = 0; i < traversalOrder.length; i++) {
        const path = traversalOrder[i];
        visitedPaths.add(path);
        
        // Update tree visualization
        updateTreeVisualization(path, visitedPaths);
        
        // Wait for animation
        await new Promise(resolve => setTimeout(resolve, 150));
    }
    
    // Clear animation state
    setTimeout(() => {
        updateTreeVisualization(null, new Set());
        dfsStatus.classList.add('hidden');
        isAnimating = false;
    }, 2000);
}

// Update tree visualization for animation
function updateTreeVisualization(visitingPath, visitedPaths) {
    const allNodes = document.querySelectorAll('.tree-node');
    
    allNodes.forEach(node => {
        const path = node.dataset.path;
        
        // Remove all animation classes
        node.classList.remove('dfs-visiting', 'dfs-visited', 'visiting', 'visited');
        
        if (path === visitingPath) {
            node.classList.add('dfs-visiting', 'visiting');
        } else if (visitedPaths.has(path)) {
            node.classList.add('dfs-visited', 'visited');
        }
    });
}

// Render filesystem tree
function renderFilesystemTree(node, container = filesystemTree, level = 0, path = '') {
    container.innerHTML = '';
    
    const nodeElement = createTreeNode(node, level, path || '/');
    container.appendChild(nodeElement);
}

// Create tree node element - matching original exactly
function createTreeNode(node, level, currentPath) {
    const isDirectory = node.type === 'directory';
    const fullPath = currentPath;
    const isHighlighted = highlightedPath === fullPath;
    const isExpanded = expandedNodes.has(fullPath);
    
    const div = document.createElement('div');
    div.className = 'animate-fade-in';
    
    // Node row
    const nodeRow = document.createElement('div');
    nodeRow.className = 'tree-node group flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer transition-all duration-200 hover:bg-secondary/50';
    nodeRow.dataset.path = fullPath;
    nodeRow.style.paddingLeft = `${level * 16 + 8}px`;
    
    if (isHighlighted) {
        nodeRow.classList.add('bg-primary/20', 'ring-1', 'ring-primary/50');
    }
    
    // Expand/Collapse Icon
    const expandIcon = document.createElement('span');
    expandIcon.className = 'w-4 h-4 flex items-center justify-center text-terminal-dim';
    if (isDirectory) {
        expandIcon.innerHTML = isExpanded ? 
            '<i class="fas fa-chevron-down w-3.5 h-3.5"></i>' : 
            '<i class="fas fa-chevron-right w-3.5 h-3.5"></i>';
    }
    nodeRow.appendChild(expandIcon);
    
    // File/Folder Icon
    const icon = document.createElement('i');
    icon.className = 'w-4 h-4';
    if (isDirectory) {
        icon.className += isExpanded ? ' fas fa-folder-open text-terminal-amber' : ' fas fa-folder text-terminal-amber';
    } else {
        icon.className += ' fas fa-file-alt text-terminal-cyan';
    }
    nodeRow.appendChild(icon);
    
    // Name
    const name = document.createElement('span');
    name.className = 'font-mono text-sm';
    if (isDirectory) {
        name.className += ' text-terminal-amber';
    } else {
        name.className += ' text-terminal-cyan';
    }
    if (isHighlighted) {
        name.className += ' text-primary font-semibold';
    }
    name.textContent = node.name;
    nodeRow.appendChild(name);
    
    // Delete button
    if (node.name !== '/') {
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'ml-auto opacity-0 group-hover:opacity-100 p-1 hover:bg-destructive/20 rounded transition-all';
        deleteBtn.innerHTML = '<i class="fas fa-trash w-3.5 h-3.5 text-terminal-red"></i>';
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            deleteNode(fullPath, isDirectory);
        };
        nodeRow.appendChild(deleteBtn);
    }
    
    // Click handler for expand/collapse
    nodeRow.onclick = () => {
        if (isDirectory) {
            toggleNode(fullPath);
        }
    };
    
    div.appendChild(nodeRow);
    
    // Children container
    if (isDirectory && node.children && node.children.length > 0 && isExpanded) {
        const childrenContainer = document.createElement('div');
        childrenContainer.className = 'relative';
        
        // Tree line
        const treeLine = document.createElement('div');
        treeLine.className = 'absolute left-0 top-0 bottom-0 tree-line';
        treeLine.style.marginLeft = `${level * 16 + 20}px`;
        childrenContainer.appendChild(treeLine);
        
        // Render children
        node.children.forEach(child => {
            const childPath = fullPath === '/' ? `/${child.name}` : `${fullPath}/${child.name}`;
            const childElement = createTreeNode(child, level + 1, childPath);
            childrenContainer.appendChild(childElement);
        });
        
        div.appendChild(childrenContainer);
    }
    
    // Empty directory message
    if (isDirectory && isExpanded && (!node.children || node.children.length === 0)) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'font-mono text-xs text-terminal-dim italic py-1';
        emptyMsg.style.paddingLeft = `${(level + 1) * 16 + 28}px`;
        emptyMsg.textContent = '(empty)';
        div.appendChild(emptyMsg);
    }
    
    return div;
}

// Toggle node expansion
function toggleNode(path) {
    if (expandedNodes.has(path)) {
        expandedNodes.delete(path);
    } else {
        expandedNodes.add(path);
    }
    renderFilesystemTree(currentFilesystem);
}

// Delete node
async function deleteNode(path, isDirectory) {
    try {
        const result = await fetch('/api/tree-delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path, isDirectory })
        });
        
        if (result.ok) {
            await refreshData();
        }
    } catch (error) {
        console.error('Error deleting node:', error);
    }
}

// Render search results
function renderSearchResults(results, query) {
    searchResultsPanel.classList.remove('hidden');
    searchResultsList.innerHTML = '';
    
    if (results.length === 0) {
        searchResultsList.innerHTML = `<div class="text-muted-foreground">No results found for "${query}"</div>`;
        return;
    }
    
    results.forEach(result => {
        const resultDiv = document.createElement('div');
        resultDiv.className = 'search-result';
        resultDiv.onclick = () => highlightPath(result.path);
        
        resultDiv.innerHTML = `
            <div class="search-path">${result.path}</div>
            <div class="search-type">${result.node.type}</div>
        `;
        
        searchResultsList.appendChild(resultDiv);
    });
}

// Highlight path
function highlightPath(path) {
    highlightedPath = path;
    renderFilesystemTree(currentFilesystem);
    
    setTimeout(() => {
        highlightedPath = null;
        renderFilesystemTree(currentFilesystem);
    }, 3000);
}

// Close search
function closeSearch() {
    searchResultsPanel.classList.add('hidden');
    searchResults = [];
}

// Update stats
function updateStats(stats) {
    document.getElementById('total-directories').textContent = stats.totalDirectories;
    document.getElementById('total-files').textContent = stats.totalFiles;
    document.getElementById('max-depth').textContent = stats.maxDepth;
}

// Render logs
function renderLogs(logs) {
    outputLog.innerHTML = '';
    
    logs.forEach(log => {
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry log-${log.type}`;
        
        logEntry.innerHTML = `
            <div class="log-timestamp">${new Date(log.timestamp).toLocaleTimeString()}</div>
            <div>${log.message}</div>
        `;
        
        outputLog.appendChild(logEntry);
    });
    
    // Scroll to bottom
    outputLog.scrollTop = outputLog.scrollHeight;
}

// Add log entry
function addLogEntry(type, message) {
    const logEntry = {
        id: Date.now().toString(),
        type,
        message,
        timestamp: new Date().toISOString()
    };
    
    currentLogs.push(logEntry);
    renderLogs(currentLogs);
}

// Refresh all data
async function refreshData() {
    try {
        const [filesystemResponse, statsResponse, logsResponse] = await Promise.all([
            fetch('/api/filesystem'),
            fetch('/api/stats'),
            fetch('/api/logs')
        ]);
        
        currentFilesystem = await filesystemResponse.json();
        const stats = await statsResponse.json();
        currentLogs = await logsResponse.json();
        
        renderFilesystemTree(currentFilesystem);
        updateStats(stats);
        renderLogs(currentLogs);
    } catch (error) {
        console.error('Error refreshing data:', error);
    }
}

// Auto refresh
function startAutoRefresh() {
    setInterval(refreshData, 5000); // Refresh every 5 seconds
}
