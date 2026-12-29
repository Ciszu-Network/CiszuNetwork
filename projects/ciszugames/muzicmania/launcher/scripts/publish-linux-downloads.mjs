import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const launcherRoot = path.resolve(scriptDir, '..');
const projectRoot = path.resolve(launcherRoot, '..');
const repoRoot = path.resolve(projectRoot, '..', '..', '..');
const websiteRoot = path.join(projectRoot, 'website');
const bundleRoot = path.join(launcherRoot, 'src-tauri', 'target', 'release', 'bundle');
const websiteDownloads = path.join(websiteRoot, 'public', 'downloads');
const launcherDownloads = path.join(launcherRoot, 'downloads');
const websiteData = path.join(websiteRoot, 'src', 'data');

const readJson = (file, fallback) => {
  if (!existsSync(file)) return fallback;
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
};
const writeJson = (file, value) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 4)}\n`, 'utf8');
};
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sha256 = (file) =>
  new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(file)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolve(hash.digest('hex').toUpperCase()))
      .on('error', reject);
  });

const config = readJson(path.join(launcherRoot, 'build.config.json'), {});
const launcherVersion = String(config.launcherVersion || '').trim();
const gameVersion = String(config.gameVersion || '').trim();
const channel = String(config.channel || 'beta').trim().toLowerCase();
const buildDate = String(config.buildDate || new Date().toISOString().slice(0, 10));
const changelogUrl = String(config.changelogUrl || '');
const releaseTag = String(config.releaseTag || '');

if (!/^\d+\.\d+\.\d+$/.test(launcherVersion)) throw new Error(`launcherVersion invalida: ${launcherVersion}`);
if (!/^\d+\.\d+\.\d+$/.test(gameVersion)) throw new Error(`gameVersion invalida: ${gameVersion}`);
if (!['beta', 'release', 'testing'].includes(channel)) throw new Error(`channel invalido: ${channel}`);

const artifacts = [
  { format: 'deb', dir: 'deb', ext: '.deb' },
  { format: 'rpm', dir: 'rpm', ext: '.rpm' },
  { format: 'appimage', dir: 'appimage', ext: '.AppImage' },
];

const findArtifact = ({ dir, ext }) => {
  const directory = path.join(bundleRoot, dir);
  if (!existsSync(directory)) return null;
  const files = readdirSync(directory)
    .filter((name) => name.endsWith(ext))
    .map((name) => path.join(directory, name));
  if (files.length === 0) return null;
  // El bundle conserva builds antiguos (2.6.9, 2.6.42, ...): no ordenar por
  // nombre porque "2.6.9" queda después de "2.6.43". Buscar la versión exacta
  // y, si no aparece, usar el artefacto más reciente por fecha de modificación.
  const versionPattern = new RegExp(`(?:^|[-_])${escapeRegExp(launcherVersion)}(?:[-_.]|$)`);
  const matching = files.filter((file) => versionPattern.test(path.basename(file)));
  const pool = matching.length > 0 ? matching : files;
  return pool.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] || null;
};

const registryFile = path.join(websiteDownloads, 'registry.json');
const existingRegistry = readJson(registryFile, readJson(path.join(websiteData, 'downloads-registry.json'), []));
let registry = Array.isArray(existingRegistry) ? existingRegistry : [];

// Normaliza el layout historico de Windows a windows/x64/<version>/<channel>.
const moveWindowsFile = (entry) => {
  if (!String(entry.os || '').startsWith('windows')) return entry;
  if (String(entry.path || '').startsWith('windows/x64/')) return entry;
  if (!entry.fileName) return entry;
  const relative = `windows/x64/${entry.launcherVersion}/${entry.channel}/${entry.fileName}`;
  for (const root of [websiteDownloads, launcherDownloads]) {
    const oldFile = path.join(root, entry.path || '');
    const newFile = path.join(root, relative);
    if (existsSync(oldFile) && !existsSync(newFile)) {
      mkdirSync(path.dirname(newFile), { recursive: true });
      renameSync(oldFile, newFile);
    }
  }
  if (existsSync(path.join(websiteDownloads, relative))) entry.path = relative;
  return entry;
};
registry = registry.map(moveWindowsFile);

const newEntries = [];
for (const artifact of artifacts) {
  const source = findArtifact(artifact);
  if (!source) {
    console.warn(`[downloads] sin artefacto ${artifact.format} en ${path.join(bundleRoot, artifact.dir)}`);
    continue;
  }
  const fileName = `MuzicMania_Game-v${gameVersion}_Launcher-v${launcherVersion}_${channel}_linux_x64${artifact.ext}`;
  const relative = `linux/x64/${launcherVersion}/${channel}/${fileName}`;
  for (const root of [websiteDownloads, launcherDownloads]) {
    const destination = path.join(root, relative);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(source, destination);
  }
  const destination = path.join(websiteDownloads, relative);
  newEntries.push({
    launcherVersion,
    gameVersion,
    channel,
    os: 'linux',
    osLabel: 'Linux',
    arch: 'x64',
    format: artifact.format,
    minimumLinux: 'glibc 2.39',
    fileName,
    path: relative,
    size: statSync(destination).size,
    sha256: await sha256(destination),
    buildDate,
    changelogUrl,
    releaseTag,
  });
}

if (newEntries.length === 0) throw new Error('No hay artefactos Linux para publicar');

const formats = new Set(newEntries.map((entry) => entry.format));
registry = registry.filter(
  (entry) =>
    !(
      entry.os === 'linux' &&
      entry.arch === 'x64' &&
      entry.launcherVersion === launcherVersion &&
      entry.channel === channel &&
      formats.has(entry.format)
    ),
);
registry.push(...newEntries);
registry.sort((a, b) => {
  const version = String(b.launcherVersion).localeCompare(String(a.launcherVersion), undefined, { numeric: true });
  if (version !== 0) return version;
  return `${a.channel}-${a.os}-${a.format || ''}`.localeCompare(`${b.channel}-${b.os}-${b.format || ''}`);
});

const readLatest = (file) =>
  readJson(file, { generatedAt: new Date().toISOString(), files: {}, release: {}, beta: {} });
const latest = readLatest(path.join(websiteDownloads, 'latest.json'));
latest.generatedAt = new Date().toISOString();
latest.launcherVersion = launcherVersion;
latest.gameVersion = gameVersion;
latest.channel = channel;
latest.buildDate = buildDate;
latest.changelogUrl = changelogUrl;
latest.releaseTag = releaseTag;
latest.files = latest.files && typeof latest.files === 'object' ? latest.files : {};
for (const entry of newEntries) {
  latest.files[`linux_${entry.format}`] = entry;
}
for (const value of Object.values(latest.files)) {
  if (!value || !value.fileName) continue;
  const match = registry.find((entry) => entry.fileName === value.fileName);
  if (match) value.path = match.path;
}
const preferredLinuxEntry = (entries, channel) => entries
  .filter((entry) => entry.channel === channel && entry.os === 'linux')
  .sort((left, right) => {
    const weight = (format) => (format === 'deb' ? 0 : format === 'rpm' ? 1 : format === 'appimage' ? 2 : 9);
    return weight(left.format || '') - weight(right.format || '');
  })[0];
latest.beta = preferredLinuxEntry(registry, 'beta') || latest.beta || {};
latest.release = preferredLinuxEntry(registry, 'release') || latest.release || {};

for (const root of [websiteDownloads, launcherDownloads]) {
  writeJson(path.join(root, 'registry.json'), registry);
  writeJson(path.join(root, 'latest.json'), latest);
}
writeJson(path.join(websiteData, 'downloads-registry.json'), registry);
writeJson(path.join(websiteData, 'downloads-latest.json'), latest);

// Regenera y firma el manifiesto de descargas (si hay clave privada disponible).
const manifestBuilder = path.join(launcherRoot, 'scripts', 'build-release-manifest.mjs');
if (existsSync(manifestBuilder)) {
  const tempManifest = path.join(repoRoot, '.opencode', 'temp', 'muzic-releases-manifest.json');
  const tempSignature = path.join(repoRoot, '.opencode', 'temp', 'muzic-releases-manifest.sig');
  const keyFile = process.env.MUZIC_RELEASE_POLICY_PRIVATE_KEY_FILE || '';
  mkdirSync(path.dirname(tempManifest), { recursive: true });
  const manifestArgs = [
    manifestBuilder,
    '--registry',
    path.join(websiteData, 'downloads-registry.json'),
    '--policy',
    path.join(launcherRoot, 'release-policy.json'),
    '--out',
    tempManifest,
    '--signature',
    tempSignature,
  ];
  if (keyFile) manifestArgs.push('--key-file', keyFile);
  const result = spawnSync(process.execPath, manifestArgs, { stdio: 'inherit' });
  if (result.status === 0 && existsSync(tempManifest)) {
    const manifestTargets = [
      path.join(websiteData, 'releases-manifest.json'),
      path.join(websiteRoot, 'public', 'releases-manifest.json'),
      path.join(launcherRoot, 'release-manifest.json'),
      path.join(launcherDownloads, 'releases-manifest.json'),
    ];
    const signatureTargets = [
      path.join(websiteData, 'releases-manifest.sig'),
      path.join(websiteData, 'releases-manifest.json.sig'),
      path.join(websiteRoot, 'public', 'releases-manifest.sig'),
      path.join(websiteRoot, 'public', 'releases-manifest.json.sig'),
      path.join(launcherRoot, 'release-manifest.sig'),
      path.join(launcherRoot, 'release-manifest.json.sig'),
      path.join(launcherDownloads, 'releases-manifest.sig'),
      path.join(launcherDownloads, 'releases-manifest.json.sig'),
    ];
    for (const target of manifestTargets) copyFileSync(tempManifest, target);
    if (existsSync(tempSignature)) {
      for (const target of signatureTargets) copyFileSync(tempSignature, target);
    }
    console.warn(keyFile
      ? '[downloads] manifiesto regenerado y firmado con la clave de política'
      : '[downloads] manifiesto regenerado sin firma (exporta MUZIC_RELEASE_POLICY_PRIVATE_KEY_FILE para firmar)');
  }
}

console.log(`[downloads] Linux ${launcherVersion}/${channel}: ${newEntries.map((entry) => entry.format).join(', ')}`);
console.log(`[downloads] ${newEntries.length} artefacto(s) en ${websiteDownloads}`);
