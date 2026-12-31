#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

const artifactsRoot = path.resolve(process.argv[2] || 'artifacts');
const outRoot = path.resolve(process.argv[3] || 'dist');
const configPath = path.resolve('projects/ciszugames/muzicmania/launcher/build.config.json');
const config = JSON.parse(readFileSync(configPath, 'utf8'));
const launcherVersion = String(config.launcherVersion || '');
const gameVersion = String(config.gameVersion || '');
const channel = String(config.channel || 'beta').toLowerCase();

if (!/^\d+\.\d+\.\d+$/.test(launcherVersion) || !/^\d+\.\d+\.\d+$/.test(gameVersion)) {
  throw new Error('Versión de launcher/juego inválida en build.config.json');
}

function walk(dir, result = []) {
  if (!existsSync(dir)) return result;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) walk(full, result);
    else result.push(full);
  }
  return result;
}

function archOf(file) {
  const lower = file.toLowerCase();
  if (/(arm64|aarch64|arm64-v8a)/.test(lower)) return 'arm64';
  if (/(x86_64|x64|amd64)/.test(lower)) return 'x64';
  if (/(i686|i386|x86)/.test(lower)) return 'x86';
  if (/(armv7|armhf|arm)/.test(lower)) return 'arm';
  return 'x64';
}

function artifactBucket(file) {
  const rel = path.relative(artifactsRoot, file).toLowerCase();
  if (rel.includes('windows-arm64')) return 'windows-arm64';
  if (rel.includes('snap-x64')) return 'snap-x64';
  if (rel.includes('snap-arm64')) return 'snap-arm64';
  if (rel.includes('arch-x64')) return 'arch-x64';
  if (rel.includes('windows-x86')) return 'windows-x86';
  if (rel.includes('windows-x64')) return 'windows-x64';
  if (rel.includes('linux-arm64')) return 'linux-arm64';
  if (rel.includes('linux-x64')) return 'linux-x64';
  if (rel.includes('macos-arm64')) return 'macos-arm64';
  if (rel.includes('macos-x64')) return 'macos-x64';
  return '';
}

function suffix(ext) {
  return `MuzicMania_Game-v${gameVersion}_Launcher-v${launcherVersion}_${channel}`;
}

const files = walk(artifactsRoot);
if (files.length === 0) throw new Error(`No hay artefactos en ${artifactsRoot}`);
mkdirSync(outRoot, { recursive: true });

const produced = [];
const copy = (source, fileName) => {
  const destination = path.join(outRoot, fileName);
  copyFileSync(source, destination);
  produced.push(destination);
};

const byExt = (ext) => files.filter((file) => file.toLowerCase().endsWith(ext.toLowerCase()));

for (const file of byExt('.deb')) {
  copy(file, `${suffix()}_linux_${archOf(`${artifactBucket(file)} ${path.basename(file)}`)}.deb`);
}
for (const file of byExt('.rpm')) {
  copy(file, `${suffix()}_linux_${archOf(`${artifactBucket(file)} ${path.basename(file)}`)}.rpm`);
}
for (const file of byExt('.AppImage')) {
  copy(file, `${suffix()}_linux_${archOf(`${artifactBucket(file)} ${path.basename(file)}`)}.AppImage`);
}
for (const file of byExt('.flatpak')) {
  copy(file, `${suffix()}_linux_${archOf(`${artifactBucket(file)} ${path.basename(file)}`)}.flatpak`);
}
for (const file of byExt('.snap')) {
  copy(file, `${suffix()}_linux_${archOf(`${artifactBucket(file)} ${path.basename(file)}`)}.snap`);
}
for (const file of byExt('.pkg.tar.zst')) {
  copy(file, `${suffix()}_linux_${archOf(`${artifactBucket(file)} ${path.basename(file)}`)}.pkg.tar.zst`);
}
for (const file of byExt('.dmg')) {
  copy(file, `${suffix()}_macos_${archOf(`${artifactBucket(file)} ${path.basename(file)}`)}.dmg`);
}

// Windows: el mismo setup NSIS sirve para Windows 10 y 11; se publican ambos
// nombres canónicos por arquitectura (x64, x86 y arm64).
for (const bucket of ['windows-x64', 'windows-x86', 'windows-arm64']) {
  const arch = bucket.replace('windows-', '');
  const candidates = files.filter((file) => {
    const lower = file.toLowerCase();
    if (!lower.endsWith('.exe')) return false;
    if (lower.includes('uninstall')) return false;
    const b = artifactBucket(file);
    if (b === bucket) return true;
    if (b) return false;
    const base = path.basename(file).toLowerCase();
    if (arch === 'arm64') return /(arm64|aarch64)/.test(base);
    if (arch === 'x86') return /(i686|x86(?:[^_]|$))/.test(base) && !/(x86_64|arm64|aarch64)/.test(base);
    return !/(arm64|aarch64|i686|x86(?:[^_]|$))/.test(base);
  });
  if (candidates.length === 0) continue;
  const source = candidates.sort((a, b) => statSync(b).size - statSync(a).size)[0];
  copy(source, `${suffix()}_windows10_${arch}.exe`);
  copy(source, `${suffix()}_windows11_${arch}.exe`);
}

// Manifiesto auxiliar para notas de release/verificación.
const lines = produced.map((file) => {
  const size = statSync(file).size;
  const hash = spawnSync('sha256sum', [file], { encoding: 'utf8' }).stdout?.split(/\s+/)[0] || '';
  return `- ${path.basename(file)} (${size} bytes) SHA256 ${hash.toUpperCase()}`;
});
writeFileSync(path.join(outRoot, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`, 'utf8');
console.log(`[release] ${produced.length} assets preparados en ${outRoot}`);
for (const line of lines) console.log(line);
