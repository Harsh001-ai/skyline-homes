import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

function copyDir(srcRel, destRel) {
  const src = path.join(root, srcRel);
  const dest = path.join(root, destRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing vendor source: ${srcRel}`);
  }
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, {
    recursive: true,
    force: true,
    filter: (p) => !p.endsWith('.ts') && !p.endsWith('.map'),
  });
  console.log(`Copied ${srcRel} -> ${destRel}`);
}

copyDir('node_modules/three/build', 'public/vendor/three/build');
copyDir('node_modules/three/examples/jsm', 'public/vendor/three/examples/jsm');
console.log('Vendor assets ready in public/vendor/');
