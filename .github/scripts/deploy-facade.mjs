/**
 * Ensambla y despliega la fachada Pages `ciszu-facade` con assets estaticos
 * espejados de las 4 webs. Los assets espejados se sirven directo desde Pages
 * (gratis, sin invocar la Function) y se excluyen en `_routes.json`.
 *
 * Uso:
 *   node .github/scripts/deploy-facade.mjs            # solo ensambla el dist temporal
 *   node .github/scripts/deploy-facade.mjs --deploy   # ensambla y despliega en Cloudflare Pages
 *
 * Requiere builds previos (build:vinext) de las 4 webs en
 * projects/<web>/website/.cloudflare/output/v1/workers/default/assets (MuzicMania en projects/ciszugames/muzicmania/website).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEBS = ['ciszu', 'ciszukoantony', 'ciszubot', 'muzicmania'];
// MuzicMania vive anidada en projects/ciszugames; el resto en projects/<web>.
const WEB_PROJECT_DIRS = {
  ciszu: ['projects', 'ciszu'],
  ciszukoantony: ['projects', 'ciszukoantony'],
  ciszubot: ['projects', 'ciszubot'],
  muzicmania: ['projects', 'ciszugames', 'muzicmania'],
};
const DIST = path.join(ROOT, '.opencode', 'temp', 'deepseek', 'facade-dist');
const FACADE_WORKER = path.join(ROOT, 'projects', 'ciszu', 'facade', '_worker.js');
const ACCOUNT_ID = '15998e7d30c91f76da162eadfd6748f2';
const PROJECT_NAME = 'ciszu-facade';

// Prefijos/archivos con contenido identico entre webs (se verifica antes de
// copiar; si aparece un conflicto se aborta para no servir contenido cruzado).
const MIRROR_PREFIXES = [
  '_next/static/',
  'shared/',
  'flags/',
  'musicboard/covers/',
  'brand-logos/',
  'music/',
  'tech/',
];
const MIRROR_FILES = ['sw.js', 'ads.txt', 'googlee80184b098ac19ab.html'];

const ROUTES_JSON = {
  version: 1,
  include: ['/*'],
  exclude: [
    '/_next/static/*',
    '/shared/*',
    '/flags/*',
    '/musicboard/covers/*',
    '/brand-logos/*',
    '/music/*',
    '/tech/*',
    '/sw.js',
    '/ads.txt',
    '/googlee80184b098ac19ab.html',
  ],
};

const HEADERS_FILE = `# Assets espejados de las 4 webs (servidos por Pages sin invocar Functions)
/_next/static/*
  Cache-Control: public, max-age=31536000, immutable
/shared/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/flags/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000
/musicboard/covers/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/brand-logos/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/music/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/tech/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/sw.js
  Cache-Control: no-cache
`;

function matchesMirror(rel) {
  return MIRROR_FILES.includes(rel) || MIRROR_PREFIXES.some((prefix) => rel.startsWith(prefix));
}

function walk(dir, rel = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (relPath === '_vinext' || relPath === '.vite') continue;
      out.push(...walk(full, relPath));
    } else if (matchesMirror(relPath)) {
      out.push({ rel: relPath, full });
    }
  }
  return out;
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function assemble() {
  const byPath = new Map();
  const conflicts = [];

  for (const web of WEBS) {
    const assetsDir = path.join(
      ROOT,
      ...WEB_PROJECT_DIRS[web],
      'website',
      '.cloudflare',
      'output',
      'v1',
      'workers',
      'default',
      'assets',
    );
    if (!fs.existsSync(assetsDir)) {
      throw new Error(`Falta el build de ${web}: ${assetsDir}`);
    }
    for (const entry of walk(assetsDir)) {
      const previous = byPath.get(entry.rel);
      if (!previous) {
        byPath.set(entry.rel, { ...entry, web, hash: null });
        continue;
      }
      const hashPrev = previous.hash ?? (previous.hash = sha256(previous.full));
      const hashCur = sha256(entry.full);
      if (hashPrev !== hashCur) {
        conflicts.push({ rel: entry.rel, webs: [previous.web, web] });
      }
    }
  }

  if (conflicts.length > 0) {
    console.error('Conflictos de contenido en rutas espejadas; no se despliega la fachada:');
    for (const c of conflicts.slice(0, 40)) console.error(`  ${c.rel} (${c.webs.join(' vs ')})`);
    process.exit(1);
  }

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  for (const entry of byPath.values()) {
    const target = path.join(DIST, ...entry.rel.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(entry.full, target);
  }
  const digest = crypto.createHash('sha256');
  for (const rel of [...byPath.keys()].sort()) {
    digest.update(rel).update('\0').update(sha256(byPath.get(rel).full)).update('\n');
  }
  const buildId = digest.digest('hex').slice(0, 16);
  const workerSource = fs
    .readFileSync(FACADE_WORKER, 'utf8')
    .replaceAll('__FACADE_BUILD_ID__', buildId);
  fs.writeFileSync(path.join(DIST, '_worker.js'), workerSource);
  fs.writeFileSync(path.join(DIST, '_routes.json'), JSON.stringify(ROUTES_JSON, null, 2) + '\n');
  fs.writeFileSync(path.join(DIST, '_headers'), HEADERS_FILE);

  console.log(
    `[facade] ensamblado: ${byPath.size} archivos espejados (${( [...byPath.values()].reduce((sum, e) => sum + fs.statSync(e.full).size, 0) / 1048576).toFixed(2)} MiB) build=${buildId} en ${DIST}`,
  );
}

function deploy() {
  const token = (process.env.CLOUDFLARE_API_TOKEN || '').replace(/^\uFEFF/, '').trim();
  if (!token) throw new Error('CLOUDFLARE_API_TOKEN no está en el entorno.');
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || ACCOUNT_ID).trim();
  const pnpmDir = path.join(ROOT, 'node_modules', '.pnpm');
  const wranglerPkg = fs
    .readdirSync(pnpmDir)
    .filter((name) => name.startsWith('wrangler@'))
    .map((name) => path.join(pnpmDir, name, 'node_modules', 'wrangler', 'bin', 'wrangler.js'))
    .find((candidate) => fs.existsSync(candidate));
  if (!wranglerPkg) throw new Error('No se encontró el CLI wrangler instalado en node_modules.');
  const env = {
    ...process.env,
    CLOUDFLARE_API_TOKEN: token,
    CLOUDFLARE_ACCOUNT_ID: accountId,
  };
  execFileSync(
    process.execPath,
    [wranglerPkg, 'pages', 'deploy', DIST, `--project-name=${PROJECT_NAME}`, '--branch=main', '--commit-dirty=true'],
    { stdio: 'inherit', cwd: ROOT, env },
  );
}

try {
  assemble();
  if (process.argv.includes('--deploy')) deploy();
} catch (err) {
  console.error('[facade] ERROR:', err && err.message ? err.message : err);
  process.exit(1);
}
