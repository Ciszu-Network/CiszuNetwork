import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * MuzicMania public/downloads/ (instaladores ignorados por Git, ~1,35 GB) se
 * sirve por API/GitHub Releases, no como asset estatico del Worker. Tras el
 * build de vinext se elimina del bundle de Cloudflare para no superar el limite
 * de 25 MiB por archivo ni inflar el deploy.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = path.join(root, '.cloudflare', 'output', 'v1', 'workers', 'default', 'assets');
const downloadsDir = path.join(assetsDir, 'downloads');

if (fs.existsSync(downloadsDir)) {
  fs.rmSync(downloadsDir, { recursive: true, force: true });
  console.log('[muzicmania] downloads/ excluido del bundle de Cloudflare Assets');
}
const ignoreFile = path.join(assetsDir, '.assetsignore');
if (fs.existsSync(assetsDir)) {
  const current = fs.existsSync(ignoreFile) ? fs.readFileSync(ignoreFile, 'utf8') : '';
  if (!/^downloads$/m.test(current)) {
    fs.writeFileSync(ignoreFile, `${current.trimEnd()}\ndownloads\n`);
  }
}
