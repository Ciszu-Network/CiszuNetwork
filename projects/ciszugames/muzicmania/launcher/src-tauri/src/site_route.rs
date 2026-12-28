//! Resolución dinámica de URLs de las webs de Ciszu Network para el launcher.
//!
//! Consulta `/api/site-routing?site=<web>` en los Workers (origen estable de
//! bootstrap) y respeta modo manual/dynamic, proveedores habilitados/deshabilitados
//! y salud. Guarda candidatos ordenados para reintentar llamadas HTTP si el host
//! activo falla (p. ej. Vercel 402 -> Cloudflare/fachada).

use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::sync::{OnceLock, RwLock};
use std::time::{SystemTime, UNIX_EPOCH};

pub const SITES: [&str; 4] = ["muzicmania", "ciszubot", "ciszunetwork", "ciszukoantony"];
const PROVIDERS: [&str; 6] = ["domain", "facade", "cf", "pages", "vercel", "netlify"];
const DEFAULT_PRIORITY: [&str; 5] = ["domain", "facade", "cf", "vercel", "netlify"];
const CACHE_TTL_MS: u64 = 60_000;
const RETRY_MS: u64 = 15_000;
const CURL_TIMEOUT_SECS: &str = "3";

#[derive(Clone, Debug)]
struct SiteRoute {
    origin: String,
    candidates: Vec<String>,
    updated_at: u64,
    #[allow(dead_code)]
    mode: String,
    #[allow(dead_code)]
    provider: Option<String>,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn cache() -> &'static RwLock<HashMap<String, SiteRoute>> {
    static CACHE: OnceLock<RwLock<HashMap<String, SiteRoute>>> = OnceLock::new();
    CACHE.get_or_init(|| RwLock::new(HashMap::new()))
}

pub fn worker_origin(site: &str) -> &'static str {
    match site {
        "ciszubot" => "https://ciszubot.ciszuko-antony.workers.dev",
        "ciszunetwork" => "https://ciszunetwork.ciszuko-antony.workers.dev",
        "ciszukoantony" => "https://ciszukoantony.ciszuko-antony.workers.dev",
        _ => "https://muzicmania.ciszuko-antony.workers.dev",
    }
}

fn fallback(site: &str, updated_at: u64) -> SiteRoute {
    let origin = worker_origin(site).to_string();
    SiteRoute {
        candidates: vec![origin.clone()],
        origin,
        updated_at,
        mode: "dynamic".to_string(),
        provider: None,
    }
}

fn safe_origin(value: Option<&Value>) -> Option<String> {
    let raw = value?.as_str()?.trim();
    if raw.is_empty() {
        return None;
    }
    let parsed = url::Url::parse(raw).ok()?;
    match parsed.scheme() {
        "https" | "http" => Some(parsed.origin().ascii_serialization()),
        _ => None,
    }
}

fn parse_priority(value: Option<&Value>) -> Vec<String> {
    let mut out = Vec::new();
    let raw = match value {
        Some(Value::Array(items)) => items
            .iter()
            .filter_map(|item| item.as_str())
            .collect::<Vec<_>>(),
        Some(Value::String(text)) => text.split(',').map(|part| part.trim()).collect::<Vec<_>>(),
        _ => Vec::new(),
    };
    for item in raw {
        let key = item.trim().to_lowercase();
        if PROVIDERS.contains(&key.as_str()) && !out.contains(&key) {
            out.push(key);
        }
    }
    if out.is_empty() {
        out = DEFAULT_PRIORITY
            .iter()
            .map(|item| (*item).to_string())
            .collect();
    }
    out
}

#[derive(Clone)]
struct FacadeEntry {
    origin: String,
    priority: i64,
    enabled: bool,
    healthy: Option<bool>,
    latency: f64,
}

