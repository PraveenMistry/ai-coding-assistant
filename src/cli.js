const readline = require('readline');
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');

const { Config } = require('./config');
const { createProvider } = require('./providers');
const { FailoverRouter } = require('./router');

class AICodingAssistant {
  constructor() {
    this.config = new Config();
    this.projectConfig = this.config.getProjectConfig();
    this.projectPath = this.projectConfig.projectPath;
    this.router = null;
    this.rl = null;
    this.conversationHistory = [];
    this.contextDir = path.join(this.projectPath, '.ai-context');
    this.sessionFile = path.join(this.contextDir, 'session.md');
    this.isProcessing = false;
    this.mode = 'general'; // 'general' or 'coding'
  }
  
  async start() {
    console.log(chalk.cyan('\n' + '='.repeat(60)));
    console.log(chalk.bold('🤖 Universal AI Assistant'));
    console.log(chalk.cyan('='.repeat(60)));
    console.log(chalk.dim(`📁 Project: ${this.projectPath}`));
    console.log(chalk.dim(`🎭 Mode: ${this.mode === 'coding' ? '💻 Coding' : '💬 General Chat'}`));
    
    if (this.projectConfig.trdPath && fs.existsSync(this.projectConfig.trdPath)) {
      console.log(chalk.dim(`📋 TRD: ${this.projectConfig.trdPath}`));
    }
    console.log('');
    
    if (!fs.existsSync(this.contextDir)) {
      fs.mkdirSync(this.contextDir, { recursive: true });
    }
    
    await this.loadSession();
    
    const providers = this.config.getActiveProviders().map(cfg => createProvider(cfg)).filter(p => p !== null);
    
    if (providers.length === 0) {
      console.log(chalk.red('\n❌ No valid providers configured!'));
      console.log(chalk.yellow('Run: npm run setup\n'));
      process.exit(0);
    }
    
    this.router = new FailoverRouter(providers);
    
    console.log(chalk.green(`✅ Active providers: ${providers.map(p => p.name).join(', ')}`));
    console.log(chalk.cyan('\n💡 Commands:'));
    console.log(chalk.dim('  • help        - Show this help'));
    console.log(chalk.dim('  • mode        - Toggle between General Chat and Coding mode'));
    console.log(chalk.dim('  • analyze     - Analyze project (Coding mode)'));
    console.log(chalk.dim('  • list        - List files (Coding mode)'));
    console.log(chalk.dim('  • read <file> - Read a file (Coding mode)'));
    console.log(chalk.dim('  • context     - Show conversation history'));
    console.log(chalk.dim('  • clear       - Clear session'));
    console.log(chalk.dim('  • exit        - Quit\n'));
    
    console.log(chalk.yellow(`🎭 Current Mode: ${this.mode === 'coding' ? '💻 CODING' : '💬 GENERAL CHAT'}`));
    console.log(chalk.dim(`   Type "mode" to switch\n`));
    
    this.setupReadline();
  }
  
  async loadSession() {
    if (fs.existsSync(this.sessionFile)) {
      try {
        const content = fs.readFileSync(this.sessionFile, 'utf-8');
        const messages = this.parseSessionFile(content);
        this.conversationHistory = messages;
        console.log(chalk.dim(`💬 Loaded ${this.conversationHistory.length} messages\n`));
      } catch (error) {}
    }
  }
  
