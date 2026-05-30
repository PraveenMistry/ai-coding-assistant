#!/usr/bin/env node

const { program } = require('commander');
const { setupWizard } = require('../src/setup');

program
  .version('2.0.0')
  .description('AI Coding Assistant with Persistent Context')
  .option('-s, --setup', 'Run setup wizard to configure API keys')
  .parse(process.argv);

const options = program.opts();

async function main() {
  if (options.setup) {
    await setupWizard();
    return;
  }
  
  const AICodingAssistant = require('../src/cli');
  const assistant = new AICodingAssistant();
  
  // This should keep the process alive
  await assistant.start();
}

process.on('beforeExit', (code) => {
  console.log('Process would exit with code:', code);
  // Don't exit if we have a readline interface
  if (require('../src/cli').rl) {
    console.log('Keeping process alive...');
    process.stdin.resume();
  }
});

// Handle uncaught errors without exiting
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught error:', error.message);
  // Don't exit - let the user continue
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled rejection:', reason);
  // Don't exit - let the user continue
});

main().catch(error => {
  console.error('❌ Fatal error:', error.message);
  // Don't exit immediately on error
  setTimeout(() => process.exit(1), 1000);
});

// Keep alive
setInterval(() => {}, 1000);