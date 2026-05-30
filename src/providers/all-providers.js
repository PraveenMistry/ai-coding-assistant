const { BaseProvider } = require('./base');


// 1. Google Gemini - USE CORRECT MODEL NAMES
class GeminiProvider extends BaseProvider {
  constructor(apiKey, model = 'gemini-3.5-flash') {  // Changed from gemini-1.5-flash to gemini-pro
    super('gemini', apiKey, model);
    this.baseURL = 'https://generativelanguage.googleapis.com/v1beta';
  }
  
  async request(prompt, systemPrompt, history = []) {
    // Truncate prompt if too long (max 3000 chars for free tier)
    const truncatedPrompt = prompt.length > 3000 ? prompt.substring(0, 3000) + '\n...[truncated]' : prompt;
    
    const url = `${this.baseURL}/models/${this.model}:generateContent?key=${this.apiKey}`;
    
    const contents = [];
    
    // Add history (limit to last 5 messages)
    const recentHistory = history.slice(-5);
    for (const msg of recentHistory) {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content.substring(0, 2000) }]  // Truncate history
      });
    }
    
    contents.push({
      role: 'user',
      parts: [{ text: systemPrompt + '\n\n' + truncatedPrompt }]
    });
    
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: contents,
        generationConfig: { 
          temperature: 0.7, 
          maxOutputTokens: 1024  // Reduced significantly
        }
      })
    });
    
    const data = await response.json();
    if (data.error) throw new Error(`Gemini: ${data.error.message}`);
    if (!data.candidates || !data.candidates[0]) throw new Error('Gemini: No response');
    return data.candidates[0].content.parts[0].text;
  }
}

// 2. OpenRouter - Add prompt truncation
class OpenRouterProvider extends BaseProvider {
  constructor(apiKey, model = 'deepseek/deepseek-chat') {
    super('openrouter', apiKey, model);
    this.baseURL = 'https://openrouter.ai/api/v1';
  }
  
  async request(prompt, systemPrompt, history = []) {
    // Truncate prompt to fit free tier limits (max 3000 tokens)
    const truncatedPrompt = prompt.length > 3000 ? prompt.substring(0, 3000) + '\n...[truncated]' : prompt;
    
    const messages = [
      { role: 'system', content: systemPrompt.substring(0, 1000) },  // Truncate system prompt
      ...history.slice(-3).map(msg => ({  // Only last 3 messages
        role: msg.role, 
        content: msg.content.substring(0, 1000)  // Truncate each message
      })),
      { role: 'user', content: truncatedPrompt }
    ];
    
    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://github.com/ai-code-assistant',
        'X-Title': 'AI Coding Assistant'
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 512,  // Reduced dramatically for free tier
        max_completion_tokens: 512
      })
    });
    
    const data = await response.json();
    if (!response.ok) {
      if (data.error?.message?.includes('credits') || data.error?.message?.includes('tokens')) {
        throw new Error(`OpenRouter: ${data.error.message}. Your prompt is too long for free tier. Try a shorter prompt.`);
      }
      throw new Error(`OpenRouter: ${data.error?.message || 'Unknown error'}`);
    }
    return data.choices[0].message.content;
  }
}

// 3. Groq - Working well
class GroqProvider extends BaseProvider {
  constructor(apiKey, model = 'mixtral-8x7b-32768') {
    super('groq', apiKey, model);
    this.baseURL = 'https://api.groq.com/openai/v1';
  }
  
  async request(prompt, systemPrompt, history = []) {
    const truncatedPrompt = prompt.length > 4000 ? prompt.substring(0, 4000) + '\n...[truncated]' : prompt;
    
    const messages = [
      { role: 'system', content: systemPrompt.substring(0, 1000) },
      ...history.slice(-5).map(msg => ({ role: msg.role, content: msg.content.substring(0, 1500) })),
      { role: 'user', content: truncatedPrompt }
    ];
    
    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 1024
      })
    });
    
    const data = await response.json();
    if (!response.ok) throw new Error(`Groq: ${data.error?.message || 'Unknown error'}`);
    return data.choices[0].message.content;
  }
}

// 4. Cerebras (Fixed API endpoint)
class CerebrasProvider extends BaseProvider {
  constructor(apiKey, model = 'llama2-7b') {
    super('cerebras', apiKey, model);
    this.baseURL = 'https://inference.cerebras.ai/v1';
  }
  
