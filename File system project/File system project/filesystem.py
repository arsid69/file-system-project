#!/usr/bin/env python3

from dataclasses import dataclass
from typing import List, Optional, Dict, Any
import json
from datetime import datetime

@dataclass
class FileNode:
    name: str
    type: str = 'file'
    parent: Optional['DirectoryNode'] = None
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            'name': self.name,
            'type': self.type,
            'parent_path': self.get_parent_path()
        }
    
    def get_parent_path(self) -> str:
        if self.parent:
            return self.parent.get_full_path()
        return '/'
    
    def get_full_path(self) -> str:
        parent_path = self.get_parent_path()
        if parent_path == '/':
            return f'/{self.name}'
        else:
            return f'{parent_path}/{self.name}'

@dataclass
class DirectoryNode:
    name: str
    type: str = 'directory'
    parent: Optional['DirectoryNode'] = None
    children: List['FileNode'] = None
    
    def __post_init__(self):
        if self.children is None:
            self.children = []
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            'name': self.name,
            'type': self.type,
            'parent_path': self.get_parent_path(),
            'children': [child.to_dict() for child in self.children]
        }
    
    def get_parent_path(self) -> str:
        if self.parent:
            return self.parent.get_full_path()
        return '/'
    
    def get_full_path(self) -> str:
        parts = []
        current = self
        
        while current and current.name != '/':
            parts.append(current.name)
            current = current.parent
        
        return '/' + '/'.join(reversed(parts))

