const {
  GeminiProvider,
  OpenRouterProvider,
  GroqProvider,
  CerebrasProvider,
  CohereProvider,
  TogetherAIProvider,
  DeepInfraProvider,
  LeptonProvider,
  HuggingFaceProvider
} = require('./all-providers');

function createProvider(config) {
  const providers = {
    'gemini': (cfg) => new GeminiProvider(cfg.apiKey, cfg.model),
    'openrouter': (cfg) => new OpenRouterProvider(cfg.apiKey, cfg.model),
    'groq': (cfg) => new GroqProvider(cfg.apiKey, cfg.model),
    'cerebras': (cfg) => new CerebrasProvider(cfg.apiKey, cfg.model),
    'cohere': (cfg) => new CohereProvider(cfg.apiKey, cfg.model),
    'together': (cfg) => new TogetherAIProvider(cfg.apiKey, cfg.model),
    'deepinfra': (cfg) => new DeepInfraProvider(cfg.apiKey, cfg.model),
    'lepton': (cfg) => new LeptonProvider(cfg.apiKey, cfg.model),
    'huggingface': (cfg) => new HuggingFaceProvider(cfg.apiKey, cfg.model)
  };
  
  const providerFactory = providers[config.name];
  if (!providerFactory) {
    console.log(`⚠️  Unknown provider: ${config.name}`);
    return null;
  }
  
  return providerFactory(config);
}

function getAvailableProviders() {
  return [
    'gemini', 'openrouter', 'groq', 'cerebras', 'cohere',
    'together', 'deepinfra', 'lepton', 'huggingface'
  ];
}

function getProviderHelp() {
  return {
    gemini: {
      name: 'Google Gemini',
      freeTier: '250k tokens/min',
      signupUrl: 'https://aistudio.google.com/apikey',
      envVars: ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_PRIORITY', 'GEMINI_ENABLED'],
      defaultModel: 'gemini-1.5-flash'
    },
    openrouter: {
      name: 'OpenRouter',
      freeTier: '20 req/min + $5 credit',
      signupUrl: 'https://openrouter.ai/keys',
      envVars: ['OPENROUTER_API_KEY', 'OPENROUTER_MODEL', 'OPENROUTER_PRIORITY', 'OPENROUTER_ENABLED'],
      defaultModel: 'deepseek/deepseek-chat'
    },
    groq: {
      name: 'Groq',
      freeTier: '10k tokens/min',
      signupUrl: 'https://console.groq.com/keys',
      envVars: ['GROQ_API_KEY', 'GROQ_MODEL', 'GROQ_PRIORITY', 'GROQ_ENABLED'],
      defaultModel: 'mixtral-8x7b-32768'
    },
    cerebras: {
      name: 'Cerebras',
      freeTier: 'Unlimited (rate limited)',
      signupUrl: 'https://inference.cerebras.ai',
      envVars: ['CEREBRAS_API_KEY', 'CEREBRAS_MODEL', 'CEREBRAS_PRIORITY', 'CEREBRAS_ENABLED'],
      defaultModel: 'llama2-7b'
    },
    cohere: {
      name: 'Cohere',
      freeTier: '100k tokens/month',
      signupUrl: 'https://dashboard.cohere.com/api-keys',
      envVars: ['COHERE_API_KEY', 'COHERE_MODEL', 'COHERE_PRIORITY', 'COHERE_ENABLED'],
      defaultModel: 'command'
    },
    together: {
      name: 'Together.ai',
      freeTier: '$5 free credit',
      signupUrl: 'https://together.ai',
      envVars: ['TOGETHER_API_KEY', 'TOGETHER_MODEL', 'TOGETHER_PRIORITY', 'TOGETHER_ENABLED'],
      defaultModel: 'mistralai/Mixtral-8x7B-Instruct-v0.1'
    },
    deepinfra: {
      name: 'DeepInfra',
      freeTier: '10k tokens/day',
      signupUrl: 'https://deepinfra.com',
      envVars: ['DEEPINFRA_API_KEY', 'DEEPINFRA_MODEL', 'DEEPINFRA_PRIORITY', 'DEEPINFRA_ENABLED'],
      defaultModel: 'mistralai/Mixtral-8x7B-Instruct-v0.1'
    },
    lepton: {
      name: 'Lepton AI',
      freeTier: '100 req/day',
      signupUrl: 'https://lepton.ai',
      envVars: ['LEPTON_API_KEY', 'LEPTON_MODEL', 'LEPTON_PRIORITY', 'LEPTON_ENABLED'],
      defaultModel: 'mixtral-8x7b'
    },
    huggingface: {
      name: 'Hugging Face',
      freeTier: '30k tokens/day',
      signupUrl: 'https://huggingface.co/settings/tokens',
      envVars: ['HUGGINGFACE_API_KEY', 'HUGGINGFACE_MODEL', 'HUGGINGFACE_PRIORITY', 'HUGGINGFACE_ENABLED'],
      defaultModel: 'mistralai/Mistral-7B-Instruct-v0.2'
    }
  };
}

module.exports = { createProvider, getAvailableProviders, getProviderHelp };