  async request(prompt, systemPrompt) {
    try {
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt.substring(0, 1000) },
            { role: 'user', content: prompt.substring(0, 3000) }
          ],
          max_tokens: 1024
        })
      });
      
      if (!response.ok) throw new Error(`Cerebras: HTTP ${response.status}`);
      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      throw new Error(`Cerebras: ${error.message}`);
    }
  }
}

// 5. Cohere (100k tokens/month free)
class CohereProvider extends BaseProvider {
  constructor(apiKey, model = 'command') {
    super('cohere', apiKey, model);
    this.baseURL = 'https://api.cohere.ai/v1';
  }
  
  async request(prompt, systemPrompt) {
    const response = await fetch(`${this.baseURL}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.model,
        prompt: systemPrompt + '\n\n' + prompt.substring(0, 3000),
        max_tokens: 1024,
        temperature: 0.7
      })
    });
    
    const data = await response.json();
    if (data.message) throw new Error(`Cohere: ${data.message}`);
    return data.generations[0].text;
  }
}

// Keep other providers but add history support
class TogetherAIProvider extends BaseProvider {
  constructor(apiKey, model = 'mistralai/Mixtral-8x7B-Instruct-v0.1') {
    super('together', apiKey, model);
    this.baseURL = 'https://api.together.xyz/v1';
  }
  
  async request(prompt, systemPrompt, history = []) {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map(msg => ({ role: msg.role, content: msg.content })),
      { role: 'user', content: prompt }
    ];
    
    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 1024
      })
    });
    
    const data = await response.json();
    if (!response.ok) throw new Error(`Together: ${data.error?.message || 'Unknown error'}`);
    return data.choices[0].message.content;
  }
}

// Add placeholder for other providers with history support
class DeepInfraProvider extends BaseProvider {
  constructor(apiKey, model = 'mistralai/Mixtral-8x7B-Instruct-v0.1') {
    super('deepinfra', apiKey, model);
    this.baseURL = 'https://api.deepinfra.com/v1/openai';
  }
  
  async request(prompt, systemPrompt, history = []) {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map(msg => ({ role: msg.role, content: msg.content })),
      { role: 'user', content: prompt }
    ];
    
    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        max_tokens: 1024
      })
    });
    
    const data = await response.json();
    if (!response.ok) throw new Error(`DeepInfra: ${data.error || 'Unknown error'}`);
    return data.choices[0].message.content;
  }
}

class LeptonProvider extends BaseProvider {
  constructor(apiKey, model = 'mixtral-8x7b') {
    super('lepton', apiKey, model);
    this.baseURL = 'https://llama2-7b.lepton.run/api/v1';
  }
  
  async request(prompt, systemPrompt, history = []) {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map(msg => ({ role: msg.role, content: msg.content })),
      { role: 'user', content: prompt }
    ];
    
    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        max_tokens: 1024
      })
    });
    
    const data = await response.json();
    if (!response.ok) throw new Error(`Lepton: ${data.error || 'Unknown error'}`);
    return data.choices[0].message.content;
  }
}

// Hugging Face (30k tokens/day free)
class HuggingFaceProvider extends BaseProvider {
  constructor(apiKey, model = 'mistralai/Mistral-7B-Instruct-v0.2') {
    super('huggingface', apiKey, model);
    this.baseURL = 'https://api-inference.huggingface.co/models';
  }
  
  async request(prompt, systemPrompt) {
    const response = await fetch(`${this.baseURL}/${this.model}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        inputs: `<s>[INST] ${systemPrompt}\n\n${prompt.substring(0, 3000)} [/INST]`,
        parameters: { max_new_tokens: 1024, temperature: 0.7 }
      })
    });
    
    const data = await response.json();
    if (!response.ok) throw new Error(`HuggingFace: ${data.error || 'Unknown error'}`);
    return Array.isArray(data) ? data[0].generated_text : data.generated_text;
  }
}

module.exports = {
  GeminiProvider,
  OpenRouterProvider,
  GroqProvider,
  CerebrasProvider,
  CohereProvider,
  TogetherAIProvider,
  DeepInfraProvider,
  LeptonProvider,
  HuggingFaceProvider
};