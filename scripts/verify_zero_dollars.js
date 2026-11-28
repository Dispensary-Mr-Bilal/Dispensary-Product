const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) results = results.concat(walk(full));
    else if (file.endsWith('.js') || file.endsWith('.jsx')) results.push(full);
  }
  return results;
}

const files = walk('src');
const remainingDollar = [];

for (const f of files) {
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    // Look for unintended dollar currency patterns:
    if (
      /['"]\s*\$\s*['"]/.test(line) ||
      />\s*\$(?!\{)\s*[{0-9]/.test(line) ||
      /\$\$\{/.test(line) ||
      /\(\s*\$\s*\)/.test(line) ||
      /\$\s*USD/i.test(line) ||
      /US\s*Dollar/i.test(line) ||
      /currency\s*=\s*['"]\s*\$\s*['"]/.test(line) ||
      /currency\s*\|\|\s*['"]\s*\$\s*['"]/.test(line)
    ) {
      remainingDollar.push({ file: f.replace(/\\/g, '/'), line: idx + 1, text: line.trim() });
    }
  });
}

console.log('=== REMAINING UNINTENDED DOLLAR CURRENCY OCCURRENCES ===');
console.log('Count:', remainingDollar.length);
remainingDollar.forEach(d => console.log(`${d.file}:${d.line} ${d.text}`));
if (remainingDollar.length === 0) {
  console.log('SUCCESS: Zero unintended dollar currency symbols found across src/!\n');
} else {
  process.exit(1);
}
