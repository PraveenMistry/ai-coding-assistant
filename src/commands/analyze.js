const fs = require('fs');
const path = require('path');

async function analyzeProject(projectPath) {
  console.log(chalk.cyan('\n🔍 Project Analysis\n'));
  
  const results = {
    structure: {},
    files: [],
    tech: {},
    requirements: []
  };
  
  // Analyze structure
  function scanDir(dir, depth = 0) {
    if (depth > 2) return;
    const items = fs.readdirSync(dir);
    for (const item of items.slice(0, 50)) {
      const itemPath = path.join(dir, item);
      if (fs.statSync(itemPath).isDirectory() && !item.includes('node_modules')) {
        results.structure[item] = { type: 'dir', children: {} };
        scanDir(itemPath, depth + 1);
      } else if (item.match(/\.(js|ts|py|java|go)$/)) {
        results.files.push(itemPath);
      }
    }
  }
  
  scanDir(projectPath);
  
  // Find key files
  const packageJson = path.join(projectPath, 'package.json');
  if (fs.existsSync(packageJson)) {
    const pkg = JSON.parse(fs.readFileSync(packageJson, 'utf-8'));
    results.tech = {
      framework: pkg.dependencies?.express ? 'Express' : 'Unknown',
      database: pkg.dependencies?.prisma ? 'Prisma' : pkg.dependencies?.mongoose ? 'MongoDB' : 'Unknown'
    };
  }
  
  return results;
}

module.exports = { analyzeProject };