  parseSessionFile(content) {
    const messages = [];
    const lines = content.split('\n');
    let currentRole = null;
    let currentContent = '';
    let currentTimestamp = '';
    
    for (const line of lines) {
      if (line.startsWith('## 👤 USER')) {
        if (currentRole && currentContent) {
          messages.push({ 
            role: currentRole, 
            content: currentContent.trim(),
            timestamp: currentTimestamp 
          });
        }
        currentRole = 'user';
        currentContent = '';
        const match = line.match(/## 👤 USER - (.*)/);
        currentTimestamp = match ? match[1] : new Date().toISOString();
      } else if (line.startsWith('## 🤖 ASSISTANT')) {
        if (currentRole && currentContent) {
          messages.push({ 
            role: currentRole, 
            content: currentContent.trim(),
            timestamp: currentTimestamp 
          });
        }
        currentRole = 'assistant';
        currentContent = '';
        const match = line.match(/## 🤖 ASSISTANT - (.*)/);
        currentTimestamp = match ? match[1] : new Date().toISOString();
      } else if (!line.startsWith('---') && !line.startsWith('##')) {
        currentContent += line + '\n';
      }
    }
    
    if (currentRole && currentContent) {
      messages.push({ 
        role: currentRole, 
        content: currentContent.trim(),
        timestamp: currentTimestamp 
      });
    }
    
    return messages;
  }
  
  saveMessage(role, content) {
    const timestamp = new Date().toISOString();
    const roleEmoji = role === 'user' ? '👤' : '🤖';
    
    const message = `\n## ${roleEmoji} ${role.toUpperCase()} - ${timestamp}\n\n${content}\n---\n`;
    fs.appendFileSync(this.sessionFile, message);
    
    this.conversationHistory.push({ role, content, timestamp });
    
    if (this.conversationHistory.length > 100) {
      this.conversationHistory = this.conversationHistory.slice(-100);
      this.rewriteSessionFile();
    }
  }
  
  rewriteSessionFile() {
    let content = '';
    for (const msg of this.conversationHistory) {
      const roleEmoji = msg.role === 'user' ? '👤' : '🤖';
      content += `\n## ${roleEmoji} ${msg.role.toUpperCase()} - ${msg.timestamp}\n\n${msg.content}\n---\n`;
    }
    fs.writeFileSync(this.sessionFile, content);
  }
  
  showContext() {
    if (this.conversationHistory.length === 0) {
      console.log(chalk.dim('\n📝 No conversation history yet\n'));
    } else {
      console.log(chalk.cyan('\n📝 Conversation History:\n'));
      this.conversationHistory.slice(-10).forEach((msg, i) => {
        const roleIcon = msg.role === 'user' ? '👤' : '🤖';
        const time = new Date(msg.timestamp).toLocaleTimeString();
        const preview = msg.content.substring(0, 150);
        console.log(chalk.dim(`${roleIcon} ${msg.role} (${time}): ${preview}...\n`));
      });
      console.log(chalk.dim(`\nTotal messages: ${this.conversationHistory.length}\n`));
    }
  }
  
  clearSession() {
    this.conversationHistory = [];
    if (fs.existsSync(this.sessionFile)) {
      fs.unlinkSync(this.sessionFile);
    }
    console.log(chalk.green('\n🧹 Session cleared!\n'));
  }
  
  toggleMode() {
    this.mode = this.mode === 'coding' ? 'general' : 'coding';
    console.log(chalk.cyan(`\n🎭 Mode switched to: ${this.mode === 'coding' ? '💻 CODING MODE' : '💬 GENERAL CHAT MODE'}\n`));
    if (this.mode === 'coding') {
      console.log(chalk.dim('   In coding mode, I can read/write files and execute commands.'));
      console.log(chalk.dim('   Try: "create a React component", "fix the bug in server.js"\n'));
    } else {
      console.log(chalk.dim('   In general chat mode, I can answer questions, have conversations,'));
      console.log(chalk.dim('   explain concepts, help with learning, and more.\n'));
    }
  }
  
    setupReadline() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true
    });
    
    this.rl.setPrompt(chalk.magenta('💻 > '));
    this.rl.prompt();
    
    this.rl.on('line', async (input) => {
      const cmd = input.trim().toLowerCase();
      
      // Handle empty input
      if (cmd === '') {
        this.rl.prompt();
        return;
      }
      
      // Handle exit
      if (cmd === 'exit') {
        console.log(chalk.green('\n👋 Goodbye!\n'));
        this.rl.close();
        process.exit(0);
        return;
      }
      
      // Handle help
      if (cmd === 'help') {
        this.showHelp();
        this.rl.prompt();
        return;
      }
      
      // Handle mode
      if (cmd === 'mode') {
        this.toggleMode();
        this.rl.prompt();
        return;
      }
      
      // Handle clear
      if (cmd === 'clear') {
        this.clearSession();
        this.rl.prompt();
        return;
      }
      
      // Handle context
      if (cmd === 'context') {
        this.showContext();
        this.rl.prompt();
        return;
      }
      
      // Coding mode specific commands
      if (this.mode === 'coding') {
        if (cmd === 'analyze') {
          // Pause readline during async operation
          this.rl.pause();
          try {
            await this.analyzeProject();
          } catch (error) {
            console.log(chalk.red(`Error: ${error.message}`));
          }
          this.rl.resume();
          this.rl.prompt();
          return;
        }
        
        if (cmd === 'list') {
          this.rl.pause();
          try {
            await this.listFiles();
          } catch (error) {
            console.log(chalk.red(`Error: ${error.message}`));
          }
          this.rl.resume();
          this.rl.prompt();
          return;
        }
        
        if (cmd.startsWith('read ')) {
          const filePath = input.substring(5);
          this.rl.pause();
          try {
            await this.readFile(filePath);
          } catch (error) {
            console.log(chalk.red(`Error: ${error.message}`));
          }
          this.rl.resume();
          this.rl.prompt();
          return;
        }
      }
      
      // Process natural language request
      this.rl.pause();
      try {
        await this.processRequest(input);
      } catch (error) {
        console.log(chalk.red(`\n❌ Error: ${error.message}\n`));
      }
      this.rl.resume();
      this.rl.prompt();
    });
    
