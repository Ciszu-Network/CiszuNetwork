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
                let handle = api.register_ios_plugin(ios_plugin_init)?;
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
unsafe fn ios_plugin_init() -> *const std::ffi::c_void {
    extern "C" {
        fn init_plugin_muzic_mobile() -> *const std::ffi::c_void;
    }
    init_plugin_muzic_mobile()
}
