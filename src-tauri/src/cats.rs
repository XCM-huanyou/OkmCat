// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatSpot {
    pub part: String,
    pub x: f64,
    pub y: f64,
    pub rx: f64,
    pub ry: f64,
    #[serde(default)]
    pub rotation: f64,
    pub color: String,
    #[serde(default = "default_opacity")]
    pub opacity: f64,
}

// 斑点默认不透明度
fn default_opacity() -> f64 {
    0.85
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatSkinConfig {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub emoji: Option<String>,
    #[serde(default)]
    pub builtin: bool,

    pub fur_color: String,
    #[serde(default)]
    pub fur_secondary_color: Option<String>,
    #[serde(default)]
    pub outline_color: Option<String>,
    #[serde(default)]
    pub leg_line_color: Option<String>,

    #[serde(default)]
    pub pattern: Option<String>,
    #[serde(default)]
    pub mask_color: Option<String>,
    #[serde(default)]
    pub forehead_bridge_color: Option<String>,
    #[serde(default)]
    pub flank_color: Option<String>,
    #[serde(default)]
    pub belly_bib_color: Option<String>,
    #[serde(default)]
    pub stripe_color: Option<String>,
    #[serde(default)]
    pub calico_patch_color: Option<String>,
    #[serde(default)]
    pub jacket_color: Option<String>,
    #[serde(default)]
    pub jacket_trim_color: Option<String>,

    #[serde(default)]
    pub ear_outer_color: Option<String>,
    #[serde(default)]
    pub ear_tip_color: Option<String>,
    #[serde(default)]
    pub ear_inner_color: Option<String>,
    #[serde(default)]
    pub ear_tuft_color: Option<String>,

    #[serde(default)]
    pub tail_color: Option<String>,
    #[serde(default)]
    pub tail_tip_color: Option<String>,
    #[serde(default)]
    pub tail_fluffy: Option<bool>,
    #[serde(default)]
    pub tail_stripes: Option<bool>,
    #[serde(default)]
    pub face_stripes: Option<bool>,

    #[serde(default = "default_eye_top")]
    pub eye_color_top: String,
    #[serde(default)]
    pub eye_color_bottom: Option<String>,
    #[serde(default)]
    pub pupil_color: Option<String>,
    #[serde(default)]
    pub eye_catchlight: Option<bool>,
    #[serde(default)]
    pub eye_rim_color: Option<String>,
    #[serde(default)]
    pub squint_color: Option<String>,
    #[serde(default)]
    pub squint_glow_color: Option<String>,
    #[serde(default)]
    pub nose_color: Option<String>,
    #[serde(default)]
    pub mouth_color: Option<String>,
    #[serde(default)]
    pub blush_color: Option<String>,
    #[serde(default)]
    pub whisker_color: Option<String>,
    #[serde(default)]
    pub closed_happy_eyes: Option<bool>,
    #[serde(default)]
    pub show_brows: Option<bool>,

    #[serde(default)]
    pub arm_color: Option<String>,
    #[serde(default)]
    pub paw_color: Option<String>,
    #[serde(default)]
    pub paw_outline_color: Option<String>,
    #[serde(default)]
    pub arm_crease_color: Option<String>,

    #[serde(default)]
    pub accent_color: Option<String>,
    #[serde(default)]
    pub accent_side_color: Option<String>,

    #[serde(default)]
    pub spots: Vec<CatSpot>,
}

// 默认眼睛顶部颜色
fn default_eye_top() -> String {
    "#3d8bff".to_string()
}

// 自定义猫皮肤存储文件路径
pub fn cats_path() -> PathBuf {
    crate::config::app_data_dir().join("cats.json")
}

// 清洗猫种 ID(仅保留安全字符)
pub fn sanitize_cat_id(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .to_lowercase()
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "custom-cat".to_string()
    } else {
        trimmed.chars().take(36).collect()
    }
}

