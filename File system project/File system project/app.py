#!/usr/bin/env python3

from flask import Flask, render_template, jsonify, request
from flask_cors import CORS
from filesystem import filesystem, add_log, logs
import threading
import time

app = Flask(__name__)
CORS(app)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/filesystem', methods=['GET'])
def get_filesystem():
    return jsonify(filesystem.get_full_tree())

@app.route('/api/stats', methods=['GET'])
def get_stats():
    return jsonify(filesystem.get_stats())

@app.route('/api/logs', methods=['GET'])
def get_logs():
    return jsonify(logs)

@app.route('/api/create-directory', methods=['POST'])
def create_directory():
    data = request.json
    path = data.get('path', '')
    result = filesystem.create_directory(path)
    add_log('success' if result['success'] else 'error', result['message'])
    return jsonify(result)

@app.route('/api/create-file', methods=['POST'])
def create_file():
    data = request.json
    path = data.get('path', '')
    result = filesystem.create_file(path)
    add_log('success' if result['success'] else 'error', result['message'])
    return jsonify(result)

@app.route('/api/delete', methods=['POST'])
def delete_path():
    data = request.json
    path = data.get('path', '')
    
    # Try deleting as file first
    result = filesystem.delete_file(path)
    if not result['success']:
        # Try as directory
        dir_result = filesystem.delete_directory(path)
        if dir_result['success']:
            add_log('success', f"{dir_result['message']} ({dir_result['deletedCount']} items removed recursively)")
            return jsonify(dir_result)
        add_log('error', result['message'])
        return jsonify(result)
    
    add_log('success', result['message'])
    return jsonify(result)

@app.route('/api/search', methods=['POST'])
def search():
    data = request.json
    query = data.get('query', '')
    
    # Start DFS animation (simulated)
    add_log('info', f'Starting DFS traversal for "{query}"...')
    
    # Get traversal order for animation
    traversal_order = filesystem.get_dfs_traversal_order()
    
    # Perform actual search
    results = filesystem.search_dfs(query)
    
    add_log('success', f'DFS complete! Visited {len(traversal_order)} nodes, found {len(results)} match(es)')
    
    return jsonify({
        'results': results,
        'traversal_order': traversal_order,
        'query': query
    })

@app.route('/api/tree-delete', methods=['POST'])
def tree_delete():
    data = request.json
    path = data.get('path', '')
    is_directory = data.get('isDirectory', False)
    
    if is_directory:
        result = filesystem.delete_directory(path)
        message = result['message']
        if result['success']:
            message += f" ({result['deletedCount']} items removed recursively)"
    else:
        result = filesystem.delete_file(path)
        message = result['message']
    
    add_log('success' if result['success'] else 'error', message)
    return jsonify(result)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
