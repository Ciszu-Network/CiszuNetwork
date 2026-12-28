use tauri::{plugin::PluginHandle, plugin::TauriPlugin, Manager, Runtime};

pub struct MobilePluginHandle<R: Runtime>(pub PluginHandle<R>);

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::<R>::new("muzic-mobile")
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            {
                let handle = api.register_android_plugin(
                    "com.ciszunetwork.muzicmania",
                    "MuzicMobilePlugin",
                )?;
                app.manage(MobilePluginHandle(handle));
            }
            #[cfg(target_os = "ios")]
            {
                let handle = api.register_ios_plugin(init_plugin_muzic_mobile)?;
                app.manage(MobilePluginHandle(handle));
            }
            #[cfg(not(mobile))]
            {
                let _ = (app, api);
            }
            Ok(())
        })
        .build()
}

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_muzic_mobile);