// 内置七款猫种皮肤定义
pub fn builtin_cats() -> Vec<CatSkinConfig> {
    vec![
        CatSkinConfig {
            id: "ok-hesui".to_string(),
            name: "OK送喜".to_string(),
            emoji: Some("🧧".to_string()),
            builtin: true,
            fur_color: "#42a4f4".to_string(),
            fur_secondary_color: Some("#2f86dd".to_string()),
            outline_color: Some("#2a6fb8".to_string()),
            leg_line_color: Some("rgba(23, 73, 140, 0.60)".to_string()),
            pattern: Some("solid".to_string()),
            mask_color: None,
            forehead_bridge_color: None,
            flank_color: None,
            belly_bib_color: None,
            stripe_color: None,
            calico_patch_color: None,
            jacket_color: Some("#bf2d1f".to_string()),
            jacket_trim_color: Some("#e8b84b".to_string()),
            ear_outer_color: None,
            ear_tip_color: None,
            ear_inner_color: Some("#f6e3d4".to_string()),
            ear_tuft_color: None,
            tail_color: Some("#42a4f4".to_string()),
            tail_tip_color: Some("#d9a83c".to_string()),
            tail_fluffy: None,
            tail_stripes: None,
            face_stripes: None,
            eye_color_top: "#ffffff".to_string(),
            eye_color_bottom: Some("#f0f6fc".to_string()),
            pupil_color: Some("#1f86e0".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: Some("rgba(16, 28, 48, 0.85)".to_string()),
            squint_color: Some("#101c30".to_string()),
            squint_glow_color: None,
            nose_color: Some("#1c2430".to_string()),
            mouth_color: Some("rgba(26, 35, 52, 0.85)".to_string()),
            blush_color: Some("rgba(232, 120, 95, 0.5)".to_string()),
            whisker_color: Some("rgba(23, 43, 77, 0.65)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: None,
            arm_color: Some("#bf2d1f".to_string()),
            paw_color: Some("#42a4f4".to_string()),
            paw_outline_color: Some("#2a6fb8".to_string()),
            arm_crease_color: None,
            accent_color: Some("#e0b13f".to_string()),
            accent_side_color: Some("#a5271b".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#226cbf".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#226cbf".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#226cbf".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "body".to_string(),
                    x: -0.3,
                    y: 0.02,
                    rx: 6.5,
                    ry: 4.0,
                    rotation: 0.3,
                    color: "#e8b84b".to_string(),
                    opacity: 0.95,
                },
                CatSpot {
                    part: "body".to_string(),
                    x: 0.3,
                    y: 0.08,
                    rx: 6.0,
                    ry: 3.8,
                    rotation: -0.25,
                    color: "#e8b84b".to_string(),
                    opacity: 0.95,
                },
                CatSpot {
                    part: "body".to_string(),
                    x: 0.02,
                    y: 0.36,
                    rx: 5.0,
                    ry: 3.2,
                    rotation: 0.12,
                    color: "#e8b84b".to_string(),
                    opacity: 0.9,
                },
            ],
        },
        CatSkinConfig {
            id: "okcat".to_string(),
            name: "OK蓝猫".to_string(),
            emoji: Some("💙".to_string()),
            builtin: true,
            fur_color: "#42a4f4".to_string(),
            fur_secondary_color: Some("#2f86dd".to_string()),
            outline_color: Some("#2a6fb8".to_string()),
            leg_line_color: Some("rgba(23, 73, 140, 0.60)".to_string()),
            pattern: Some("solid".to_string()),
            mask_color: None,
            forehead_bridge_color: None,
            flank_color: None,
            belly_bib_color: Some("#ffffff".to_string()),
            stripe_color: None,
            calico_patch_color: None,
            jacket_color: None,
            jacket_trim_color: None,
            ear_outer_color: None,
            ear_tip_color: None,
            ear_inner_color: Some("#ffffff".to_string()),
            ear_tuft_color: None,
            tail_color: None,
            tail_tip_color: None,
            tail_fluffy: None,
            tail_stripes: None,
            face_stripes: None,
            eye_color_top: "#ffffff".to_string(),
            eye_color_bottom: Some("#f0f6fc".to_string()),
            pupil_color: Some("#1f86e0".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: Some("rgba(16, 28, 48, 0.85)".to_string()),
            squint_color: Some("#101c30".to_string()),
            squint_glow_color: None,
            nose_color: Some("#1c2430".to_string()),
            mouth_color: Some("rgba(26, 35, 52, 0.85)".to_string()),
            blush_color: Some("rgba(126, 190, 255, 0.55)".to_string()),
            whisker_color: Some("rgba(23, 43, 77, 0.65)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: None,
            arm_color: Some("#42a4f4".to_string()),
            paw_color: Some("#42a4f4".to_string()),
            paw_outline_color: Some("#2a6fb8".to_string()),
            arm_crease_color: None,
            accent_color: Some("#2f8de8".to_string()),
            accent_side_color: Some("#1b62b8".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#226cbf".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#226cbf".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#226cbf".to_string(),
                    opacity: 1.0,
                },
            ],
        },
        CatSkinConfig {
            id: "okwhite".to_string(),
            name: "OK白猫".to_string(),
            emoji: Some("🤍".to_string()),
            builtin: true,
            fur_color: "#f2f5f9".to_string(),
            fur_secondary_color: Some("#e3e9f1".to_string()),
            outline_color: Some("#b6c1cf".to_string()),
            leg_line_color: Some("rgba(148, 160, 176, 0.62)".to_string()),
            pattern: Some("solid".to_string()),
            mask_color: None,
            forehead_bridge_color: None,
            flank_color: None,
            belly_bib_color: Some("#ffffff".to_string()),
            stripe_color: None,
            calico_patch_color: None,
            jacket_color: None,
            jacket_trim_color: None,
            ear_outer_color: Some("#f2f5f9".to_string()),
            ear_tip_color: None,
            ear_inner_color: Some("#f2d3da".to_string()),
            ear_tuft_color: None,
            tail_color: Some("#f2f5f9".to_string()),
            tail_tip_color: None,
            tail_fluffy: None,
            tail_stripes: None,
            face_stripes: None,
            eye_color_top: "#2f7fd0".to_string(),
            eye_color_bottom: Some("#7cc3ee".to_string()),
            pupil_color: Some("#0e1524".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: Some("rgba(30, 40, 58, 0.85)".to_string()),
            squint_color: Some("#22304a".to_string()),
            squint_glow_color: None,
            nose_color: Some("#1c2430".to_string()),
            mouth_color: Some("rgba(58, 62, 74, 0.85)".to_string()),
            blush_color: Some("rgba(244, 150, 170, 0.55)".to_string()),
            whisker_color: Some("rgba(110, 122, 140, 0.62)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: Some(true),
            arm_color: Some("#f2f5f9".to_string()),
            paw_color: Some("#f2f5f9".to_string()),
            paw_outline_color: Some("#b6c1cf".to_string()),
            arm_crease_color: Some("rgba(148, 160, 176, 0.55)".to_string()),
            accent_color: Some("#7cc9e8".to_string()),
            accent_side_color: Some("#4ba8cc".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#c2e9f6".to_string(),
                    opacity: 0.75,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#bfe7f5".to_string(),
                    opacity: 0.75,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#bfe7f5".to_string(),
                    opacity: 0.75,
                },
            ],
        },
        CatSkinConfig {
            id: "okpanda".to_string(),
            name: "OK大熊猫".to_string(),
            emoji: Some("🐼".to_string()),
            builtin: true,
            fur_color: "#f4f6f8".to_string(),
            fur_secondary_color: Some("#e2e6ea".to_string()),
            outline_color: Some("#b9c0c9".to_string()),
            leg_line_color: Some("rgba(150, 158, 170, 0.62)".to_string()),
            pattern: Some("solid".to_string()),
            mask_color: None,
            forehead_bridge_color: None,
            flank_color: None,
            belly_bib_color: Some("#ffffff".to_string()),
            stripe_color: None,
            calico_patch_color: None,
            jacket_color: None,
            jacket_trim_color: None,
            ear_outer_color: Some("#23262b".to_string()),
            ear_tip_color: None,
            ear_inner_color: Some("#3a3f47".to_string()),
            ear_tuft_color: None,
            tail_color: Some("#f4f6f8".to_string()),
            tail_tip_color: None,
            tail_fluffy: Some(false),
            tail_stripes: Some(false),
            face_stripes: None,
            eye_color_top: "#4a3a2c".to_string(),
            eye_color_bottom: Some("#9a7448".to_string()),
            pupil_color: Some("#0e0c0a".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: Some("rgba(20, 22, 28, 0.85)".to_string()),
            squint_color: Some("#1a1d24".to_string()),
            squint_glow_color: None,
            nose_color: Some("#16181d".to_string()),
            mouth_color: Some("rgba(40, 44, 52, 0.85)".to_string()),
            blush_color: Some("rgba(244, 150, 170, 0.45)".to_string()),
            whisker_color: Some("rgba(110, 118, 130, 0.62)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: Some(true),
            arm_color: Some("#23262b".to_string()),
            paw_color: Some("#23262b".to_string()),
            paw_outline_color: Some("#101215".to_string()),
            arm_crease_color: Some("rgba(200, 205, 215, 0.40)".to_string()),
            accent_color: Some("#a8b0b8".to_string()),
            accent_side_color: Some("#2a2e33".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#7a8494".to_string(),
                    opacity: 0.75,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#7a8494".to_string(),
                    opacity: 0.75,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#7a8494".to_string(),
                    opacity: 0.75,
                },
            ],
        },
        CatSkinConfig {
            id: "orange-tabby".to_string(),
            name: "OK大橘".to_string(),
            emoji: Some("🍊".to_string()),
            builtin: true,
            fur_color: "#f2a452".to_string(),
            fur_secondary_color: Some("#e38c38".to_string()),
            outline_color: Some("#6b4322".to_string()),
            leg_line_color: Some("rgba(107, 67, 34, 0.60)".to_string()),
            pattern: Some("tabby".to_string()),
            mask_color: None,
            forehead_bridge_color: None,
            flank_color: None,
            belly_bib_color: Some("#fdf6e8".to_string()),
            stripe_color: Some("#c8823a".to_string()),
            calico_patch_color: None,
            jacket_color: None,
            jacket_trim_color: None,
            ear_outer_color: Some("#e38c38".to_string()),
            ear_tip_color: None,
            ear_inner_color: Some("#f3b9b5".to_string()),
            ear_tuft_color: None,
            tail_color: Some("#eb9640".to_string()),
            tail_tip_color: Some("#c8823a".to_string()),
            tail_fluffy: Some(false),
            tail_stripes: Some(true),
            face_stripes: Some(false),
            eye_color_top: "#b86b14".to_string(),
            eye_color_bottom: Some("#ffd369".to_string()),
            pupil_color: Some("#141210".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: Some("rgba(82, 52, 24, 0.78)".to_string()),
            squint_color: Some("#523318".to_string()),
            squint_glow_color: None,
            nose_color: Some("#ee8d98".to_string()),
            mouth_color: Some("rgba(92, 62, 36, 0.80)".to_string()),
            blush_color: Some("#f596a2".to_string()),
            whisker_color: Some("rgba(107, 67, 34, 0.56)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: Some(true),
            arm_color: Some("#f2a452".to_string()),
            paw_color: Some("#fdf6e8".to_string()),
            paw_outline_color: Some("#6b4322".to_string()),
            arm_crease_color: None,
            accent_color: Some("#ffb347".to_string()),
            accent_side_color: Some("#cc7a16".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#e09a4e".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#e09a4e".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#e09a4e".to_string(),
                    opacity: 1.0,
                },
            ],
        },
        CatSkinConfig {
            id: "calico".to_string(),
            name: "OK三花".to_string(),
            emoji: Some("🌸".to_string()),
            builtin: true,
            fur_color: "#fcfaf5".to_string(),
            fur_secondary_color: Some("#f1ece2".to_string()),
            outline_color: Some("#4f4640".to_string()),
            leg_line_color: Some("rgba(79, 70, 64, 0.60)".to_string()),
            pattern: Some("calico".to_string()),
            mask_color: Some("#f2b271".to_string()),
            forehead_bridge_color: None,
            flank_color: None,
            belly_bib_color: None,
            stripe_color: None,
            calico_patch_color: Some("#5f564f".to_string()),
            jacket_color: None,
            jacket_trim_color: None,
            ear_outer_color: Some("#5f564f".to_string()),
            ear_tip_color: None,
            ear_inner_color: Some("#f2bfc4".to_string()),
            ear_tuft_color: None,
            tail_color: Some("#5f564f".to_string()),
            tail_tip_color: Some("#f2b271".to_string()),
            tail_fluffy: Some(false),
            tail_stripes: Some(false),
            face_stripes: None,
            eye_color_top: "#5a8f3d".to_string(),
            eye_color_bottom: Some("#c9e87c".to_string()),
            pupil_color: Some("#101412".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: Some("rgba(46, 44, 42, 0.80)".to_string()),
            squint_color: Some("#383230".to_string()),
            squint_glow_color: None,
            nose_color: Some("#ef95a2".to_string()),
            mouth_color: Some("rgba(76, 68, 66, 0.80)".to_string()),
            blush_color: Some("#f498a8".to_string()),
            whisker_color: Some("rgba(86, 76, 70, 0.56)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: Some(true),
            arm_color: Some("#fcfaf5".to_string()),
            paw_color: Some("#fcfaf5".to_string()),
            paw_outline_color: Some("#4f4640".to_string()),
            arm_crease_color: None,
            accent_color: Some("#ffa6c1".to_string()),
            accent_side_color: Some("#cc6c8b".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#f4bb7f".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#f4bb7f".to_string(),
                    opacity: 1.0,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#f4bb7f".to_string(),
                    opacity: 1.0,
                },
            ],
        },
        CatSkinConfig {
            id: "tuxedo".to_string(),
            name: "OK奶牛".to_string(),
            emoji: Some("🐄".to_string()),
            builtin: true,
            fur_color: "#1d1f24".to_string(),
            fur_secondary_color: Some("#15171b".to_string()),
            outline_color: Some("#141519".to_string()),
            leg_line_color: Some("rgba(120, 126, 138, 0.58)".to_string()),
            pattern: Some("tuxedo".to_string()),
            mask_color: None,
            forehead_bridge_color: None,
            flank_color: None,
            belly_bib_color: Some("#faf9f5".to_string()),
            stripe_color: None,
            calico_patch_color: None,
            jacket_color: None,
            jacket_trim_color: None,
            ear_outer_color: Some("#1d1f24".to_string()),
            ear_tip_color: None,
            ear_inner_color: Some("#dfb6bc".to_string()),
            ear_tuft_color: None,
            tail_color: Some("#1d1f24".to_string()),
            tail_tip_color: Some("#faf9f5".to_string()),
            tail_fluffy: Some(false),
            tail_stripes: Some(false),
            face_stripes: None,
            eye_color_top: "#6db840".to_string(),
            eye_color_bottom: Some("#d8f568".to_string()),
            pupil_color: Some("#0e1012".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: None,
            squint_color: Some("#c8f052".to_string()),
            squint_glow_color: None,
            nose_color: Some("#ee9aa6".to_string()),
            mouth_color: Some("rgba(56, 60, 68, 0.78)".to_string()),
            blush_color: Some("#f492a6".to_string()),
            whisker_color: Some("rgba(214, 218, 224, 0.62)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: Some(true),
            arm_color: Some("#1d1f24".to_string()),
            paw_color: Some("#faf9f5".to_string()),
            paw_outline_color: Some("#2c2f38".to_string()),
            arm_crease_color: Some("rgba(216, 218, 222, 0.56)".to_string()),
            accent_color: Some("#7ee8a6".to_string()),
            accent_side_color: Some("#3aa666".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#343b47".to_string(),
                    opacity: 0.55,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#343b47".to_string(),
                    opacity: 0.55,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#343b47".to_string(),
                    opacity: 0.55,
                },
            ],
        },
        CatSkinConfig {
            id: "siamese".to_string(),
            name: "OK暹罗".to_string(),
            emoji: Some("🤎".to_string()),
            builtin: true,
            fur_color: "#f3eadb".to_string(),
            fur_secondary_color: Some("#e2d4be".to_string()),
            outline_color: Some("#4c3b30".to_string()),
            leg_line_color: Some("rgba(76, 59, 48, 0.58)".to_string()),
            pattern: Some("siamese".to_string()),
            mask_color: Some("#6d5646".to_string()),
            forehead_bridge_color: None,
            flank_color: Some("#cbb9a0".to_string()),
            belly_bib_color: None,
            stripe_color: None,
            calico_patch_color: None,
            jacket_color: None,
            jacket_trim_color: None,
            ear_outer_color: Some("#5a463a".to_string()),
            ear_tip_color: Some("#463527".to_string()),
            ear_inner_color: Some("#bfa494".to_string()),
            ear_tuft_color: None,
            tail_color: Some("#6d5646".to_string()),
            tail_tip_color: Some("#463527".to_string()),
            tail_fluffy: Some(false),
            tail_stripes: Some(false),
            face_stripes: None,
            eye_color_top: "#245ab8".to_string(),
            eye_color_bottom: Some("#8ad4ff".to_string()),
            pupil_color: Some("#0e1320".to_string()),
            eye_catchlight: Some(true),
            eye_rim_color: Some("rgba(28, 22, 18, 0.80)".to_string()),
            squint_color: Some("#8ad4ff".to_string()),
            squint_glow_color: None,
            nose_color: Some("#54423a".to_string()),
            mouth_color: Some("rgba(56, 42, 34, 0.78)".to_string()),
            blush_color: Some("#e89aa6".to_string()),
            whisker_color: Some("rgba(98, 82, 70, 0.58)".to_string()),
            closed_happy_eyes: Some(true),
            show_brows: Some(true),
            arm_color: Some("#77604f".to_string()),
            paw_color: Some("#54423a".to_string()),
            paw_outline_color: Some("#463527".to_string()),
            arm_crease_color: Some("rgba(220, 208, 194, 0.45)".to_string()),
            accent_color: Some("#72c4ff".to_string()),
            accent_side_color: Some("#3a84c8".to_string()),
            spots: vec![
                CatSpot {
                    part: "head".to_string(),
                    x: 0.0,
                    y: -0.72,
                    rx: 15.0,
                    ry: 6.0,
                    rotation: 0.0,
                    color: "#b3a291".to_string(),
                    opacity: 0.75,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: -0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#b3a291".to_string(),
                    opacity: 0.75,
                },
                CatSpot {
                    part: "head".to_string(),
                    x: 0.26,
                    y: -0.46,
                    rx: 5.5,
                    ry: 5.5,
                    rotation: 0.0,
                    color: "#b3a291".to_string(),
                    opacity: 0.75,
                },
            ],
        },
    ]
}

// 加载用户自定义猫皮肤
pub fn load_custom_cats() -> Vec<CatSkinConfig> {
    let path = cats_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(mut parsed) = serde_json::from_str::<Vec<CatSkinConfig>>(&content) {
            for c in &mut parsed {
                c.id = sanitize_cat_id(&c.id);
                c.builtin = false;
            }
            return parsed;
        }
    }
    vec![]
}

// 保存用户自定义猫皮肤
pub fn save_custom_cats(cats: &[CatSkinConfig]) -> Result<(), String> {
    let path = cats_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(cats).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}

// 合并内置与自定义猫皮肤列表
pub fn all_cats() -> Vec<CatSkinConfig> {
    let mut list = builtin_cats();
    let custom = load_custom_cats();
    for c in custom {
        if let Some(existing) = list.iter_mut().find(|x| x.id == c.id) {
            let was_builtin = existing.builtin;
            *existing = c;
            existing.builtin = was_builtin;
        } else {
            list.push(c);
        }
    }
    list
}

// 新增或更新自定义猫皮肤(MCP 捏猫入口)
pub fn upsert_custom_cat(mut cat: CatSkinConfig) -> Result<CatSkinConfig, String> {
    cat.id = sanitize_cat_id(&cat.id);
    if cat.name.trim().is_empty() {
        cat.name = cat.id.clone();
    }
    cat.builtin = false;

    let mut custom = load_custom_cats();
    if let Some(existing) = custom.iter_mut().find(|c| c.id == cat.id) {
        *existing = cat.clone();
    } else {
        custom.push(cat.clone());
    }
    save_custom_cats(&custom)?;
    Ok(cat)
}

// 删除自定义猫皮肤
pub fn delete_custom_cat(id: &str) -> Result<bool, String> {
    let clean_id = sanitize_cat_id(id);
    let mut custom = load_custom_cats();
    let before = custom.len();
    custom.retain(|c| c.id != clean_id);
    if custom.len() == before {
        return Ok(false);
    }
    save_custom_cats(&custom)?;
    Ok(true)
}

// 判断猫种是否存在
pub fn cat_exists(id: &str) -> bool {
    let clean = sanitize_cat_id(id);
    all_cats().iter().any(|c| c.id == clean)
}

// 生成猫皮肤字段说明(供 AI 工具理解 schema)
pub fn cat_schema_guide() -> serde_json::Value {
    serde_json::json!({
        "description": "OkmCat Custom Cat Skin Schema. Pass any custom cat JSON to upsert_cat (with activate: true) to immediately add and render it live on the user's desktop!",
        "patterns": {
            "solid": "Single coat color (e.g., British Shorthair blue, white Persian, golden chinchilla, black cat)",
            "bicolor": "Ragdoll / bicolor inverted-V face mask (uses maskColor, foreheadBridgeColor, flankColor)",
            "tuxedo": "Black/dark hood & back with clean white chin/chest bib and white mittens (uses furColor + bellyBibColor + pawColor)",
            "tabby": "Forehead M stripes, cheek stripes, back/flank stripes, and ringed tail (uses furColor + stripeColor + bellyBibColor + tailStripes: true)",
            "calico": "Creamy white base with asymmetric warm orange & dark espresso patches (uses furColor + maskColor + calicoPatchColor)",
            "siamese": "Creamy body with dark seal/chocolate face mask, dark ears, dark paws, dark tail, sapphire eyes"
        },
        "spotsGuide": "Optional array of unique pet markings (spots) on 'head', 'body', 'leftArm', or 'rightArm'. For head/body: x and y are normalized (-1..1). For leftArm/rightArm: x is 0..1 from shoulder to paw, y is lateral offset in px.",
        "examples": {
            "orangeTabby": {
                "id": "orange-tabby",
                "name": "大橘猫",
                "emoji": "🍊",
                "pattern": "tabby",
                "furColor": "#f2a452",
                "furSecondaryColor": "#e38c38",
                "outlineColor": "#6b4322",
                "bellyBibColor": "#fdf6e8",
                "stripeColor": "#b85d19",
                "earOuterColor": "#e38c38",
                "earInnerColor": "#f3b9b5",
                "tailColor": "#eb9640",
                "tailTipColor": "#b85d19",
                "tailStripes": true,
                "eyeColorTop": "#b86b14",
                "eyeColorBottom": "#ffd369",
                "eyeCatchlight": true,
                "noseColor": "#ee8d98",
                "blushColor": "#f596a2",
                "armColor": "#f2a452",
                "pawColor": "#fdf6e8",
                "accentColor": "#ffb347",
                "accentSideColor": "#cc7a16"
            },
            "calico": {
                "id": "calico",
                "name": "三花猫",
                "emoji": "🌸",
                "pattern": "calico",
                "furColor": "#fcfaf5",
                "outlineColor": "#4f4640",
                "maskColor": "#ea9446",
                "calicoPatchColor": "#3c3634",
                "earOuterColor": "#3c3634",
                "earInnerColor": "#f2bfc4",
                "tailColor": "#3c3634",
                "tailTipColor": "#ea9446",
                "eyeColorTop": "#5a8f3d",
                "eyeColorBottom": "#c9e87c",
                "eyeCatchlight": true,
                "noseColor": "#ef95a2",
                "blushColor": "#f498a8",
                "pawColor": "#fcfaf5",
                "accentColor": "#ffa6c1",
                "accentSideColor": "#cc6c8b"
            },
            "tuxedo": {
                "id": "tuxedo",
                "name": "奶牛猫",
                "emoji": "🐄",
                "pattern": "tuxedo",
                "furColor": "#1d1f24",
                "outlineColor": "#141519",
                "bellyBibColor": "#faf9f5",
                "earInnerColor": "#dfb6bc",
                "tailColor": "#1d1f24",
                "tailTipColor": "#faf9f5",
                "eyeColorTop": "#6db840",
                "eyeColorBottom": "#d8f568",
                "eyeCatchlight": true,
                "noseColor": "#ee9aa6",
                "armColor": "#1d1f24",
                "pawColor": "#faf9f5",
                "pawOutlineColor": "#2c2f38",
                "accentColor": "#7ee8a6",
                "accentSideColor": "#3aa666"
            },
            "siamese": {
                "id": "siamese",
                "name": "暹罗猫",
                "emoji": "🤎",
                "pattern": "siamese",
                "furColor": "#f3eadb",
                "furSecondaryColor": "#e2d4be",
                "outlineColor": "#4c3b30",
                "maskColor": "#4a382c",
                "earOuterColor": "#3e2e24",
                "earTipColor": "#2c2018",
                "tailColor": "#4a382c",
                "tailTipColor": "#2c2018",
                "eyeColorTop": "#245ab8",
                "eyeColorBottom": "#8ad4ff",
                "eyeCatchlight": true,
                "noseColor": "#3c2b22",
                "armColor": "#5a4638",
                "pawColor": "#3c2c22",
                "accentColor": "#72c4ff",
                "accentSideColor": "#3a84c8"
            }
        }
    })
}
