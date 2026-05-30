const fs = require('fs');
const path = require('path');

class TRDParser {
  constructor(projectPath, contextManager) {
    this.projectPath = projectPath;
    this.contextManager = contextManager;
  }
  
  async findTRDFiles() {
    const trdFiles = [];
    
    const searchDir = (dir) => {
      const items = fs.readdirSync(dir);
      
      for (const item of items) {
        const itemPath = path.join(dir, item);
        if (item.includes('node_modules') || item.includes('.ai-context')) continue;
        
        const stat = fs.statSync(itemPath);
        if (stat.isDirectory()) {
          searchDir(itemPath);
        } else if (this.isRequirementFile(item)) {
          trdFiles.push(itemPath);
        }
      }
    };
    
    searchDir(this.projectPath);
    return trdFiles;
  }
  
  isRequirementFile(filename) {
    const name = filename.toLowerCase();
    return name.includes('trd') || 
           name.includes('requirements') || 
           name.includes('spec') || 
           name.includes('prd') ||
           name.includes('readme') ||
           name.endsWith('.md');
  }
  
  async parseTRD(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const requirements = [];
    let currentReq = null;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Match numbered lists, bullet points, or checkbox items
      if (line.match(/^\d+\./) || line.match(/^[-*•]/) || line.match(/^\[ \]/) || line.match(/^\[x\]/)) {
        if (currentReq) {
          requirements.push(currentReq);
        }
        
        const isCompleted = line.startsWith('[x]');
        const text = line.replace(/^(\d+\.|[-*•]|\[[ x]\])\s*/, '');
        
        currentReq = {
          text: text,
          source: path.relative(this.projectPath, filePath),
          lineNumber: i + 1,
          status: isCompleted ? 'completed' : 'pending'
        };
      } else if (currentReq && line.length > 0 && !line.startsWith('#')) {
        // Continue previous requirement
        currentReq.text += ' ' + line;
      }
    }
    
    if (currentReq) {
      requirements.push(currentReq);
    }
    
    return requirements;
  }
  
  async loadAllRequirements() {
    const trdFiles = await this.findTRDFiles();
    const allRequirements = [];
    
    console.log(`📄 Found ${trdFiles.length} requirement files`);
    
    for (const file of trdFiles) {
      console.log(`   Reading: ${path.relative(this.projectPath, file)}`);
      const reqs = await this.parseTRD(file);
      allRequirements.push(...reqs);
    }
    
    // Save to markdown
    if (allRequirements.length > 0) {
      this.contextManager.saveRequirements(allRequirements);
    }
    
    return allRequirements;
  }
  
  async extractFromReadme() {
    const readmePath = path.join(this.projectPath, 'README.md');
    if (!fs.existsSync(readmePath)) {
      return [];
    }
    
    const content = fs.readFileSync(readmePath, 'utf-8');
    const todoMatches = content.match(/- \[ \].*/g) || [];
    const requirements = todoMatches.map(todo => ({
      text: todo.replace('- [ ] ', ''),
      source: 'README.md',
      status: 'pending'
    }));
    
    return requirements;
  }
}

module.exports = { TRDParser };