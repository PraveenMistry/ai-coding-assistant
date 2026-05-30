const inquirer = require('inquirer');
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');
const open = require('open');

class SetupWizard {
  constructor() {
    this.envPath = path.join(process.cwd(), '.env');
    this.existingEnv = this.loadExistingEnv();
  }
  
  loadExistingEnv() {
    if (fs.existsSync(this.envPath)) {
      const content = fs.readFileSync(this.envPath, 'utf-8');
      const env = {};
      content.split('\n').forEach(line => {
        const [key, value] = line.split('=');
        if (key && value) env[key.trim()] = value.trim();
      });
      return env;
    }
    return {};
  }
  
    async run() {
    console.log(chalk.cyan('\n' + '='.repeat(60)));
    console.log(chalk.bold('🔧 AI Coding Assistant - Setup Wizard'));
    console.log(chalk.cyan('='.repeat(60)));
    
    // Check if already configured
    const hasKeys = this.existingEnv.GROQ_API_KEY || this.existingEnv.GEMINI_API_KEY || this.existingEnv.COHERE_API_KEY;
    let skipProviderConfig = false;
    
    if (hasKeys) {
      console.log(chalk.yellow('\n⚠️  Existing configuration found!\n'));
      const { action } = await inquirer.prompt([
        {
          type: 'list',
          name: 'action',
          message: 'What would you like to do?',
          choices: [
            { name: 'Keep existing configuration and continue', value: 'keep' },
            { name: 'Clear and reconfigure (reset all settings)', value: 'reset' },
            { name: 'Exit', value: 'exit' }
          ]
        }
      ]);
      
      if (action === 'exit') {
        console.log(chalk.green('\n👋 Goodbye!\n'));
        process.exit(0);
      }
      
      if (action === 'reset') {
        if (fs.existsSync(this.envPath)) {
          fs.unlinkSync(this.envPath);
          this.existingEnv = {};
        }
        console.log(chalk.green('✅ Configuration cleared!\n'));
        skipProviderConfig = false;
      } else {
        // Keep existing - skip provider configuration
        skipProviderConfig = true;
        console.log(chalk.green('✅ Keeping existing provider configuration.\n'));
      }
    }
    
    console.log(chalk.white('\n📋 This wizard will help you configure:'));
    console.log(chalk.dim('   1. AI providers (API keys)'));
    console.log(chalk.dim('   2. Your project settings\n'));
    
    // Step 1: Configure AI Providers (skip if keeping existing)
    if (!skipProviderConfig) {
      await this.configureProviders();
    } else {
      console.log(chalk.yellow('📡 Step 1: Skipping provider configuration (using existing keys)\n'));
    }
    
    // Step 2: Configure Project Settings (always run to update project path if needed)
    await this.configureProject();
    
    console.log(chalk.green('\n✅ Setup complete! Run "npm start" to begin.\n'));
  }
  