    this.rl.on('SIGINT', () => {
      console.log(chalk.yellow('\n\n👋 Goodbye!\n'));
      this.rl.close();
      process.exit(0);
    });
    
    // Handle readline errors without crashing
    this.rl.on('error', (err) => {
      console.log(chalk.red(`\nReadline error: ${err.message}\n`));
      this.rl.resume();
      this.rl.prompt();
    });
  }
  
    async processRequest(userInput) {
    console.log(chalk.dim(`\n🤔 Processing in ${this.mode === 'coding' ? 'CODING' : 'GENERAL'} mode...\n`));
    
    let fullPrompt = '';
    let systemPrompt = '';
    
    if (this.mode === 'coding') {
      // CODING MODE
      let context = '';
      if (this.projectConfig.trdPath && fs.existsSync(this.projectConfig.trdPath)) {
        const trdContent = fs.readFileSync(this.projectConfig.trdPath, 'utf-8');
        context += `${trdContent.substring(0, 3000)}\n\n`;
      }
      context += `Project has ${this.getFileCount()} files at ${this.projectPath}\n\n`;
      
      fullPrompt = `${context}\n\nUSER REQUEST: ${userInput}\n\nWrite actual code using FILE_PATH: path --- code --- format. Include imports, types, error handling.`;
      systemPrompt = "You are a senior engineer. Provide working code in CODING MODE. Use FILE_PATH format.";
    } else {
      // GENERAL CHAT MODE
      let context = '';
      if (this.conversationHistory.length > 0) {
        const recent = this.conversationHistory.slice(-3);
        for (const msg of recent) {
          context += `${msg.role}: ${msg.content.substring(0, 200)}\n\n`;
        }
      }
      fullPrompt = `${context}\n\nUSER: ${userInput}`;
      systemPrompt = "You are a helpful AI assistant. Respond naturally and conversationally. Be friendly and informative.";
    }
    
    try {
      const result = await this.router.execute(fullPrompt, systemPrompt);
      
      if (result.success) {
        this.saveMessage('user', userInput);
        this.saveMessage('assistant', result.response);
        
        console.log(chalk.white(`\n🤖 ${result.provider} (${result.duration}ms):\n`));
        
        if (this.mode === 'coding') {
          const filesCreated = await this.extractFilesFromResponse(result.response);
          if (filesCreated.length === 0) {
            const displayResponse = result.response.length > 2000 ? result.response.substring(0, 2000) + '\n...[truncated]' : result.response;
            console.log(displayResponse);
          } else {
            console.log(chalk.green(`\n✅ Created ${filesCreated.length} file(s):`));
            filesCreated.forEach(f => console.log(chalk.dim(`   📄 ${f}`)));
          }
        } else {
          console.log(result.response);
        }
        console.log(chalk.dim(`\n✅ Done\n`));
      } else {
        console.log(chalk.red('\n❌ Failed to get response\n'));
        if (result.attempts && result.attempts.length > 0) {
          result.attempts.forEach(a => {
            console.log(chalk.yellow(`   • ${a.provider}: ${a.error?.substring(0, 100) || 'Unknown error'}`));
          });
        }
        // Show a helpful message
        console.log(chalk.dim('\n💡 Tip: Make sure you have valid API keys. Run "npm run setup" to configure.\n'));
      }
    } catch (error) {
      console.log(chalk.red(`\n❌ Error: ${error.message}\n`));
      console.log(chalk.dim('\n💡 Tip: Check your internet connection and API keys.\n'));
    }
  }
  
  async extractFilesFromResponse(response) {
    const filesCreated = [];
    
    // Pattern 1: FILE_PATH: path\n---\ncode\n---
    const pattern1 = /FILE_PATH:\s*([^\n]+)\n---\n([\s\S]*?)\n---/gi;
    let match;
    
    while ((match = pattern1.exec(response)) !== null) {
      let filePath = match[1].trim();
      let content = match[2].trim();
      const fullPath = path.join(this.projectPath, filePath);
      
      try {
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(fullPath, content, 'utf-8');
        console.log(chalk.green(`✅ Created: ${filePath}`));
        filesCreated.push(filePath);
      } catch (error) {
        console.log(chalk.red(`❌ Failed: ${filePath} - ${error.message}`));
      }
    }
    
    // Pattern 2: ### `path`\n```code```
    if (filesCreated.length === 0) {
      const pattern2 = /###\s*`([^`]+)`\n```(?:\w+)?\n([\s\S]*?)```/gi;
      while ((match = pattern2.exec(response)) !== null) {
        let filePath = match[1].trim();
        let content = match[2].trim();
        const fullPath = path.join(this.projectPath, filePath);
        
        try {
          const dir = path.dirname(fullPath);
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          fs.writeFileSync(fullPath, content, 'utf-8');
          console.log(chalk.green(`✅ Created: ${filePath}`));
          filesCreated.push(filePath);
        } catch (error) {
          console.log(chalk.red(`❌ Failed: ${filePath}`));
        }
      }
    }
    
    return filesCreated;
  }
  
  showHelp() {
    console.log(chalk.cyan('\n📖 Help:\n'));
    console.log(chalk.yellow('Commands:'));
    console.log(chalk.dim('  help        - Show this help'));
    console.log(chalk.dim('  mode        - Toggle between General Chat and Coding mode'));
    console.log(chalk.dim('  context     - Show conversation history'));
    console.log(chalk.dim('  clear       - Clear session'));
    console.log(chalk.dim('  exit        - Quit\n'));
    
    if (this.mode === 'coding') {
      console.log(chalk.yellow('Coding Mode Commands:'));
      console.log(chalk.dim('  analyze     - Analyze project and TRD'));
      console.log(chalk.dim('  list        - List all files'));
      console.log(chalk.dim('  read <file> - Read a file\n'));
    }
    
    console.log(chalk.yellow('Examples:'));
    if (this.mode === 'coding') {
      console.log(chalk.dim('  create a React Button component'));
      console.log(chalk.dim('  fix the bug in server.js'));
      console.log(chalk.dim('  add error handling to the API'));
    } else {
      console.log(chalk.dim('  What is the capital of France?'));
      console.log(chalk.dim('  Explain quantum computing'));
      console.log(chalk.dim('  Tell me a joke'));
      console.log(chalk.dim('  How do I learn Python?'));
    }
    console.log('');
  }
  
  getFileCount() {
    let count = 0;
    const scan = (dir) => {
      try {
        const items = fs.readdirSync(dir);
        for (const item of items) {
          if (item === 'node_modules' || item === '.git' || item === '.ai-context') continue;
          const itemPath = path.join(dir, item);
          if (fs.statSync(itemPath).isDirectory()) {
            scan(itemPath);
          } else {
            count++;
          }
        }
      } catch (error) {}
    };
    scan(this.projectPath);
    return count;
  }
  
  async analyzeProject() {
    console.log(chalk.cyan('\n🔍 Analyzing project...\n'));
    
    const trdPath = this.projectConfig.trdPath;
    if (!trdPath || !fs.existsSync(trdPath)) {
      console.log(chalk.red('❌ TRD not found\n'));
      return;
    }
    
    const trdContent = fs.readFileSync(trdPath, 'utf-8');
    const fileCount = this.getFileCount();
    
    console.log(chalk.green(`✅ TRD: ${Math.round(trdContent.length / 1024)}KB, Files: ${fileCount}`));
    
    const prompt = `TRD: ${trdContent.substring(0, 4000)}\nProject has ${fileCount} files.\nProvide architecture summary and implementation plan.`;
    
    console.log(chalk.dim('\n📤 Sending...\n'));
    
    try {
      const result = await this.router.execute(prompt, "Provide detailed analysis.");
      
      if (result.success) {
        this.saveMessage('user', 'Analyze project');
        this.saveMessage('assistant', result.response.substring(0, 500));
        console.log(chalk.white(`\n🤖 ${result.provider}:\n`));
        console.log(result.response);
        console.log(chalk.dim(`\n✅ Complete\n`));
      }
    } catch (error) {
      console.log(chalk.red(`\n❌ Error: ${error.message}\n`));
    }
  }
  
  async listFiles() {
    console.log(chalk.cyan('\n📁 Files:\n'));
    const scan = (dir, prefix = '') => {
      try {
        const items = fs.readdirSync(dir);
        for (const item of items.slice(0, 30)) {
          if (item === 'node_modules' || item === '.git' || item === '.ai-context') continue;
          const itemPath = path.join(dir, item);
          if (fs.statSync(itemPath).isDirectory()) {
            console.log(chalk.yellow(`${prefix}📁 ${item}/`));
            scan(itemPath, prefix + '  ');
          } else {
            console.log(chalk.dim(`${prefix}📄 ${item}`));
          }
        }
      } catch (error) {}
    };
    scan(this.projectPath);
    console.log('');
  }
  
  async readFile(filePath) {
    const fullPath = path.join(this.projectPath, filePath);
    if (!fs.existsSync(fullPath)) {
      console.log(chalk.red(`\n❌ Not found: ${filePath}\n`));
      return;
    }
    
    const content = fs.readFileSync(fullPath, 'utf-8');
    console.log(chalk.cyan(`\n📄 ${filePath}:\n`));
    console.log(content);
    console.log('');
  }
}

module.exports = AICodingAssistant;

if (require.main === module) {
  const assistant = new AICodingAssistant();
  assistant.start().catch(console.error);
}