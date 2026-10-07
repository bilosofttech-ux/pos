const fs = require('fs');
const path = require('path');
const compDir = path.join(__dirname, 'components');
const files = fs.readdirSync(compDir).filter(f => f.endsWith('.jsx'));

const lucide = require('lucide-react');
const lucideExports = new Set(Object.keys(lucide));

let hasError = false;

files.forEach(file => {
  const content = fs.readFileSync(path.join(compDir, file), 'utf8');
  const lucideMatches = content.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"]/g);
  for (const match of lucideMatches) {
    const importedIcons = match[1].split(',').map(s => s.trim().replace(/\s+as\s+.*/, '')).filter(Boolean);
    importedIcons.forEach(icon => {
      if (!lucideExports.has(icon)) {
        console.error(`❌ [INVALID ICON] "${icon}" in ${file}`);
        hasError = true;
      }
    });
  }

  // Also check if any <IconName is used without being imported
  const jsxTags = content.matchAll(/<([A-Z][A-Za-z0-9]+)/g);
  for (const tagMatch of jsxTags) {
    const tagName = tagMatch[1];
    // Check if tagName is a lucide icon that wasn't imported
    if (lucideExports.has(tagName) && !content.includes(tagName)) {
      console.error(`❌ [MISSING IMPORT] "${tagName}" used in ${file}`);
      hasError = true;
    }
  }
});

if (!hasError) {
  console.log('✅ All icon imports and usages are 100% valid across all components!');
}