fn parse_facades(value: Option<&Value>) -> Vec<FacadeEntry> {
    let mut out = Vec::new();
    let Some(items) = value.and_then(Value::as_array) else {
        return out;
    };
    for item in items {
        let Some(origin) = safe_origin(item.get("url")) else {
            continue;
        };
        let latency_raw = item
            .get("latency_ms")
            .or_else(|| item.get("latencyMs"))
            .and_then(Value::as_f64)
            .unwrap_or(f64::INFINITY);
        out.push(FacadeEntry {
            origin,
            priority: item.get("priority").and_then(Value::as_i64).unwrap_or(100),
            enabled: item
                .get("enabled")
                .and_then(Value::as_bool)
                .unwrap_or(false),
            healthy: item.get("healthy").and_then(Value::as_bool),
            latency: latency_raw,
        });
    }
    out.sort_by(|a, b| {
        let ha = if a.healthy == Some(true) { 0 } else { 1 };
        let hb = if b.healthy == Some(true) { 0 } else { 1 };
        ha.cmp(&hb)
            .then_with(|| a.priority.cmp(&b.priority))
            .then_with(|| {
                a.latency
                    .partial_cmp(&b.latency)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .then_with(|| a.origin.cmp(&b.origin))
    });
    out
}

fn build_route(site: &str, data: &Value) -> SiteRoute {
    let active = safe_origin(data.get("resolved").and_then(|item| item.get("activeUrl")));
    let providers = data.get("providers").and_then(Value::as_object);
    let priority = parse_priority(data.get("priority"));
    let facades = parse_facades(data.get("facades"));

    let mut candidates: Vec<String> = Vec::new();
    let mut push = |origin: Option<String>| {
        if let Some(origin) = origin {
            if !candidates.contains(&origin) {
                candidates.push(origin);
            }
        }
    };
    push(active.clone());

    let mut ordered: Vec<String> = priority.clone();
    for provider in PROVIDERS {
        if !ordered.iter().any(|item| item == provider) {
            ordered.push(provider.to_string());
        }
    }

    if let Some(providers) = providers {
        for provider in &ordered {
            let Some(state) = providers.get(provider).and_then(Value::as_object) else {
                continue;
            };
            if state.get("enabled").and_then(Value::as_bool) != Some(true) {
                continue;
            }
            let healthy = state.get("healthy").and_then(Value::as_bool);
            if provider == "facade" && !facades.is_empty() {
                let any_healthy = facades.iter().any(|facade| facade.healthy == Some(true));
                if healthy == Some(false) && !any_healthy {
                    continue;
                }
                for facade in &facades {
                    if !facade.enabled || facade.healthy == Some(false) {
                        continue;
                    }
                    push(Some(facade.origin.clone()));
                }
                continue;
            }
            if healthy == Some(false) {
                continue;
            }
            push(safe_origin(state.get("url")));
        }
        let cf_enabled = providers
            .get("cf")
            .and_then(Value::as_object)
            .and_then(|state| state.get("enabled"))
            .and_then(Value::as_bool);
        if cf_enabled != Some(false) {
            push(Some(worker_origin(site).to_string()));
        }
    } else {
        push(Some(worker_origin(site).to_string()));
    }

    let resolved = active
        .or_else(|| candidates.first().cloned())
        .unwrap_or_else(|| worker_origin(site).to_string());
    if !candidates.contains(&resolved) {
        candidates.insert(0, resolved.clone());
    }
    SiteRoute {
        origin: resolved,
        candidates,
        updated_at: now_ms(),
        mode: data
            .get("mode")
            .and_then(Value::as_str)
            .unwrap_or("dynamic")
            .to_string(),
        provider: data
            .get("resolved")
            .and_then(|item| item.get("activeProvider"))
            .and_then(Value::as_str)
            .map(|item| item.to_string()),
    }
}

fn fetch_site(site: &str) -> Option<SiteRoute> {
    let url = format!("{}/api/site-routing?site={}", worker_origin(site), site);
    let output = crate::hidden_command("curl")
        .args([
            "-fsSL",
            "--max-time",
            CURL_TIMEOUT_SECS,
            "-H",
            "Cache-Control: no-cache",
            "-H",
            "Accept: application/json",
            &url,
        ])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let value: Value = serde_json::from_slice(&output.stdout).ok()?;
    Some(build_route(site, &value))
}

fn get_state(site: &str) -> SiteRoute {
    let now = now_ms();
    let cached = cache().read().ok().and_then(|map| map.get(site).cloned());
    if let Some(state) = &cached {
        if now.saturating_sub(state.updated_at) < CACHE_TTL_MS {
            return state.clone();
        }
    }
    if let Some(fresh) = fetch_site(site) {
        if let Ok(mut map) = cache().write() {
            map.insert(site.to_string(), fresh.clone());
        }
        return fresh;
    }
    // Sin red: conservar el último estado conocido y reintentar tras una espera corta.
    let mut degraded = cached.unwrap_or_else(|| fallback(site, now));
    degraded.updated_at = now.saturating_sub(CACHE_TTL_MS.saturating_sub(RETRY_MS));
    if let Ok(mut map) = cache().write() {
        map.insert(site.to_string(), degraded.clone());
    }
    degraded
}

fn remember_success(site: &str, origin: &str) {
    let Ok(mut map) = cache().write() else {
        return;
    };
    let mut state = map
        .get(site)
        .cloned()
        .unwrap_or_else(|| fallback(site, now_ms()));
    state.origin = origin.to_string();
    state.candidates.retain(|item| item != origin);
    state.candidates.insert(0, origin.to_string());
    map.insert(site.to_string(), state);
}

/// Origen activo actual de una web (con cache y fallback al Worker).
pub fn origin(site: &str) -> String {
    get_state(site).origin
}

/// URL absoluta en el proveedor activo de una web.
pub fn site_url_for(site: &str, path: &str) -> String {
    let base = origin(site);
    join_path(&base, path)
}

/// URL absoluta en el proveedor activo de MuzicMania.
pub fn site_url(path: &str) -> String {
    site_url_for("muzicmania", path)
}

fn join_path(base: &str, path: &str) -> String {
    let clean = base.trim_end_matches('/');
    if path.is_empty() {
        clean.to_string()
    } else if path.starts_with('/') {
        format!("{clean}{path}")
    } else {
        format!("{clean}/{path}")
    }
}

fn candidate_urls(site: &str, path: &str) -> Vec<String> {
    get_state(site)
        .candidates
        .into_iter()
        .map(|base| join_path(&base, path))
        .collect()
}

/// JSON con los orígenes activos de las 4 webs para el JS del launcher.
pub fn routes_snapshot() -> Value {
    let handles: Vec<_> = SITES
        .iter()
        .map(|site| {
            let site = *site;
            std::thread::spawn(move || (site, get_state(site).origin))
        })
        .collect();
    let mut origins = Map::new();
    for handle in handles {
        if let Ok((site, origin)) = handle.join() {
            origins.insert(site.to_string(), Value::String(origin));
        }
    }
    for site in SITES {
        origins
            .entry(site.to_string())
            .or_insert_with(|| Value::String(worker_origin(site).to_string()));
    }
    json!({
        "origins": origins,
        "apiBase": origins.get("muzicmania").cloned().unwrap_or(Value::String(worker_origin("muzicmania").to_string())),
    })
}

/// GET/POST JSON contra el proveedor activo con reintento en candidatos sanos.
pub fn curl_json_site(
    path: &str,
    method: &str,
    token: &str,
    body: Option<&str>,
) -> Result<Value, String> {
    let urls = candidate_urls("muzicmania", path);
    let mut last_error = String::from("site_route_no_candidates");
    for url in urls {
        match crate::curl_json(&url, method, token, body) {
            Ok(value) => {
                if let Some(origin) = url::Url::parse(&url)
                    .ok()
                    .map(|parsed| parsed.origin().ascii_serialization())
                {
                    remember_success("muzicmania", &origin);
                }
                return Ok(value);
            }
            Err(error) => last_error = error,
        }
    }
    Err(last_error)
}

/// POST JSON con reintento entre candidatos sanos (login, MFA, etc.).
pub fn post_json_site(path: &str, payload: &Value) -> Result<Value, String> {
    let urls = candidate_urls("muzicmania", path);
    let mut last_error = String::from("site_route_no_candidates");
    for url in urls {
        match crate::post_launcher_json(&url, payload) {
            Ok(value) => {
                if let Some(origin) = url::Url::parse(&url)
                    .ok()
                    .map(|parsed| parsed.origin().ascii_serialization())
                {
                    remember_success("muzicmania", &origin);
                }
                return Ok(value);
            }
            Err(error) => last_error = error,
        }
    }
    Err(last_error)
}
