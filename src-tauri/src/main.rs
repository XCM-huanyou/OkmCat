#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com


fn main() {
    if std::env::args().any(|a| a == "--mcp") {
        okm_cat_pet_lib::run_mcp_stdio();
        return;
    }
    okm_cat_pet_lib::run();
}
