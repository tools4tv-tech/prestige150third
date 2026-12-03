// Copies the static site into dist/ so hosts that expect a build output folder can serve it.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const include = ['index.html', 'thank-you.html', 'privacy-policy.html', 'terms-and-conditions.html', 'robots.txt', 'sitemap.xml', 'css', 'js', 'assets'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const item of include) {
  const src = path.join(root, item);
  if (!fs.existsSync(src)) {
    console.error(`Missing ${item}`);
    process.exit(1);
  }
  fs.cpSync(src, path.join(out, item), { recursive: true });
}

console.log(`Copied ${include.length} items to dist/`);
