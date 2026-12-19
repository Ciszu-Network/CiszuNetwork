/**
 * Pantalla 503 compartida por las 4 webs (kill switch de mantenimiento y
 * páginas bloqueadas). Sin dependencias ni assets externos: se sirve desde el
 * middleware edge y funciona aunque el CDN o la web estén caídos.
 */
import { siteWorkerOrigin } from './siteRouting';

export type SiteStatusKey = 'ciszunetwork' | 'ciszukoantony' | 'ciszubot' | 'muzicmania';

interface SiteStatusBrand {
  name: string;
  accent: string;
  accent2: string;
  logo: string;
  home: string;
  tone: string;
}

const BRANDS: Record<SiteStatusKey, SiteStatusBrand> = {
  ciszunetwork: {
    name: 'Ciszu Network',
    accent: '#22d3ee',
    accent2: '#3b82f6',
    logo: 'CZ',
    home: '/',
    tone: 'red principal',
  },
  ciszukoantony: {
    name: 'Ciszuko Antony',
    accent: '#ff33cc',
    accent2: '#a855f7',
    logo: 'CA',
    home: '/',
    tone: 'portfolio',
  },
  ciszubot: {
    name: 'CiszuBot',
    accent: '#8b5cf6',
    accent2: '#22d3ee',
    logo: 'CB',
    home: '/',
    tone: 'bot',
  },
  muzicmania: {
    name: 'MuzicMania',
    accent: '#d946ef',
    accent2: '#22d3ee',
    logo: '♪',
    home: '/',
    tone: 'juego',
  },
};

export interface SiteStatusScreenInput {
  site: SiteStatusKey;
  title: string;
  message?: string | null;
  reason?: string | null;
  until?: string | null;
  fallback: string;
  /** Origen activo de Ciszu Network (para el enlace del ecosistema). */
  networkUrl?: string;
}

const esc = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const hammerIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 3.5 6 6-2.5 2.5-6-6z"/><path d="m12 6 6 6"/><path d="m4 20 7.5-7.5"/><path d="M4 20h4v-4"/></svg>`;

export function buildSiteStatusScreen(input: SiteStatusScreenInput): string {
  const brand = BRANDS[input.site] ?? BRANDS.ciszunetwork;
  const title = esc(input.title || 'Sitio no disponible');
  const message = esc(input.message || input.fallback);
  const reason = input.reason ? esc(input.reason) : '';
  const until = input.until ? String(input.until) : '';
  const untilJson = JSON.stringify(until).replace(/</g, '\\u003c');
  const siteName = esc(brand.name);
  const networkUrl = esc(input.networkUrl || siteWorkerOrigin('ciszunetwork'));

  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} — ${siteName}</title>