    async configureProviders() {
      console.log(chalk.yellow('\n📡 Step 1: Configure AI Providers\n'));
      
      const providerInfo = {
        groq: {
          name: 'Groq',
          freeTier: '10k tokens/minute',
          signupUrl: 'https://console.groq.com/keys',
          defaultModel: 'mixtral-8x7b-32768',
          recommended: true
        },
        gemini: {
          name: 'Google Gemini',
          freeTier: '60 requests/minute',
          signupUrl: 'https://aistudio.google.com/apikey',
          defaultModel: 'gemini-1.5-flash',
          recommended: true
        },
        cohere: {
          name: 'Cohere',
          freeTier: '100k tokens/month',
          signupUrl: 'https://dashboard.cohere.com/api-keys',
          defaultModel: 'command',
          recommended: false
        },
        huggingface: {
          name: 'Hugging Face',
          freeTier: '30k tokens/day',
          signupUrl: 'https://huggingface.co/settings/tokens',
          defaultModel: 'mistralai/Mistral-7B-Instruct-v0.2',
          recommended: false
        }
      };
      
      const { selectedProviders } = await inquirer.prompt([
        {
          type: 'checkbox',
          name: 'selectedProviders',
          message: 'Select providers to enable (at least one):',
          choices: Object.entries(providerInfo).map(([key, info]) => ({
            name: `${info.name} - ${chalk.dim(info.freeTier)} ${info.recommended ? chalk.green('(Recommended)') : ''}`,
            value: key,
            checked: this.existingEnv[`${key.toUpperCase()}_ENABLED`] === 'true' || key === 'groq'
          })),
          validate: (input) => input.length > 0 || 'You must select at least one provider'
        }
      ]);
      
      for (const provider of selectedProviders) {
        const info = providerInfo[provider];
        console.log(chalk.cyan(`\n📝 Configuring ${info.name}:`));
        console.log(chalk.dim(`   Free tier: ${info.freeTier}`));
        console.log(chalk.dim(`   Sign up: ${info.signupUrl}\n`));
        
        const { openBrowser } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'openBrowser',
            message: 'Open signup page in browser?',
            default: false
          }
        ]);
        
        if (openBrowser) {
          try {
            const { exec } = require('child_process');
            const openCommand = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open';
            exec(`${openCommand} ${info.signupUrl}`);
            console.log(chalk.dim(`   Browser opened to ${info.signupUrl}\n`));
          } catch (error) {
            console.log(chalk.dim(`   Please visit: ${info.signupUrl}\n`));
          }
        }
        
        const existingKey = this.existingEnv[`${provider.toUpperCase()}_API_KEY`];
        const { apiKey } = await inquirer.prompt([
          {
            type: 'password',
            name: 'apiKey',
            message: `Enter your ${info.name} API key${existingKey ? ' (press Enter to keep existing)' : ':'}`,
            validate: (input) => {
              if (!input && !existingKey) return 'API key is required';
              return true;
            }
          }
        ]);
        
        const finalKey = apiKey || existingKey;
        
        const { useCustomModel } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'useCustomModel',
            message: `Use default model (${info.defaultModel})?`,
            default: true
          }
        ]);
        
        let model = info.defaultModel;
        if (!useCustomModel) {
          const { customModel } = await inquirer.prompt([
            {
              type: 'input',
              name: 'customModel',
              message: 'Enter custom model name:',
              validate: input => input.length > 0
            }
          ]);
          model = customModel;
        }
        
        const { priority } = await inquirer.prompt([
          {
            type: 'number',
            name: 'priority',
            message: 'Priority (1=highest, lower number = tried first):',
            default: selectedProviders.indexOf(provider) + 1,
            validate: input => input > 0 && input < 100
          }
        ]);
        
        this.saveToEnv(`${provider.toUpperCase()}_API_KEY`, finalKey);
        this.saveToEnv(`${provider.toUpperCase()}_MODEL`, model);
        this.saveToEnv(`${provider.toUpperCase()}_PRIORITY`, priority);
        this.saveToEnv(`${provider.toUpperCase()}_ENABLED`, 'true');
      }
    }
  
    async configureProject() {
    console.log(chalk.yellow('\n📁 Step 2: Configure Project Settings\n'));
    
    const currentPath = this.existingEnv.PROJECT_PATH || process.cwd();
    console.log(chalk.dim(`   Current project path: ${currentPath}`));
    
    const { changePath } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'changePath',
        message: 'Change project path?',
        default: false
      }
    ]);
    
    let finalPath = currentPath;
    
    if (changePath) {
      const { projectPath } = await inquirer.prompt([
        {
          type: 'input',
          name: 'projectPath',
          message: 'Enter new project path:',
          default: currentPath,
          validate: (input) => {
            if (input && !fs.existsSync(input)) {
              return 'Path does not exist. Enter a valid path or press Enter to skip.';
            }
            return true;
          }
        }
      ]);
      
      if (projectPath && fs.existsSync(projectPath)) {
        finalPath = projectPath;
      }
    }
    
    this.saveToEnv('PROJECT_PATH', finalPath);
    console.log(chalk.dim(`   Project path set to: ${finalPath}`));
    
    const currentTrd = this.existingEnv.TRD_PATH || '';
    if (currentTrd) {
      console.log(chalk.dim(`   Current TRD path: ${currentTrd}`));
    }
    
    const { changeTrd } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'changeTrd',
        message: currentTrd ? 'Change TRD path?' : 'Add TRD path?',
        default: false
      }
    ]);
    
    if (changeTrd) {
      const { trdPath } = await inquirer.prompt([
        {
          type: 'input',
          name: 'trdPath',
          message: 'Path to TRD/Requirements document (optional, press Enter to skip):',
          default: currentTrd,
          validate: (input) => {
            if (input && !fs.existsSync(input)) {
              return 'File not found (press Enter to skip)';
            }
            return true;
          }
        }
      ]);
      
      if (trdPath && fs.existsSync(trdPath)) {
        this.saveToEnv('TRD_PATH', trdPath);
        console.log(chalk.dim(`   TRD path set to: ${trdPath}`));
      } else if (!trdPath && currentTrd) {
        // User wants to remove TRD path
        this.saveToEnv('TRD_PATH', '');
        console.log(chalk.dim('   TRD path removed'));
      }
    }
  }
  
  async configureContext() {
    console.log(chalk.yellow('\n🧠 Step 3: Configure Context Settings\n'));
    
    const { maxTokens } = await inquirer.prompt([
      {
        type: 'number',
        name: 'maxTokens',
        message: 'Max response tokens (lower = faster, cheaper):',
        default: parseInt(this.existingEnv.MAX_RESPONSE_TOKENS) || 1024,
        validate: input => input > 0 && input < 8000
      }
    ]);
    
    const { maxContext } = await inquirer.prompt([
      {
        type: 'number',
        name: 'maxContext',
        message: 'Max context size in characters (larger = more context, slower):',
        default: parseInt(this.existingEnv.MAX_CONTEXT_CHARS) || 8000,
        validate: input => input > 0 && input < 50000
      }
    ]);
    
    const { maxHistory } = await inquirer.prompt([
      {
        type: 'number',
        name: 'maxHistory',
        message: 'Number of previous messages to remember:',
        default: parseInt(this.existingEnv.MAX_HISTORY_MESSAGES) || 10,
        validate: input => input > 0 && input < 50
      }
    ]);
    
    const { enableIndexing } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'enableIndexing',
        message: 'Enable codebase indexing (helps find relevant code)?',
        default: this.existingEnv.ENABLE_CODEBASE_INDEX !== 'false'
      }
    ]);
    
    this.saveToEnv('MAX_RESPONSE_TOKENS', maxTokens);
    this.saveToEnv('MAX_CONTEXT_CHARS', maxContext);
    this.saveToEnv('MAX_HISTORY_MESSAGES', maxHistory);
    this.saveToEnv('ENABLE_CODEBASE_INDEX', enableIndexing);
  }
  
  async testConfiguration() {
    console.log(chalk.yellow('\n🧪 Step 4: Testing Configuration\n'));
    
    const { testNow } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'testNow',
        message: 'Test the configuration now?',
        default: true
      }
    ]);
    
    if (testNow) {
      const dotenv = require('dotenv');
      dotenv.config({ path: this.envPath });
      
      const { createProvider } = require('./providers');
      const { Config } = require('./config');
      
      const config = new Config(this.envPath);
      const providers = config.getActiveProviders();
      
      if (providers.length === 0) {
        console.log(chalk.red('❌ No active providers configured!'));
        return;
      }
      
      console.log(chalk.cyan('\nTesting providers:\n'));
      
      for (const providerConfig of providers) {
        try {
          const provider = createProvider(providerConfig);
          console.log(`   Testing ${provider.name}...`);
          const result = await provider.request('Say "OK" in one word', 'Be concise');
          if (result.includes('OK') || result.toLowerCase().includes('ok')) {
            console.log(chalk.green(`   ✅ ${provider.name} - Working!`));
          } else {
            console.log(chalk.yellow(`   ⚠️ ${provider.name} - Responded but unexpected format`));
          }
        } catch (error) {
          console.log(chalk.red(`   ❌ ${providerConfig.name} - Failed: ${error.message.substring(0, 50)}`));
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }
  
  saveToEnv(key, value) {
    let envContent = '';
    if (fs.existsSync(this.envPath)) {
      envContent = fs.readFileSync(this.envPath, 'utf-8');
    }
    
    const regex = new RegExp(`^${key}=.*$`, 'm');
    if (regex.test(envContent)) {
      envContent = envContent.replace(regex, `${key}=${value}`);
    } else {
      envContent += `\n${key}=${value}`;
    }
    
    fs.writeFileSync(this.envPath, envContent.trim());
  }
}

// Run setup
if (require.main === module) {
  const wizard = new SetupWizard();
  wizard.run().catch(console.error);
}

module.exports = { SetupWizard };