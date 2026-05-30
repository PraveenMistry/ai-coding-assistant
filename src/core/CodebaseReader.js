const fs = require('fs');
const path = require('path');

class CodebaseReader {
  constructor(projectPath = process.cwd(), contextManager) {
    this.projectPath = projectPath;
    this.contextManager = contextManager;
    this.ignoreDirs = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.ai-context'];
    this.ignoreFiles = ['package-lock.json', 'yarn.lock', '.env'];
  }
  
  async scanCodebase() {
    console.log('📂 Scanning codebase...');
    const files = [];
    this.collectFiles(this.projectPath, files);
    
    // Save to markdown index
    const fileInfo = files.map(file => ({
      path: path.relative(this.projectPath, file),
      name: path.basename(file),
      size: fs.statSync(file).size,
      lines: this.countLines(file),
      ext: path.extname(file)
    }));
    
    this.contextManager.saveCodebaseIndex(fileInfo);
    console.log(`✅ Indexed ${files.length} files`);
    
    return fileInfo;
  }
  
  collectFiles(dir, fileList = []) {
    try {
      const items = fs.readdirSync(dir);
      
      for (const item of items) {
        const itemPath = path.join(dir, item);
        const stat = fs.statSync(itemPath);
        
        if (this.shouldIgnore(itemPath)) continue;
        
        if (stat.isDirectory()) {
          this.collectFiles(itemPath, fileList);
        } else if (this.isCodeFile(item)) {
          fileList.push(itemPath);
        }
      }
    } catch (error) {
      // Skip permission denied errors
    }
  }
  
  shouldIgnore(filePath) {
    const relativePath = path.relative(this.projectPath, filePath);
    const parts = relativePath.split(path.sep);
    
    for (const ignoreDir of this.ignoreDirs) {
      if (parts.includes(ignoreDir)) return true;
    }
    
    const fileName = path.basename(filePath);
    if (this.ignoreFiles.includes(fileName)) return true;
    
    return false;
  }
  
  isCodeFile(filename) {
    const codeExtensions = ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.go', '.rs', '.c', '.cpp', '.h', '.hpp', '.cs', '.rb', '.php', '.vue', '.svelte', '.html', '.css', '.scss', '.json', '.yaml', '.yml', '.md', '.txt'];
    const ext = path.extname(filename).toLowerCase();
    return codeExtensions.includes(ext);
  }
  
  countLines(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      return content.split('\n').length;
    } catch {
      return 0;
    }
  }
  
  async getRelevantCode(prompt, maxFiles = 5) {
    // Simple keyword matching
    const keywords = prompt.toLowerCase().split(' ').filter(w => w.length > 3);
    
    // Get indexed files
    if (!fs.existsSync(this.contextManager.codebaseIndexFile)) {
      await this.scanCodebase();
    }
    
    const indexContent = fs.readFileSync(this.contextManager.codebaseIndexFile, 'utf-8');
    const fileMatches = [];
    
    // Extract file list from index
    const fileRegex = /`([^`]+)`/g;
    let match;
    while ((match = fileRegex.exec(indexContent)) !== null) {
      const fileName = match[1];
      let score = 0;
      
      for (const keyword of keywords) {
        if (fileName.toLowerCase().includes(keyword)) {
          score += 10;
        }
      }
      
      if (score > 0) {
        fileMatches.push({ file: fileName, score });
      }
    }
    
    fileMatches.sort((a, b) => b.score - a.score);
    const topFiles = fileMatches.slice(0, maxFiles);
    
    // Read actual file content
    const result = [];
    for (const { file, score } of topFiles) {
      const fullPath = path.join(this.projectPath, file);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        result.push({
          file_path: file,
          content: content,
          score: score,
          lines: content.split('\n').length
        });
      }
    }
    
    return result;
  }
  
  readFile(filePath) {
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(this.projectPath, filePath);
    if (!fs.existsSync(fullPath)) {
      return { success: false, error: `File not found: ${filePath}` };
    }
    
    try {
      const content = fs.readFileSync(fullPath, 'utf-8');
      return { success: true, content, path: fullPath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  writeFile(filePath, content) {
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(this.projectPath, filePath);
    
    try {
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(fullPath, content, 'utf-8');
      
      // Update index with new/modified file
      const stats = fs.statSync(fullPath);
      const fileInfo = {
        path: path.relative(this.projectPath, fullPath),
        name: path.basename(fullPath),
        size: stats.size,
        lines: content.split('\n').length,
        ext: path.extname(fullPath)
      };
      
      // Re-index (simple approach - rescan or update)
      // For now, just rescan on next request
      
      return { success: true, path: fullPath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  getProjectStructure() {
    const structure = {};
    const rootItems = fs.readdirSync(this.projectPath);
    
    for (const item of rootItems) {
      const itemPath = path.join(this.projectPath, item);
      if (!this.shouldIgnore(itemPath)) {
        if (fs.statSync(itemPath).isDirectory()) {
          structure[item] = '[DIR]';
        } else {
          structure[item] = '[FILE]';
        }
      }
    }
    
    return structure;
  }
}

module.exports = { CodebaseReader };