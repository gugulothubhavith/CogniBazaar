// CogniBazaar — Windows desktop shell (Tauri v2).
// Wraps the Next.js storefront and checks the admin-managed release channel
// (GET /api/releases/latest/windows) on launch via the updater plugin.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .run(tauri::generate_context!())
        .expect("error while running CogniBazaar (Windows)");
}
