# MUZICMANIA - INFORMACIÓN TÉCNICA
ID: INFORMATION
VER: 2.0.1
DATE: 2027-01-02

---

INFORMACIÓN TÉCNICA / TECHNICAL INFORMATION

[ESPAÑOL]
MuzicMania es un juego de ritmo multiplataforma de Ciszu Network. Esta ficha resume la arquitectura y sistemas vigentes en 2027.

1. MOTOR RÍTMICO: Web Audio API con compensación de latencia y calibración de offset; renderizado Canvas 2D y animaciones fluidas.
2. DIFICULTADES Y CHARTS: 5 dificultades oficiales (Easy, Normal, Hard, Convert, Expert), estrellas globales 1–20 y 3 slots de charteo (easy/normal/hard) persistidos en chart.variants.
3. EDITOR RHYTHMOR: edición multi-chart, selección múltiple, lazo, marquee en timeline, copiar/pegar/eliminar/invertir carriles, holds, menú contextual y reproducción de audio.
4. ÁLBUMES Y NIVELES: modo álbum/gauntlet con paciencia, sanidad (desactiva XP/logros/récords), desbloqueos, multi-álbum en salas; 100 niveles CC BY 4.0 en 55 álbumes reales y álbumes comunitarios con permisos.
5. MULTIJUGADOR Y RANKED: salas casual/ranked, auto-match, modos PVP/TEAM/FFA, divisiones con tiers, ELO, recompensas XP/Beatz, compensación por desconexión y anti-cheat con sanciones.
6. DATOS Y AUTH: Supabase (PostgreSQL + RLS) con Drizzle, Auth CISZU ID 2027 (MFA email/SMS/TOTP/passkeys, códigos de recuperación, API tokens), sesión web/launcher y persistencia local para preferencias.
7. PLATAFORMAS: web Next.js 15 en Cloudflare Workers; launcher Tauri 2.6.49 beta (Windows x86/x64/ARM64, macOS x64/ARM64, Linux x64/ARM64 en DEB/RPM/AppImage/Flatpak/Snap/Pacman, Android multi-ABI); app móvil 1.0.2-beta.
8. SOCIAL Y SOPORTE: perfiles con privacidad granular, menciones de artista con certificado, amigos/follows, chat, compartir/QR, 3 puntos de acciones, denuncias ampliadas, soporte con tickets e inbox, Automod de auditoría y feedback.
9. ECONOMÍA Y TEMPORADAS: Beatz, tienda Twangies, inventario, misiones, pases, 12 temporadas mensuales, agenda independiente, descuentos, códigos PROMO/CC y Premium con Beta Trial/NOWPayments.
10. DOCUMENTACIÓN: 22 documentos técnicos en docs/documentation y 21 documentos públicos en TXT/MD/DOCX/PDF con espejos en website, launcher y mobile.


---

[ENGLISH]
MuzicMania is a cross-platform rhythm game by Ciszu Network. This sheet summarizes the architecture and systems active in 2027.

1. RHYTHM ENGINE: Web Audio API with latency compensation and offset calibration; Canvas 2D rendering and smooth animations.
2. DIFFICULTIES AND CHARTS: 5 official difficulties (Easy, Normal, Hard, Convert, Expert), global 1–20 stars, and 3 charting slots (easy/normal/hard) stored in chart.variants.
3. RHYTHMOR EDITOR: multi-chart editing, multi-select, lasso, timeline marquee, copy/paste/delete/invert lanes, holds, context menu, and audio playback.
4. ALBUMS AND LEVELS: album/gauntlet mode with patience, sanity (disables XP/logros/records), unlocks, multi-album rooms; 100 CC BY 4.0 levels across 55 real albums and community albums with permissions.
5. MULTIPLAYER AND RANKED: casual/ranked rooms, auto-match, PVP/TEAM/FFA modes, divisions with tiers, ELO, XP/Beatz rewards, disconnect compensation, and anticheat sanctions.
6. DATA AND AUTH: Supabase (PostgreSQL + RLS) with Drizzle, CISZU ID 2027 Auth (email/SMS/TOTP MFA, passkeys, recovery codes, API tokens), web/launcher session, and local preferences.
7. PLATFORMS: Next.js 15 web on Cloudflare Workers; Tauri launcher 2.6.49 beta (Windows x86/x64/ARM64, macOS x64/ARM64, Linux x64/ARM64 as DEB/RPM/AppImage/Flatpak/Snap/Pacman, multi-ABI Android); mobile app 1.0.2-beta.
8. SOCIAL AND SUPPORT: granular privacy profiles, certified artist mentions, friends/follows, chat, QR sharing, 3-dot action points, expanded reports, ticket support and inbox, audit-only Automod, and feedback.
9. ECONOMY AND SEASONS: Beatz, Twangies store, inventory, missions, passes, 12 monthly seasons, independent agenda, discounts, PROMO/CC codes, and Premium with Beta Trial/NOWPayments.
10. DOCUMENTATION: 22 technical documents in docs/documentation and 21 public documents in TXT/MD/DOCX/PDF mirrored in website, launcher, and mobile.
