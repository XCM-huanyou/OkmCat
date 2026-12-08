# -*- coding: utf-8 -*-
"""从 src-tauri/icons/icon.png 生成 Android 各密度启动图标。

生成 ic_launcher.png(方形)与 ic_launcher_round.png(圆形裁剪),
输出到 android/app/src/main/res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/。
"""
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src-tauri', 'icons', 'icon.png')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')

DENSITIES = {
    'mdpi': 48,
    'hdpi': 72,
    'xhdpi': 96,
    'xxhdpi': 144,
    'xxxhdpi': 192,
}


def make_round(img: Image.Image) -> Image.Image:
    """把方形图标裁剪为圆形(带抗锯齿的 alpha 蒙版)。"""
    size = img.size[0]
    mask = Image.new('L', (size * 4, size * 4), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size * 4, size * 4), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    out = img.copy()
    out.putalpha(mask)
    return out


def main() -> None:
    src = Image.open(SRC).convert('RGBA')
    for density, size in DENSITIES.items():
        folder = os.path.join(RES, f'mipmap-{density}')
        os.makedirs(folder, exist_ok=True)
        square = src.resize((size, size), Image.LANCZOS)
        square.save(os.path.join(folder, 'ic_launcher.png'))
        make_round(square).save(os.path.join(folder, 'ic_launcher_round.png'))
        print(f'{density}: {size}x{size} ok')
    print('done ->', RES)


if __name__ == '__main__':
    main()
