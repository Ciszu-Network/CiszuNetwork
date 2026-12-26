# OpenCode global (Linux)

Sincroniza la configuracion de OpenCode V2 del repo con `~/.config/opencode`:

```bash
bash shared/opencode/install.sh
```

| Elemento | Origen | Destino |
| --- | --- | --- |
| Skills (35) | `.opencode/skills` | `~/.config/opencode/skills` (symlink) |
| Comandos (29) | `.opencode/command` | `~/.config/opencode/commands` (symlink) |
| Skills agentes | `.opencode/skills` | `~/.agents/skills` (symlink) |
| Config global | `shared/opencode/opencode.json` | `~/.config/opencode/opencode.json` (symlink) |
| CLI/TUI | `shared/opencode/cli.json.template` | `~/.config/opencode/cli.json` (ruta del repo sustituida) |
| Auth | vault / `auth.json` de Windows | `~/.local/share/opencode/auth.json` (no se versiona) |

## MCP

Estado Linux verificado el 2026-12-26 (`opencode mcp list`):

- **12 servidores configurados** en `shared/opencode/opencode.json` (symlink global):
  - **Locales conectados (6):** `markitdown` (`markitdown-mcp`, uv tool Python 3.12),
    `playwright` (`playwright-mcp --headless --isolated --executable-path /usr/bin/chromium-browser`),
    `chrome-devtools` (`chrome-devtools-mcp --headless --isolated --executablePath /usr/bin/chromium-browser`),
    `next-devtools` (`next-devtools-mcp`), `mongodb` (`mongodb-mcp-server`) y `github`
    (`github-mcp-opencode` → `github-mcp-server` oficial v2.4.2 en stdio; lee
    `GITHUB_PERSONAL_ACCESS_TOKEN` de `~/.config/ciszu/secrets.env`). El remoto
    `https://api.githubcopilot.com/mcp/` no admite OAuth con registro dinámico de cliente
    (DCR) en OpenCode (`Incompatible auth server`), por eso GitHub se usa en local.
  - **Cloudflare:** `cloudflare` (`https://mcp.cloudflare.com/mcp`, API MCP en Code Mode;
    `connected`; para permisos de cuenta ejecutar `opencode mcp auth cloudflare`).
  - **Remotos (5) con OAuth:** `supabase`, `figma`, `notion` (`https://mcp.notion.com/mcp`),
    `huggingface` y `stripe`; auth con `opencode mcp auth <nombre>` en terminal interactiva.
- Paquetes npm locales en `~/.local/share/ciszu-mcp/` y `markitdown-mcp` vía uv tool
  (`~/.local/share/uv/tools/markitdown-mcp/`), con wrappers en `~/.local/bin/`
  (`playwright-mcp`, `chrome-devtools-mcp`, `next-devtools-mcp`, `mongodb-mcp-server`,
  `markitdown-mcp`, `github-mcp-server` y wrapper `github-mcp-opencode`). Binario de GitHub
  en `~/.local/share/ciszu-mcp/github-mcp-server/`. Navegador del sistema: `chromium`
  (`/usr/bin/chromium-browser`).
- VS Code/Copilot mantienen su propia configuración (`~/.config/Code/User/mcp.json`,
  `~/.copilot/mcp-config.json`); no es compartida con OpenCode.

## LSP

OpenCode V2 **sigue sin ejecutar LSP** (ver `LSP_PROTOCOLS.md`). Para editores/CLI se
instalaron servidores standalone en `~/.local/share/ciszu-lsp/` con symlinks en
`~/.local/bin/`: `typescript-language-server`, `tsc`, `vscode-json/css/html/eslint-language-server`,
`yaml-language-server`, `bash-language-server`, `tailwindcss-language-server`, `pyright`,
`pyright-langserver`, `docker-langserver`, `lua-language-server` (desde extensión de VS Code),
`rust-analyzer` (componente rustup), `clangd` (`/usr/bin/clangd`, paquete
`clang-tools-extra`) y `ruff server` (`/usr/bin/ruff`). VS Code conserva sus 218 extensiones (TS, ESLint, Pylance/Python, Rust, Lua, YAML, Tailwind, Docker, clangd, Go, PHP...).

## Contrasena y sesiones

`ciszu-ai` usa `OPENCODE_PASSWORD` o `~/.config/ciszu-ai/password` (0600). Para
que Windows y Linux compartan emparejamientos, el valor debe ser el mismo en
ambos SO (se puede leer del vault o de la variable de usuario de Windows; nunca
del repo). La DB de sesiones es unica y compartida en NTFS
(`$CISZU_REPO/.opencode/data/opencode.db`): Linux la exporta como `OPENCODE_DB`
desde `shared/shell/env.sh` y `ciszu-ai.sh`; en Windows se usa via junction
`C:\Users\fplay\.local\share\opencode`. Un solo SO encendido a la vez; logs/auth
locales de Linux siguen en `~/.local/share/opencode`.

## Plugin de voz

`cli.json` apunta a `tools/tts-stt-ai` (Node, compatible Linux/Windows). Estado Linux
2026-12-26: `sox`, `ffmpeg` (`/usr/bin`), `play`; `whisper-cli` compilado desde
`~/.local/share/ciszu-tools/whisper.cpp/` y enlazado en `~/.local/bin/whisper-cli`;
modelo `~/.local/share/whisper-cpp/ggml-large-v3-turbo-q5_0.bin` (574 MB);
`piper-tts 1.9.2` instalado con `uv tool --python 3.12` (`~/.local/bin/piper`, precede al
`/usr/bin/piper` GTK de Fedora); voces en `~/.local/share/piper-voices/` (`sharvard` ES
por defecto, `amy`, `ryan`, `bryce`, `davefx`). `GEMINI_API_KEY` se lee de
`~/.config/ciszu/secrets.env` (añadido como fallback en `lib/llm-client.js`). Probado:
síntesis Piper + `sox` y transcripción `whisper-cli` con el modelo real.
