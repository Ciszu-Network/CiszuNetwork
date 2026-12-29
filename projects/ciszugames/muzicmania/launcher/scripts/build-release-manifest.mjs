import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';
import path from 'node:path';

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function versionParts(value) {
  const match = String(value || '').match(/(\d+)\.(\d+)\.(\d+)/);
  return match ? match.slice(1).map(Number) : [0, 0, 0];
}

function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  return 0;
}

function inRange(version, from, to) {
  return compareVersions(version, from) >= 0 && compareVersions(version, to) <= 0;
}

const registryPath = path.resolve(arg('registry', 'projects/ciszugames/muzicmania/website/src/data/downloads-registry.json'));
const policyPath = path.resolve(arg('policy', 'projects/ciszugames/muzicmania/launcher/release-policy.json'));
const outPath = path.resolve(arg('out', 'projects/ciszugames/muzicmania/launcher/release-manifest.json'));
const signaturePath = path.resolve(arg('signature', 'projects/ciszugames/muzicmania/launcher/release-manifest.sig'));
const keyFile = arg('key-file', process.env.MUZIC_RELEASE_POLICY_PRIVATE_KEY_FILE || '');

const registry = JSON.parse(readFileSync(registryPath, 'utf8'));
const policy = JSON.parse(readFileSync(policyPath, 'utf8'));
const blocks = Array.isArray(policy.blocks) ? policy.blocks : [];
const minimumSupported = policy.minimumSupported || {};

function releaseStatus(entry) {
  const blocked = blocks.find((block) => inRange(entry.launcherVersion, block.from, block.to));
  if (blocked) {
    return String(blocked.reason || 'support') === 'security' ? 'blocked_security' : 'blocked_support';
  }
  const floor = minimumSupported[entry.channel] || minimumSupported.launcher || '0.0.0';
  return compareVersions(entry.launcherVersion, floor) < 0 ? 'blocked_support' : 'supported';
}

const releases = (Array.isArray(registry) ? registry : [])
  .map((entry) => {
    const downloadUrl = entry.releaseTag
      ? `https://github.com/Ciszu-Network/CiszuNetwork/releases/download/${encodeURIComponent(entry.releaseTag)}/${encodeURIComponent(entry.remoteFileName || entry.fileName)}`
      : '';
    return {
      launcherVersion: entry.launcherVersion,
      gameVersion: entry.gameVersion,
      channel: entry.channel,
      os: entry.os,
      osLabel: entry.osLabel,
      arch: entry.arch,
      format: entry.format || '',
      minimumWindows: entry.minimumWindows,
      fileName: entry.fileName,
      remoteFileName: entry.remoteFileName || entry.fileName,
      path: entry.path,
      size: entry.size,
      sha256: entry.sha256,
      buildDate: entry.buildDate,
      changelogUrl: entry.changelogUrl || '',
      releaseTag: entry.releaseTag || '',
      downloadUrl,
      status: releaseStatus(entry),
    };
  })
  .sort((left, right) => {
    const version = compareVersions(right.launcherVersion, left.launcherVersion);
    if (version !== 0) return version;
    return String(left.os).localeCompare(String(right.os));
  });

const channels = {};
for (const channel of ['beta', 'release']) {
  const channelReleases = releases.filter((release) => release.channel === channel && release.status === 'supported');
  channels[channel] = {
    latest: channelReleases[0]?.launcherVersion || '',
    minimumSupported: minimumSupported[channel] || minimumSupported.launcher || '0.0.0',
  };
}

const manifest = {
  schemaVersion: 1,
  policyVersion: Number(policy.policyVersion) || 1,
  issuedAt: policy.issuedAt || new Date().toISOString(),
  generatedAt: new Date().toISOString(),
  product: 'muzicmania',
  minimumSupported,
  blocks,
  support: policy.support || {},
  channels,
  releases,
};

const bytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
writeFileSync(outPath, bytes);

if (keyFile && existsSync(keyFile)) {
  const privateKey = createPrivateKey({
    key: Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'base64'),
    format: 'der',
    type: 'pkcs8',
  });
  const signature = sign(null, bytes, privateKey);
  writeFileSync(signaturePath, `${signature.toString('base64')}\n`);
  console.log(`manifest signed: ${outPath}`);
} else {
  writeFileSync(signaturePath, '');
  console.warn('release manifest generated without signature');
}
