// Base provider class that all providers extend
class BaseProvider {
  constructor(name, apiKey, model) {
    this.name = name;
    this.apiKey = apiKey;
    this.model = model;
    this.failureCount = 0;
    this.lastError = null;
  }
  
  async request(prompt, systemPrompt) {
    throw new Error(`request() method not implemented for provider: ${this.name}`);
  }
  
  isRateLimitError(error) {
    const message = error.message.toLowerCase();
    return message.includes('429') || 
           message.includes('rate limit') ||
           message.includes('quota') ||
           message.includes('too many requests') ||
           message.includes('resource exhausted');
  }
  
  recordSuccess() {
    this.failureCount = 0;
    this.lastError = null;
  }
  
  recordFailure(error) {
    this.failureCount++;
    this.lastError = error.message;
  }
  
  isHealthy() {
    return this.failureCount < 3;
  }
  
  getStatus() {
    return {
      name: this.name,
      healthy: this.isHealthy(),
      failures: this.failureCount,
      lastError: this.lastError
    };
  }
}

module.exports = { BaseProvider };