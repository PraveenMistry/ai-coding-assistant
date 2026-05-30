const { execSync } = require('child_process');
const fs = require('fs');
const chalk = require('chalk');

class Executor {
  static executeCommand(command) {
    try {
      console.log(chalk.blue(`\n🔧 Executing: ${command}`));
      const output = execSync(command, { 
        encoding: 'utf-8', 
        stdio: 'pipe',
        timeout: 30000  // 30 second timeout
      });
      if (output) console.log(output);
      return { success: true, output };
    } catch (error) {
      console.error(chalk.red(`❌ Command failed: ${error.message}`));
      return { success: false, output: error.message, error: true };
    }
  }
  
  static readFile(filepath) {
    try {
      if (!fs.existsSync(filepath)) {
        return { success: false, error: `File not found: ${filepath}` };
      }
      const content = fs.readFileSync(filepath, 'utf-8');
      console.log(chalk.blue(`\n📄 Content of ${filepath}:\n`));
      console.log(content);
      return { success: true, content };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  static writeFile(filepath, content) {
    try {
      const dir = require('path').dirname(filepath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(filepath, content, 'utf-8');
      console.log(chalk.green(`✅ Written to ${filepath}`));
      return { success: true };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to write ${filepath}: ${error.message}`));
      return { success: false, error: error.message };
    }
  }
  
  static listFiles(dir = '.') {
    try {
      const files = fs.readdirSync(dir);
      console.log(chalk.blue(`\n📁 Contents of ${dir}:\n`));
      files.slice(0, 30).forEach(file => {
        const stats = fs.statSync(`${dir}/${file}`);
        const icon = stats.isDirectory() ? '📁' : '📄';
        const size = stats.isFile() ? ` (${Math.round(stats.size / 1024)}KB)` : '';
        console.log(`   ${icon} ${file}${size}`);
      });
      if (files.length > 30) {
        console.log(chalk.dim(`   ... and ${files.length - 30} more files`));
      }
      return { success: true, files };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  static searchFiles(pattern, dir = '.') {
    try {
      const { execSync } = require('child_process');
      const output = execSync(`grep -r "${pattern}" "${dir}" --color=always 2>/dev/null || true`, { 
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      if (output.trim()) {
        console.log(output);
      } else {
        console.log(chalk.dim('No matches found'));
      }
      return { success: true, output };
    } catch (error) {
      console.log(chalk.dim('No matches found'));
      return { success: true, output: '' };
    }
  }
}

module.exports = { Executor };