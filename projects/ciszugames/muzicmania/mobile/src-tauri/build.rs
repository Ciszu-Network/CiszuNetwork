use std::fs;

fn value_from_json(source: &str, key: &str) -> Option<String> {
    let marker = format!("\"{}\"", key);
    let start = source.find(&marker)?;
    let rest = &source[start + marker.len()..];
    let colon = rest.find(':')?;
    let rest = &rest[colon + 1..];
    let quote = rest.find('"')?;
    let rest = &rest[quote + 1..];
    let end = rest.find('"')?;
    Some(rest[..end].to_string())
}

fn number_from_json(source: &str, key: &str) -> Option<u32> {
    let marker = format!("\"{}\"", key);
    let start = source.find(&marker)?;
    let rest = &source[start + marker.len()..];
    let colon = rest.find(':')?;
    let rest = rest[colon + 1..].trim_start();
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse::<u32>().ok()
}

fn main() {
    println!("cargo:rerun-if-changed=../build.config.json");
    let source = fs::read_to_string("../build.config.json").unwrap_or_default();
    let mobile_version = value_from_json(&source, "mobileVersion")
        .unwrap_or_else(|| env!("CARGO_PKG_VERSION").to_string());
    let version_code = number_from_json(&source, "versionCode").unwrap_or(10002);
    let channel = value_from_json(&source, "channel").unwrap_or_else(|| "beta".to_string());
    let build_date = value_from_json(&source, "buildDate").unwrap_or_else(|| "unknown".to_string());
    let web_base = value_from_json(&source, "webBase")
        .unwrap_or_else(|| "https://muzicmania.ciszu.run.place".to_string());
    let app_id = value_from_json(&source, "appId")
        .unwrap_or_else(|| "com.ciszunetwork.muzicmania".to_string());
    let release_tag = value_from_json(&source, "releaseTag").unwrap_or_default();

    println!("cargo:rustc-env=MUZIC_MOBILE_VERSION={}", mobile_version);
    println!("cargo:rustc-env=MUZIC_MOBILE_VERSION_CODE={}", version_code);
    println!("cargo:rustc-env=MUZIC_MOBILE_CHANNEL={}", channel);
    println!("cargo:rustc-env=MUZIC_MOBILE_BUILD_DATE={}", build_date);
    println!("cargo:rustc-env=MUZIC_MOBILE_WEB_BASE={}", web_base);
    println!("cargo:rustc-env=MUZIC_MOBILE_APP_ID={}", app_id);
    println!("cargo:rustc-env=MUZIC_MOBILE_RELEASE_TAG={}", release_tag);
    tauri_build::build()
}
