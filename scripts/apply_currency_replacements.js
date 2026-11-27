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

const files = walk('src/app');

let totalReplaced = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  // 1. Replace ($) or ($USD) in labels / text
  content = content.replace(/\(\$\)/g, '(Rs.)');
  content = content.replace(/\(\$USD\)/g, '(Rs.)');
  content = content.replace(/Amount in \$/g, 'Amount in Rs.');
  content = content.replace(/Fee \(\$\)/g, 'Fee (Rs.)');
  content = content.replace(/Cost \(\$\)/g, 'Cost (Rs.)');
  content = content.replace(/Price \(\$\)/g, 'Price (Rs.)');
  content = content.replace(/Salary \(\$\)/g, 'Salary (Rs.)');

  // 2. Replace hardcoded currency symbol in JSX text / spans
  // E.g.: >${parseFloat(...) -> >Rs. ${parseFloat(...)
  content = content.replace(/>\s*\$\s*\{/g, '>Rs. {');
  content = content.replace(/Opening Cash:\s*\$\s*\{/g, 'Opening Cash: Rs. {');
  content = content.replace(/Opening Float:\s*<\s*strong\s*>\s*\$\s*\{/g, 'Opening Float: <strong>Rs. {');
  content = content.replace(/Sell:\s*<\s*strong[^>]*>\s*\$\s*\{/g, (m) => m.replace('$', 'Rs. '));
  content = content.replace(/Fee:<\/span><span[^>]*>\s*\$\s*\{/g, (m) => m.replace('$', 'Rs. '));
  content = content.replace(/Basic Salary:\s*<\s*strong[^>]*>\s*\$\s*\{/g, (m) => m.replace('$', 'Rs. '));

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    console.log(`Updated currency in ${file.replace(/\\/g, '/')}`);
    totalReplaced++;
  }
}

console.log(`Total files updated: ${totalReplaced}`);
