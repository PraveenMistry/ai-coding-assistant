const chalk = require('chalk');
const ora = require('ora');

class FailoverRouter {
  constructor(providers) {
    this.providers = providers.filter(p => p !== null);
    this.currentIndex = 0;
    this.conversationHistory = [];  // Store conversation context
    this.maxHistoryLength = 5;     // Keep last 10 exchanges
    this.stats = new Map();
  }
  
  addToHistory(role, content) {
    // Truncate long responses
    const truncatedContent = content.length > 2000 ? content.substring(0, 2000) + '...' : content;
    this.conversationHistory.push({ role, content: truncatedContent, timestamp: Date.now() });
    
    if (this.conversationHistory.length > this.maxHistoryLength * 2) {
      this.conversationHistory = this.conversationHistory.slice(-this.maxHistoryLength * 2);
    }
  }
  
  getHistory() {
    // Return last N messages for context
    return this.conversationHistory.slice(-this.maxHistoryLength);
  }
  
  clearHistory() {
    this.conversationHistory = [];
    console.log(chalk.yellow('🧹 Conversation history cleared'));
  }
  
  async execute(prompt, systemPrompt) {
    for (const provider of this.providers) {
      const spinner = ora(`Using ${provider.name}...`).start();
      
      try {
        const startTime = Date.now();
        const response = await provider.request(prompt, systemPrompt);
        const duration = Date.now() - startTime;
        
        spinner.succeed(chalk.green(`${provider.name} responded in ${duration}ms`));
        
        return {
          success: true,
          provider: provider.name,
          response: response,
          duration: duration
        };
      } catch (error) {
        spinner.fail(chalk.red(`${provider.name} failed: ${error.message.substring(0, 80)}`));
        continue;
      }
    }
    
    return {
      success: false,
      response: null
    };
  }
  
  
  
  updateStats(provider, success, duration, error = null) {
    if (!this.stats.has(provider)) {
      this.stats.set(provider, { success: 0, failures: 0, totalDuration: 0 });
    }
    
    const stats = this.stats.get(provider);
    if (success) {
      stats.success++;
      stats.totalDuration += duration;
    } else {
      stats.failures++;
      stats.lastError = error;
    }
  }
  
  getStats() {
    const result = {};
    for (const [provider, stats] of this.stats) {
      result[provider] = {
        success: stats.success,
        failures: stats.failures,
        avgDuration: stats.success > 0 ? Math.round(stats.totalDuration / stats.success) : 0,
        lastError: stats.lastError
      };
    }
    return result;
  }
  
  printStats() {
    const stats = this.getStats();
    console.log(chalk.cyan('\n📊 Provider Statistics:'));
    if (Object.keys(stats).length === 0) {
      console.log(chalk.dim('   No requests made yet'));
    } else {
      for (const [provider, data] of Object.entries(stats)) {
        const status = data.failures > 3 ? '⚠️' : '✅';
        const successRate = data.success + data.failures > 0 
          ? Math.round((data.success / (data.success + data.failures)) * 100) 
          : 0;
        console.log(`   ${status} ${provider}: ${data.success} success, ${data.failures} failures (${successRate}% success), avg ${data.avgDuration}ms`);
      }
    }
  }
}

module.exports = { FailoverRouter };