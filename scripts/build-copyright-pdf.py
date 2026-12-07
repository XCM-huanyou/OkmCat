# -*- coding: utf-8 -*-
"""生成软著源程序鉴别材料 PDF:前30页+后30页,每页55行,A4。"""
import glob
import io
import os

from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'docs', 'OkmCat-v2.2.4-源程序鉴别材料.pdf')
SOFT_NAME = 'OK猫桌面智能宠物软件(OkmCat) V2.2.4'

pdfmetrics.registerFont(TTFont('Song', r'C:\Windows\Fonts\simsun.ttc', subfontIndex=0))

ORDER = [
    'src/main.ts', 'src/catEngine3d.ts', 'src/catEngine.ts', 'src/furShader3d.ts',
    'src/keyboard3d.ts', 'src/keyboardLayout.ts', 'src/catSkins.ts', 'src/catAvatar.ts',
    'src/performanceMode.ts', 'src/practiceSongs.ts', 'src/pianoAudio.ts',
    'src/praiseChat.ts', 'src/praiseBot.ts', 'src/snackBag.ts', 'src/typingRewards.ts',
    'src/audio.ts', 'src/authGate.ts', 'src/statReporter.ts', 'src/menuMain.ts',
    'src/obsMain.ts', 'src/webPet.ts', 'src/androidEntry.ts', 'src/vite-env.d.ts',
    'src/style.css',
    'src-tauri/src/main.rs', 'src-tauri/src/lib.rs', 'src-tauri/src/cats.rs',
    'src-tauri/src/config.rs', 'src-tauri/src/input_hook.rs', 'src-tauri/src/privacy.rs',
    'src-tauri/src/game_detect.rs', 'src-tauri/src/obs.rs', 'src-tauri/src/mcp.rs',
    'src-tauri/src/tray.rs', 'src-tauri/src/updater.rs', 'src-tauri/src/macos_window.rs',
    'src-tauri/src/windows_display.rs', 'src-tauri/src/win7_layered.rs',
    'src-tauri/build.rs',
    'website/src/main.ts', 'website/src/i18n.ts', 'website/src/builtinCats.ts',
    'website/src/webKeyMap.ts',
]

files = [f for f in ORDER if os.path.isfile(os.path.join(ROOT, f))]
files += sorted(set(glob.glob(os.path.join(ROOT, 'android/app/src/**/*.kt'), recursive=True)))

lines = []
for f in files:
    rel = os.path.relpath(f, ROOT).replace('\\', '/')
    lines.append(f'// ========== 文件: {rel} ==========')
    with io.open(f, encoding='utf-8') as fh:
        for ln in fh.read().splitlines():
            lines.append(ln.replace('\t', '    '))
    lines.append('')

PER_PAGE = 55
half = PER_PAGE * 30
if len(lines) > half * 2:
    picked = lines[:half] + lines[-half:]
else:
    picked = lines + [''] * (half * 2 - len(lines))

PAGE_W, PAGE_H = A4
MARGIN_L, MARGIN_T = 40, 58
LINE_H = (PAGE_H - MARGIN_T - 42) / PER_PAGE
FONT_SIZE = 7.2
MAX_CHARS = 118

c = canvas.Canvas(OUT, pagesize=A4)
total_pages = (len(picked) + PER_PAGE - 1) // PER_PAGE

for page in range(total_pages):
    c.setFont('Song', 9)
    c.drawString(MARGIN_L, PAGE_H - 34, f'{SOFT_NAME}  源程序鉴别材料')
    c.drawRightString(PAGE_W - MARGIN_L, PAGE_H - 34, f'第 {page + 1} 页 共 {total_pages} 页')
    c.setLineWidth(0.5)
    c.line(MARGIN_L, PAGE_H - 40, PAGE_W - MARGIN_L, PAGE_H - 40)
    c.setFont('Song', FONT_SIZE)
    chunk = picked[page * PER_PAGE:(page + 1) * PER_PAGE]
    y = PAGE_H - MARGIN_T
    for ln in chunk:
        c.drawString(MARGIN_L, y, ln[:MAX_CHARS])
        y -= LINE_H
    c.showPage()

c.save()
print(f'files: {len(files)}, total lines: {len(lines)}, pages: {total_pages}')
print('PDF:', OUT, os.path.getsize(OUT), 'bytes')