class FileSystem:
    def __init__(self):
        self.root = self.create_root()
        self.initialize_sample_data()
    
    def create_root(self) -> DirectoryNode:
        return DirectoryNode(name='/', type='directory', parent=None)
    
    def initialize_sample_data(self):
        # Initialize with some sample directories
        self.create_directory('/home')
        self.create_directory('/home/user')
        self.create_directory('/home/user/documents')
        self.create_file('/home/user/documents/notes.txt')
        self.create_directory('/home/user/downloads')
        self.create_directory('/var')
        self.create_directory('/var/log')
        self.create_file('/var/log/system.log')
        self.create_directory('/etc')
        self.create_file('/etc/config.cfg')
    
    def parse_path(self, path: str) -> List[str]:
        clean_path = path.replace('//', '/').rstrip('/')
        if clean_path == '' or clean_path == '/':
            return []
        return [segment for segment in clean_path.split('/') if segment]
    
    def navigate_to_directory(self, path: str) -> Optional[DirectoryNode]:
        segments = self.parse_path(path)
        current = self.root
        
        for segment in segments:
            found = None
            for child in current.children:
                if child.name == segment and child.type == 'directory':
                    found = child
                    break
            
            if not found:
                return None
            current = found
        
        return current
    
    def create_directory(self, path: str) -> Dict[str, Any]:
        segments = self.parse_path(path)
        if not segments:
            return {'success': False, 'message': 'Invalid path'}
        
        dir_name = segments.pop()
        parent_path = '/' + '/'.join(segments) if segments else '/'
        parent_dir = self.navigate_to_directory(parent_path)
        
        if not parent_dir:
            return {'success': False, 'message': f'Parent directory not found: {parent_path}'}
        
        # Check if directory already exists
        if any(child.name == dir_name for child in parent_dir.children):
            return {'success': False, 'message': f'Already exists: {dir_name}'}
        
        new_dir = DirectoryNode(name=dir_name, type='directory', parent=parent_dir)
        parent_dir.children.append(new_dir)
        
        # Sort children: directories first, then files, alphabetically
        parent_dir.children.sort(key=lambda x: (x.type != 'directory', x.name))
        
        return {'success': True, 'message': f'Directory created: {path}'}
    
    def create_file(self, path: str) -> Dict[str, Any]:
        segments = self.parse_path(path)
        if not segments:
            return {'success': False, 'message': 'Invalid path'}
        
        file_name = segments.pop()
        parent_path = '/' + '/'.join(segments) if segments else '/'
        parent_dir = self.navigate_to_directory(parent_path)
        
        if not parent_dir:
            return {'success': False, 'message': f'Parent directory not found: {parent_path}'}
        
        # Check if file already exists
        if any(child.name == file_name for child in parent_dir.children):
            return {'success': False, 'message': f'Already exists: {file_name}'}
        
        new_file = FileNode(name=file_name, type='file', parent=parent_dir)
        parent_dir.children.append(new_file)
        
        # Sort children: directories first, then files, alphabetically
        parent_dir.children.sort(key=lambda x: (x.type != 'directory', x.name))
        
        return {'success': True, 'message': f'File created: {path}'}
    
    def delete_file(self, path: str) -> Dict[str, Any]:
        segments = self.parse_path(path)
        if not segments:
            return {'success': False, 'message': 'Invalid path'}
        
        file_name = segments.pop()
        parent_path = '/' + '/'.join(segments) if segments else '/'
        parent_dir = self.navigate_to_directory(parent_path)
        
        if not parent_dir:
            return {'success': False, 'message': f'Directory not found: {parent_path}'}
        
        for i, child in enumerate(parent_dir.children):
            if child.name == file_name and child.type == 'file':
                parent_dir.children.pop(i)
                return {'success': True, 'message': f'File deleted: {path}'}
        
        return {'success': False, 'message': f'File not found: {path}'}
    
    def delete_directory(self, path: str) -> Dict[str, Any]:
        if path == '/' or path == '':
            return {'success': False, 'message': 'Cannot delete root directory', 'deletedCount': 0}
        
        segments = self.parse_path(path)
        if not segments:
            return {'success': False, 'message': 'Invalid path', 'deletedCount': 0}
        
        dir_name = segments.pop()
        parent_path = '/' + '/'.join(segments) if segments else '/'
        parent_dir = self.navigate_to_directory(parent_path)
        
        if not parent_dir:
            return {'success': False, 'message': f'Parent directory not found: {parent_path}', 'deletedCount': 0}
        
        for i, child in enumerate(parent_dir.children):
            if child.name == dir_name and child.type == 'directory':
                deleted_count = self._count_items(child)
                parent_dir.children.pop(i)
                return {'success': True, 'message': f'Directory deleted: {path}', 'deletedCount': deleted_count}
        
        return {'success': False, 'message': f'Directory not found: {path}', 'deletedCount': 0}
    
    def _count_items(self, node) -> int:
        if node.type == 'file':
            return 1
        return 1 + sum(self._count_items(child) for child in node.children)
    
    def search_dfs(self, search_name: str) -> List[Dict[str, Any]]:
        results = []
        search_lower = search_name.lower()
        
        def dfs(node):
            if search_lower in node.name.lower():
                results.append({
                    'node': node.to_dict(),
                    'path': node.get_full_path()
                })
            
            if node.type == 'directory':
                for child in node.children:
                    dfs(child)
        
        # Search from root's children (don't match root itself unless searching for '/')
        if search_name == '/':
            results.append({'node': self.root.to_dict(), 'path': '/'})
        
        for child in self.root.children:
            dfs(child)
        
        return results
    
    def get_dfs_traversal_order(self) -> List[str]:
        order = []
        
        def dfs(node):
            order.append(node.get_full_path())
            if node.type == 'directory':
                for child in node.children:
                    dfs(child)
        
        dfs(self.root)
        return order
    
    def get_stats(self) -> Dict[str, int]:
        total_directories = 0
        total_files = 0
        max_depth = 0
        
        def traverse(node, depth):
            nonlocal total_directories, total_files, max_depth
            max_depth = max(max_depth, depth)
            
            if node.type == 'file':
                total_files += 1
            else:
                total_directories += 1
                for child in node.children:
                    traverse(child, depth + 1)
        
        traverse(self.root, 0)
        return {
            'totalDirectories': total_directories,
            'totalFiles': total_files,
            'maxDepth': max_depth
        }
    
    def get_full_tree(self) -> Dict[str, Any]:
        return self.root.to_dict()

# Global filesystem instance
filesystem = FileSystem()

# Log entries storage
logs = []

def add_log(log_type: str, message: str):
    log_entry = {
        'id': f"{datetime.now().timestamp()}",
        'type': log_type,
        'message': message,
        'timestamp': datetime.now().isoformat()
    }
    logs.append(log_entry)
    return log_entry

# Initialize with a welcome log
add_log('info', 'File System Simulator initialized. Root directory "/" created.')
