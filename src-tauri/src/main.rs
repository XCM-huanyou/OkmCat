#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if std::env::args().any(|a| a == "--mcp") {
        okm_cat_pet_lib::run_mcp_stdio();
        return;
    }
    okm_cat_pet_lib::run();
}