<style>
:root{--accent:${brand.accent};--accent2:${brand.accent2};--ink:#eef1f8;--muted:#9aa4b8;--panel:rgba(8,10,18,.88)}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;
background:radial-gradient(circle at 15% 10%,color-mix(in srgb,var(--accent) 16%,transparent),transparent 45%),
radial-gradient(circle at 90% 90%,color-mix(in srgb,var(--accent2) 14%,transparent),transparent 45%),#05050a;
color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:620px;border:1px solid color-mix(in srgb,var(--accent) 35%,transparent);
border-radius:28px;background:var(--panel);padding:34px 28px 22px;text-align:center;
box-shadow:0 30px 90px -30px color-mix(in srgb,var(--accent) 55%,transparent)}
.icons{display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:18px}
.iso{width:58px;height:58px;display:grid;place-items:center;border-radius:18px;font-weight:900;font-size:20px;
letter-spacing:-.04em;color:#05050a;background:linear-gradient(135deg,var(--accent),var(--accent2));
box-shadow:0 0 40px -8px color-mix(in srgb,var(--accent) 65%,transparent)}
.tool{width:40px;height:40px;padding:8px;color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 40%,transparent);
border-radius:13px;background:color-mix(in srgb,var(--accent) 10%,transparent)}
.tool svg{width:100%;height:100%}
.tag{display:inline-block;padding:6px 12px;border:1px solid color-mix(in srgb,var(--accent2) 50%,transparent);
border-radius:999px;color:var(--accent2);font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
h1{font-size:clamp(22px,5vw,32px);line-height:1.1;letter-spacing:.04em;text-transform:uppercase;margin:16px 0 10px;
color:var(--ink)}
p{color:var(--muted);line-height:1.65;font-size:14px;margin:10px auto;max-width:480px}
.reason{display:inline-block;margin-top:6px;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.04);
border:1px solid rgba(255,255,255,.08);font-size:12px;color:var(--ink)}
.reason strong{color:var(--accent)}
.timer{margin:18px auto 0;max-width:360px;border:1px dashed color-mix(in srgb,var(--accent) 40%,transparent);
border-radius:14px;padding:12px 16px;background:color-mix(in srgb,var(--accent) 7%,transparent)}
.timer span{display:block;font-size:9px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--muted)}
.timer strong{display:block;margin-top:4px;font-size:16px;color:var(--accent);letter-spacing:.06em}
.actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:22px}
.btn{appearance:none;border:0;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;
gap:8px;padding:11px 16px;border-radius:12px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;
color:#05050a;background:linear-gradient(135deg,var(--accent),var(--accent2));transition:transform .15s ease,filter .15s ease}
.btn:hover{transform:translateY(-1px);filter:brightness(1.08)}
.btn.ghost{color:var(--ink);background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.hint{margin-top:14px;font-size:10px;color:var(--muted);line-height:1.6}
footer{margin-top:24px;padding-top:18px;border-top:1px solid rgba(255,255,255,.08);display:flex;flex-wrap:wrap;
align-items:center;justify-content:center;gap:10px 16px;font-size:10px;font-weight:700;letter-spacing:.06em;
text-transform:uppercase;color:var(--muted)}
footer a{color:var(--muted);text-decoration:none;border-bottom:1px dotted rgba(255,255,255,.2)}
footer a:hover{color:var(--accent);border-color:var(--accent)}
.sep{opacity:.3}
@media(max-width:520px){main{padding:26px 18px 18px}.actions .btn{width:100%}}
</style></head>
<body><main>
  <div class="icons">
    <div class="iso" aria-hidden="true">${esc(brand.logo)}</div>
    <div class="tool" aria-hidden="true">${hammerIcon}</div>
  </div>
  <div class="tag">Ciszu Network · ${siteName}</div>
  <h1>${title}</h1>
  <p>${message}</p>
  ${reason ? `<div class="reason"><strong>Motivo:</strong> ${reason}</div>` : ''}
  <div class="timer"><span>${until ? 'Tiempo restante' : 'Duracion'}</span><strong id="timer">${until ? 'Calculando...' : 'Indefinido'}</strong></div>
  <div class="actions">
    <button type="button" class="btn" onclick="window.location.reload()">Actualizar pagina</button>
    <a class="btn ghost" href="${esc(brand.home)}/support">Soporte</a>
  </div>
  <p class="hint">Si el problema continua, actualiza la pagina o descarga la ultima version disponible. El equipo tecnico ya fue notificado.</p>
  <footer>
    <a href="${esc(brand.home)}">${siteName}</a><span class="sep">·</span>
    <a href="${networkUrl}">Ciszu Network</a><span class="sep">·</span>
    <a href="mailto:ciszunetwork@outlook.com">Email</a><span class="sep">·</span>
    <a href="https://discord.gg/W3kMtMMj6E">Discord</a><span class="sep">·</span>
    <a href="https://x.com/CiszuNetwork">X</a>
  </footer>
</main>
<script>
(function(){
  var raw = ${untilJson};
  var el = document.getElementById('timer');
  if (!raw || !el) return;
  var end = Date.parse(raw);
  if (!isFinite(end)) { el.textContent = 'Indefinido'; return; }
  function pad(n){ return String(n).padStart(2,'0'); }
  function tick(){
    var ms = end - Date.now();
    if (ms <= 0) { el.textContent = 'Volviendo...'; return; }
    var s = Math.floor(ms/1000);
    var d = Math.floor(s/86400); s -= d*86400;
    var h = Math.floor(s/3600); s -= h*3600;
    var m = Math.floor(s/60); s -= m*60;
    el.textContent = (d > 0 ? d + 'd ' : '') + pad(h) + ':' + pad(m) + ':' + pad(s);
    setTimeout(tick, 1000);
  }
  tick();
})();
</script>
</body></html>`;
}
