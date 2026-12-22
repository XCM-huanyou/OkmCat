# -*- coding: utf-8 -*-
"""把 website/src/builtinCats.ts 同步为 src-tauri/src/cats.rs 的 builtin_cats()。

桌面端猫列表来自 Rust 后端的 get_cats,必须与前端单一来源保持一致。
"""
import io
import json
import re

ROOT = r'H:/OkmCat'

# ---------- 1. TS -> JSON ----------
src = io.open(ROOT + '/website/src/builtinCats.ts', encoding='utf-8').read()
m = re.search(r'export const BUILTIN_WEB_CATS: CatSkinConfig\[\] = (\[.*?\n\]);', src, re.S)
assert m, '未找到 BUILTIN_WEB_CATS'
body = m.group(1)
body = re.sub(r'//.*', '', body)
body = re.sub(r'([{,]\s*)(\w+):', r'\1"\2":', body)      # 键加引号
body = body.replace("'", '"')
body = re.sub(r',(\s*[}\]])', r'\1', body)                # 去尾逗号
cats = json.loads(body)
print('parsed cats:', [c['id'] for c in cats])

# ---------- 2. JSON -> Rust ----------
FIELD_ORDER = [
    'id', 'name', 'emoji', 'builtin',
    'furColor', 'furSecondaryColor', 'outlineColor', 'legLineColor',
    'pattern', 'maskColor', 'foreheadBridgeColor', 'flankColor', 'bellyBibColor',
    'stripeColor', 'calicoPatchColor', 'jacketColor', 'jacketTrimColor',
    'earOuterColor', 'earTipColor', 'earInnerColor', 'earTuftColor',
    'tailColor', 'tailTipColor', 'tailFluffy', 'tailStripes', 'faceStripes',
    'eyeColorTop', 'eyeColorBottom', 'pupilColor', 'eyeCatchlight', 'eyeRimColor',
    'squintColor', 'squintGlowColor', 'noseColor', 'mouthColor', 'blushColor',
    'whiskerColor', 'closedHappyEyes', 'showBrows',
    'armColor', 'pawColor', 'pawOutlineColor', 'armCreaseColor',
    'accentColor', 'accentSideColor', 'spots',
]
RUST_NAME = {
    'id': 'id', 'name': 'name', 'emoji': 'emoji', 'builtin': 'builtin',
    'furColor': 'fur_color', 'furSecondaryColor': 'fur_secondary_color',
    'outlineColor': 'outline_color', 'legLineColor': 'leg_line_color',
    'pattern': 'pattern', 'maskColor': 'mask_color',
    'foreheadBridgeColor': 'forehead_bridge_color', 'flankColor': 'flank_color',
    'bellyBibColor': 'belly_bib_color', 'stripeColor': 'stripe_color',
    'calicoPatchColor': 'calico_patch_color',
    'jacketColor': 'jacket_color', 'jacketTrimColor': 'jacket_trim_color',
    'earOuterColor': 'ear_outer_color', 'earTipColor': 'ear_tip_color',
    'earInnerColor': 'ear_inner_color', 'earTuftColor': 'ear_tuft_color',
    'tailColor': 'tail_color', 'tailTipColor': 'tail_tip_color',
    'tailFluffy': 'tail_fluffy', 'tailStripes': 'tail_stripes',
    'faceStripes': 'face_stripes',
    'eyeColorTop': 'eye_color_top', 'eyeColorBottom': 'eye_color_bottom',
    'pupilColor': 'pupil_color', 'eyeCatchlight': 'eye_catchlight',
    'eyeRimColor': 'eye_rim_color', 'squintColor': 'squint_color',
    'squintGlowColor': 'squint_glow_color', 'noseColor': 'nose_color',
    'mouthColor': 'mouth_color', 'blushColor': 'blush_color',
    'whiskerColor': 'whisker_color', 'closedHappyEyes': 'closed_happy_eyes',
    'showBrows': 'show_brows', 'armColor': 'arm_color', 'pawColor': 'paw_color',
    'pawOutlineColor': 'paw_outline_color', 'armCreaseColor': 'arm_crease_color',
    'accentColor': 'accent_color', 'accentSideColor': 'accent_side_color',
    'spots': 'spots',
}
STR_FIELDS = {'id', 'name', 'furColor', 'eyeColorTop'}
PLAIN_BOOL = {'builtin'}
BOOL_FIELDS = {'tailFluffy', 'tailStripes', 'faceStripes', 'eyeCatchlight',
               'closedHappyEyes', 'showBrows'}


