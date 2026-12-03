import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, '..');
const srcDir = path.join(clientRoot, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const destDir = path.join(clientRoot, 'public', 'mediapipe', 'wasm');

if (fs.existsSync(srcDir)) {
  fs.mkdirSync(destDir, { recursive: true });
  fs.cpSync(srcDir, destDir, { recursive: true, force: true });
}
