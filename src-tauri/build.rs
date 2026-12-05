// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

fn main() {
    println!("cargo:rerun-if-env-changed=OKMCAT_YY_THUNKS_OBJ");
    println!("cargo:rerun-if-env-changed=OKMCAT_VC_LTL_LIB");
    println!("cargo:rerun-if-env-changed=OKMCAT_WIN7_OLE32_SHIM_OBJ");
    #[cfg(feature = "win7")]
    {
        if let Ok(vc_ltl) = std::env::var("OKMCAT_VC_LTL_LIB") {
            let trimmed = vc_ltl.trim();
            if !trimmed.is_empty() {
                println!("cargo:rustc-link-search=native={}", trimmed);
            }
        }
        if let Ok(shim) = std::env::var("OKMCAT_WIN7_OLE32_SHIM_OBJ") {
            let trimmed = shim.trim();
            if !trimmed.is_empty() {
                println!("cargo:rustc-link-arg-bin=OkmCat={}", trimmed);
            }
        }
        if let Ok(obj) = std::env::var("OKMCAT_YY_THUNKS_OBJ") {
            let trimmed = obj.trim();
            if !trimmed.is_empty() {
                println!("cargo:rustc-link-arg-bin=OkmCat={}", trimmed);
                println!("cargo:rustc-link-arg-bin=OkmCat=/SUBSYSTEM:WINDOWS,6.01");
            }
        }
    }
    tauri_build::build()
}
