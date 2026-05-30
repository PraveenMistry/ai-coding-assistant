const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { getAvailableProviders } = require('./providers');

class Config {
  constructor(configPath = '.env') {
    this.configPath = path.resolve(process.cwd(), configPath);
    this.validProviders = getAvailableProviders();
    this.load();
  }
  
  load() {
    if (fs.existsSync(this.configPath)) {
      dotenv.config({ path: this.configPath });
    }
    this.providers = this.loadProviders();
    this.projectConfig = this.loadProjectConfig();
  }
  
  isValidApiKey(key) {
    if (!key || key.trim() === '') return false;
    if (key.includes('your_key_here')) return false;
    if (key.includes('your_actual')) return false;
    if (key.includes('placeholder')) return false;
    if (key.length < 10) return false;
    return true;
  }
  
  loadProviders() {
    const providers = [];
    const providerConfigs = [
      { name: 'groq', envKey: 'GROQ_API_KEY', modelKey: 'GROQ_MODEL', defaultModel: 'mixtral-8x7b-32768', enabledKey: 'GROQ_ENABLED' },
      { name: 'gemini', envKey: 'GEMINI_API_KEY', modelKey: 'GEMINI_MODEL', defaultModel: 'gemini-1.5-flash', enabledKey: 'GEMINI_ENABLED' },
      { name: 'openrouter', envKey: 'OPENROUTER_API_KEY', modelKey: 'OPENROUTER_MODEL', defaultModel: 'deepseek/deepseek-chat', enabledKey: 'OPENROUTER_ENABLED' },
      { name: 'cerebras', envKey: 'CEREBRAS_API_KEY', modelKey: 'CEREBRAS_MODEL', defaultModel: 'llama2-7b', enabledKey: 'CEREBRAS_ENABLED' },
      { name: 'cohere', envKey: 'COHERE_API_KEY', modelKey: 'COHERE_MODEL', defaultModel: 'command', enabledKey: 'COHERE_ENABLED' },
      { name: 'together', envKey: 'TOGETHER_API_KEY', modelKey: 'TOGETHER_MODEL', defaultModel: 'mistralai/Mixtral-8x7B-Instruct-v0.1', enabledKey: 'TOGETHER_ENABLED' },
      { name: 'deepinfra', envKey: 'DEEPINFRA_API_KEY', modelKey: 'DEEPINFRA_MODEL', defaultModel: 'mistralai/Mixtral-8x7B-Instruct-v0.1', enabledKey: 'DEEPINFRA_ENABLED' },
      { name: 'lepton', envKey: 'LEPTON_API_KEY', modelKey: 'LEPTON_MODEL', defaultModel: 'mixtral-8x7b', enabledKey: 'LEPTON_ENABLED' },
      { name: 'huggingface', envKey: 'HUGGINGFACE_API_KEY', modelKey: 'HUGGINGFACE_MODEL', defaultModel: 'mistralai/Mistral-7B-Instruct-v0.2', enabledKey: 'HUGGINGFACE_ENABLED' }
    ];
    
    for (const cfg of providerConfigs) {
      // Check if provider is explicitly enabled (must be 'true')
      const isEnabled = process.env[cfg.enabledKey] === 'true';
      
      if (!isEnabled) {
        if (process.env[cfg.enabledKey] === 'false') {
          console.log(`⏭️  Skipping ${cfg.name} (disabled in .env)`);
        }
        continue;
      }
      
      const apiKey = process.env[cfg.envKey];
      
      if (this.isValidApiKey(apiKey)) {
        providers.push({
          name: cfg.name,
          apiKey: apiKey,
          model: process.env[cfg.modelKey] || cfg.defaultModel,
          priority: parseInt(process.env[`${cfg.name.toUpperCase()}_PRIORITY`]) || 999
        });
        console.log(`✅ Loaded provider: ${cfg.name}`);
      } else {
        console.log(`⚠️  ${cfg.name} enabled but no valid API key found. Get key from: ${cfg.name === 'groq' ? 'https://console.groq.com/keys' : ''}`);
      }
    }
    
    providers.sort((a, b) => a.priority - b.priority);
    return providers;
  }
  
  loadProjectConfig() {
    return {
      projectPath: process.env.PROJECT_PATH || process.cwd(),
      trdPath: process.env.TRD_PATH || null,
      maxResponseTokens: parseInt(process.env.MAX_RESPONSE_TOKENS) || 1024,
      maxContextChars: parseInt(process.env.MAX_CONTEXT_CHARS) || 6000,
      maxHistoryMessages: parseInt(process.env.MAX_HISTORY_MESSAGES) || 10,
      maxRelevantFiles: parseInt(process.env.MAX_RELEVANT_FILES) || 3,
      enableCodebaseIndex: process.env.ENABLE_CODEBASE_INDEX !== 'false'
    };
  }

  getProjectConfig() {
    return this.projectConfig;
  }

  getActiveProviders() {
    return this.providers;
  }
  
  isConfigured() {
    return this.providers.length > 0;
  }
  
  getProviderCount() {
    return this.providers.length;
  }
  
  getProviderNames() {
    return this.providers.map(p => p.name);
  }
}

module.exports = { Config };