def rs_str(v):
    return f'"{v}".to_string()'


def rs_float(v):
    return repr(float(v))


def rs_opt(key, v):
    fn = RUST_NAME[key]
    if key in BOOL_FIELDS:
        inner = ('true' if v else 'false') if v is not None else None
        return f'{"Some(" + inner + ")" if inner is not None else "None"}'
    if v is None:
        return 'None'
    return f'Some({rs_str(v)})'


def emit_cat(c):
    lines = ['        CatSkinConfig {']
    for key in FIELD_ORDER:
        if key == 'spots':
            spots = c.get('spots') or []
            if not spots:
                lines.append('            spots: vec![],')
                continue
            lines.append('            spots: vec![')
            for sp in spots:
                lines.append('                CatSpot {')
                lines.append(f'                    part: {rs_str(sp["part"])},')
                lines.append(f'                    x: {rs_float(sp["x"])},')
                lines.append(f'                    y: {rs_float(sp["y"])},')
                lines.append(f'                    rx: {rs_float(sp["rx"])},')
                lines.append(f'                    ry: {rs_float(sp["ry"])},')
                lines.append(f'                    rotation: {rs_float(sp.get("rotation", 0.0))},')
                lines.append(f'                    color: {rs_str(sp["color"])},')
                lines.append(f'                    opacity: {rs_float(sp.get("opacity", 0.85))},')
                lines.append('                },')
            lines.append('            ],')
            continue
        v = c.get(key)
        fn = RUST_NAME[key]
        if key in STR_FIELDS:
            lines.append(f'            {fn}: {rs_str(v)},')
        elif key in PLAIN_BOOL:
            lines.append(f'            {fn}: {str(bool(v)).lower()},')
        else:
            lines.append(f'            {fn}: {rs_opt(key, v)},')
    lines.append('        },')
    return '\n'.join(lines)


new_body = 'pub fn builtin_cats() -> Vec<CatSkinConfig> {\n    vec![\n' + '\n'.join(
    emit_cat(c) for c in cats) + '\n    ]\n}'

rs_path = ROOT + '/src-tauri/src/cats.rs'
rs = io.open(rs_path, encoding='utf-8').read()
# 替换 builtin_cats 函数体
pat = re.compile(r'pub fn builtin_cats\(\) -> Vec<CatSkinConfig> \{.*?\n\}', re.S)
assert pat.search(rs), 'builtin_cats 未找到'
rs = pat.sub(lambda _: new_body, rs, count=1)

# 结构体补 face_stripes 字段(tail_stripes 之后)
if 'pub face_stripes' not in rs:
    anchor = '    #[serde(default)]\n    pub tail_stripes: Option<bool>,\n'
    assert anchor in rs
    rs = rs.replace(anchor, anchor + '    #[serde(default)]\n    pub face_stripes: Option<bool>,\n')

# 结构体补 jacket 字段(calico_patch_color 之后)
if 'pub jacket_color' not in rs:
    anchor = '    #[serde(default)]\n    pub calico_patch_color: Option<String>,\n'
    assert anchor in rs
    rs = rs.replace(anchor, anchor + '    #[serde(default)]\n    pub jacket_color: Option<String>,\n    #[serde(default)]\n    pub jacket_trim_color: Option<String>,\n')

io.open(rs_path, 'w', encoding='utf-8', newline='\n').write(rs)
print('cats.rs synced, jacket fields added')
