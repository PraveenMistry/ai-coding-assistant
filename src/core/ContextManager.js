const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class ContextManager {
  constructor(projectPath = process.cwd()) {
    this.projectPath = projectPath || process.cwd();
    this.contextDir = path.join(this.projectPath, '.ai-context');
    this.sessionFile = path.join(this.contextDir, 'session.md');
    this.codebaseIndexFile = path.join(this.contextDir, 'codebase-index.md');
    this.requirementsFile = path.join(this.contextDir, 'requirements.md');
    
    this.initDirectories();
  }
  

  initDirectories() {
    if (!fs.existsSync(this.contextDir)) {
      fs.mkdirSync(this.contextDir, { recursive: true });
    }
    
    const historyDir = path.join(this.contextDir, 'history');
    if (!fs.existsSync(historyDir)) {
      fs.mkdirSync(historyDir, { recursive: true });
    }
  }
  
  // Get user-specified TRD content
  getTRDContent(trdPath) {
    if (!trdPath || !fs.existsSync(trdPath)) {
      return null;
    }
    
    try {
      const content = fs.readFileSync(trdPath, 'utf-8');
      // Truncate to reasonable size
      const maxSize = 10000;
      if (content.length > maxSize) {
        return content.substring(0, maxSize) + '\n...[TRD truncated due to size]';
      }
      return content;
    } catch (error) {
      console.error(`Error reading TRD: ${error.message}`);
      return null;
    }
  }
  
  getOrCreateSessionId() {
    // Read existing session ID or create new one
    const idFile = path.join(this.contextDir, '.session_id');
    if (fs.existsSync(idFile)) {
      return fs.readFileSync(idFile, 'utf-8').trim();
    } else {
      const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
      fs.writeFileSync(idFile, sessionId);
      return sessionId;
    }
  }
  
  // Save a message to the session markdown file
  saveMessage(role, content, metadata = {}) {
    let sessionContent = '';
    if (fs.existsSync(this.sessionFile)) {
      sessionContent = fs.readFileSync(this.sessionFile, 'utf-8');
    }
    
    const timestamp = new Date().toISOString();
    const roleEmoji = role === 'user' ? '👤' : '🤖';
    const header = `\n## ${roleEmoji} ${role.toUpperCase()} - ${timestamp}\n`;
    
    let messageContent = content;
    if (metadata.fileChanges) {
      messageContent += `\n\n**Files changed:**\n${metadata.fileChanges.map(f => `- \`${f}\``).join('\n')}`;
    }
    
    const newContent = sessionContent + header + '\n' + messageContent + '\n---\n';
    fs.writeFileSync(this.sessionFile, newContent);
  }
  
  // Get conversation history (last N messages)
  getConversationHistory(limit = 20) {
    if (!fs.existsSync(this.sessionFile)) {
      return [];
    }
    
    const content = fs.readFileSync(this.sessionFile, 'utf-8');
    const sections = content.split(/---\n/);
    const messages = [];
    
    for (const section of sections) {
      const userMatch = section.match(/## 👤 USER - (.*?)\n([\s\S]*?)$/);
      const assistantMatch = section.match(/## 🤖 ASSISTANT - (.*?)\n([\s\S]*?)$/);
      
      if (userMatch) {
        messages.push({
          role: 'user',
          timestamp: userMatch[1],
          content: userMatch[2].trim()
        });
      }
      if (assistantMatch) {
        messages.push({
          role: 'assistant',
          timestamp: assistantMatch[1],
          content: assistantMatch[2].trim()
        });
      }
    }
    
    return messages.slice(-limit);
  }
  
  // Get full session content as string (for AI context)
  getFullSessionContext(maxMessages = 10) {
    const history = this.getConversationHistory(maxMessages);
    if (history.length === 0) return '';
    
    let context = '# Previous Conversation\n\n';
    for (const msg of history) {
      const role = msg.role === 'user' ? 'User' : 'Assistant';
      // Truncate long messages for context
      const content = msg.content.length > 1500 ? msg.content.substring(0, 1500) + '...' : msg.content;
      context += `**${role}:** ${content}\n\n`;
    }
    
    return context;
  }
  
  // Save codebase index
  saveCodebaseIndex(files) {
    let content = '# Codebase Index\n\n';
    content += `Last updated: ${new Date().toISOString()}\n`;
    content += `Total files: ${files.length}\n\n`;
    content += '## Files\n\n';
    
    // Group by directory
    const byDir = {};
    for (const file of files) {
      const dir = path.dirname(file.path);
      if (!byDir[dir]) byDir[dir] = [];
      byDir[dir].push(file);
    }
    
    for (const [dir, dirFiles] of Object.entries(byDir)) {
      content += `### ${dir}/\n`;
      for (const file of dirFiles) {
        const sizeKB = Math.round(file.size / 1024);
        content += `- \`${file.name}\` (${sizeKB}KB) - ${file.lines} lines\n`;
      }
      content += '\n';
    }
    
    fs.writeFileSync(this.codebaseIndexFile, content);
  }
  
  // Get codebase summary for context
  getCodebaseSummary() {
    if (!fs.existsSync(this.codebaseIndexFile)) {
      return '';
    }
    
    const content = fs.readFileSync(this.codebaseIndexFile, 'utf-8');
    // Return just the summary, not all files
    const lines = content.split('\n');
    const summary = lines.slice(0, 5).join('\n');
    return summary + '\n\n(Full index available in .ai-context/codebase-index.md)\n';
  }
  
  // Save requirements
  saveRequirements(requirements) {
    let content = '# Requirements & TRD\n\n';
    content += `Last updated: ${new Date().toISOString()}\n`;
    content += `Total requirements: ${requirements.length}\n\n`;
    content += '## Pending Requirements\n\n';
    
    for (const req of requirements.filter(r => r.status === 'pending')) {
      content += `- [ ] ${req.text}\n`;
      if (req.source) content += `  - Source: \`${req.source}\`\n`;
    }
    
    content += '\n## Completed Requirements\n\n';
    for (const req of requirements.filter(r => r.status === 'completed')) {
      content += `- [x] ${req.text}\n`;
    }
    
    fs.writeFileSync(this.requirementsFile, content);
  }
  
  // Get requirements for context
  getRequirementsContext() {
    if (!fs.existsSync(this.requirementsFile)) {
      return '';
    }
    
    const content = fs.readFileSync(this.requirementsFile, 'utf-8');
    const pendingMatch = content.match(/## Pending Requirements\n\n([\s\S]*?)\n\n##/);
    if (pendingMatch) {
      return '# Pending Requirements\n\n' + pendingMatch[1];
    }
    return '';
  }
  
  // Archive current session
  async archiveSession() {
    if (!fs.existsSync(this.sessionFile)) {
      return;
    }
    
    const date = new Date().toISOString().split('T')[0];
    const timestamp = Date.now();
    const archiveName = `${date}_${timestamp}_session.md`;
    const archivePath = path.join(this.contextDir, 'history', archiveName);
    
    const sessionContent = fs.readFileSync(this.sessionFile, 'utf-8');
    fs.writeFileSync(archivePath, sessionContent);
    
    // Clear current session
    fs.unlinkSync(this.sessionFile);
    
    // Generate new session ID
    const idFile = path.join(this.contextDir, '.session_id');
    this.sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
    fs.writeFileSync(idFile, this.sessionId);
    
    return archivePath;
  }
  
  // Clear current session context
  clearSession() {
    if (fs.existsSync(this.sessionFile)) {
      fs.unlinkSync(this.sessionFile);
    }
    console.log('🧹 Session context cleared. Starting fresh.');
  }
  
  // Get session info
  getSessionInfo() {
    const history = this.getConversationHistory();
    const codebaseExists = fs.existsSync(this.codebaseIndexFile);
    const requirementsExist = fs.existsSync(this.requirementsFile);
    
    return {
      sessionId: this.sessionId,
      contextDir: this.contextDir,
      messagesCount: history.length,
      codebaseIndexed: codebaseExists,
      requirementsLoaded: requirementsExist,
      sessionFileSize: fs.existsSync(this.sessionFile) ? fs.statSync(this.sessionFile).size : 0
    };
  }
  
  // List archived sessions
  listArchives() {
    const historyDir = path.join(this.contextDir, 'history');
    if (!fs.existsSync(historyDir)) return [];
    
    const archives = fs.readdirSync(historyDir)
      .filter(f => f.endsWith('.md'))
      .map(f => ({
        name: f,
        path: path.join(historyDir, f),
        size: fs.statSync(path.join(historyDir, f)).size,
        modified: fs.statSync(path.join(historyDir, f)).mtime
      }))
      .sort((a, b) => b.modified - a.modified);
    
    return archives;
  }
  
  // Load an archived session
  loadArchive(archiveName) {
    const archivePath = path.join(this.contextDir, 'history', archiveName);
    if (!fs.existsSync(archivePath)) {
      throw new Error(`Archive not found: ${archiveName}`);
    }
    
    const content = fs.readFileSync(archivePath, 'utf-8');
    fs.writeFileSync(this.sessionFile, content);
    console.log(`✅ Loaded archive: ${archiveName}`);
  }
}

module.exports = { ContextManager };