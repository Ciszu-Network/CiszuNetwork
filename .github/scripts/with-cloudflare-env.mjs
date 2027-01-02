#!/usr/bin/env node
/**
 * Runs a command with the Cloudflare build environment loaded from the
 * `CLOUDFLARE_ENV_JSON` secret (JSON object of KEY -> value).
 *
 * Usage: node .github/scripts/with-cloudflare-env.mjs <websiteDir> <command...>
 * Writes <websiteDir>/.env.production.local (gitignored) and exports all keys
 * into the child process environment so NEXT_PUBLIC_* values are available at
 * build time. Never prints secret values.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [websiteDir, ...command] = process.argv.slice(2);
if (!websiteDir || command.length === 0) {
  console.error('Usage: node .github/scripts/with-cloudflare-env.mjs <websiteDir> <command...>');
  process.exit(2);
}

const raw = process.env.CLOUDFLARE_ENV_JSON;
const envFile = process.env.CLOUDFLARE_ENV_FILE;
if (!raw && !envFile) {
  console.error('CLOUDFLARE_ENV_JSON or CLOUDFLARE_ENV_FILE is empty or missing');
  process.exit(1);
}

let envMap;
const rawText = raw || fs.readFileSync(path.resolve(envFile), 'utf8');
// Los secretos pegados desde Windows/PowerShell suelen traer BOM UTF-8 y
// espacios/saltos al inicio; normalizarlos antes de parsear (nunca se imprimen).
let jsonText = String(rawText ?? '').replace(/^\uFEFF+/, '').trim();
try {
  envMap = JSON.parse(jsonText);
  // Tolerar un JSON serializado dos veces (string que contiene el objeto).
  if (typeof envMap === 'string') {
    jsonText = envMap.replace(/^\uFEFF+/, '').trim();
    envMap = JSON.parse(jsonText);
  }
} catch {
  console.error(`Cloudflare env JSON is not valid JSON (length=${jsonText.length}, firstCharCode=${jsonText.length ? jsonText.charCodeAt(0) : 0})`);
  process.exit(1);
}

if (!envMap || typeof envMap !== 'object' || Array.isArray(envMap)) {
  console.error('CLOUDFLARE_ENV_JSON must be a JSON object');
  process.exit(1);
}

// Overrides opcionales por sitio (p. ej. claves reCAPTCHA rotadas) sin tener
// que reescribir el JSON completo de CLOUDFLARE_ENV_*. Se fusionan encima.
const overridesRaw = process.env.CLOUDFLARE_ENV_OVERRIDES_JSON;
if (overridesRaw && overridesRaw.trim()) {
  let overrides;
  let text = overridesRaw.replace(/^\uFEFF+/, '').trim();
  try {
    overrides = JSON.parse(text);
    if (typeof overrides === 'string') {
      text = overrides.replace(/^\uFEFF+/, '').trim();
      overrides = JSON.parse(text);
    }
  } catch {
    console.error('CLOUDFLARE_ENV_OVERRIDES_JSON is not valid JSON');
    process.exit(1);
  }
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
    console.error('CLOUDFLARE_ENV_OVERRIDES_JSON must be a JSON object');
    process.exit(1);
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (/^[A-Z0-9_]+$/.test(key)) envMap[key] = value;
  }
}

// Rotación de claves Supabase (legacy anon/service_role -> publishable/secret):
// el env JSON histórico puede seguir trayendo los nombres legacy; se normalizan
// aquí para que build, runtime y .env.cloudflare-secrets usen las claves nuevas.
const legacyService = String(process.env.SUPABASE_SECRET_KEY || envMap.SUPABASE_SECRET_KEY || '').trim();
const legacyPublishable = String(
  process.env.SUPABASE_PUBLISHABLE_KEY ||
    envMap.SUPABASE_PUBLISHABLE_KEY ||
    envMap.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    '',
).trim();
if (legacyService) {
  envMap.SUPABASE_SECRET_KEY = legacyService;
  envMap.SUPABASE_SERVICE_ROLE_KEY = legacyService;
  envMap.VITE_SUPABASE_SERVICE_ROLE_KEY = legacyService;
}
if (legacyPublishable) {
  envMap.SUPABASE_PUBLISHABLE_KEY = legacyPublishable;
  envMap.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = legacyPublishable;
  envMap.NEXT_PUBLIC_SUPABASE_ANON_KEY = legacyPublishable;
  envMap.SUPABASE_ANON_KEY = legacyPublishable;
  envMap.VITE_SUPABASE_ANON_KEY = legacyPublishable;
}
// Rotación Turnstile: el workflow pasa el secreto nuevo por sitio; si está
// presente sustituye el valor histórico del JSON de Cloudflare.
const turnstileOverride = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
if (turnstileOverride) envMap.TURNSTILE_SECRET_KEY = turnstileOverride;

// Contraseña del perfil restringido (solo Ciszunetwork la declara).
const profilePasswordOverride = String(process.env.CISZU_PROFILE_PASSWORD || '').trim();
if (profilePasswordOverride) envMap.CISZU_PROFILE_PASSWORD = profilePasswordOverride;

const envPath = path.resolve(websiteDir, '.env.production.local');
const quote = (value) => {
  const s = String(value ?? '');
  return /^[A-Za-z0-9_./:@%+=,\-]*$/.test(s) ? s : JSON.stringify(s);
};

// Cloudflare `cf deploy --secrets-file` solo debe recibir las variables que el
// Worker declara como bindings.secret() en cloudflare.config.ts (no todo el env).
const configPath = path.resolve(websiteDir, 'cloudflare.config.ts');
let deployEnvMap = envMap;
if (fs.existsSync(configPath)) {
  const configText = fs.readFileSync(configPath, 'utf8');
  const needed = [...configText.matchAll(/^\s+([A-Z0-9_]+):\s*bindings\.secret\(\)/gm)].map((m) => m[1]);
  if (needed.length > 0) {
    const missing = needed.filter((key) => !(key in envMap));
    if (missing.length > 0) {
      console.error('Missing Cloudflare secret bindings: ' + missing.join(', '));
      process.exit(1);
    }
    const secretsPath = path.resolve(websiteDir, '.env.cloudflare-secrets');
    const lines = needed
      .slice()
      .sort()
      .map((key) => `${key}=${quote(envMap[key])}`);
    fs.writeFileSync(secretsPath, `${lines.join('\n')}\n`, { mode: 0o600 });
    deployEnvMap = Object.fromEntries(needed.map((key) => [key, envMap[key]]));
    void deployEnvMap;
  }
}

const lines = Object.entries(envMap)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([key, value]) => `${key}=${quote(value)}`);
fs.writeFileSync(envPath, `${lines.join('\n')}\n`, { mode: 0o600 });

for (const [key, value] of Object.entries(envMap)) {
  process.env[key] = String(value ?? '');
}

const result = spawnSync(command[0], command.slice(1), {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
