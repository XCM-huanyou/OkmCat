# -*- coding: utf-8 -*-
"""生成软著源程序鉴别材料的可编辑 Word 版:前30页+后30页,每页55行,A4。

取源逻辑与 scripts/build-copyright-pdf.py 完全一致(同一 ORDER、同一截取规则),
保证 Word 版与已提交的 PDF 版代码内容完全一致。
"""
import glob
import io
import os

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Mm, Pt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'docs', 'OkmCat-v2.2.4-源程序鉴别材料.docx')
HEADER_TEXT = 'OK猫桌面智能宠物软件(OkmCat) V2.2.4 源程序鉴别材料'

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
    rel = os.path.relpath(os.path.join(ROOT, f), ROOT).replace('\\', '/')
    lines.append(f'// ========== 文件: {rel} ==========')
    with io.open(os.path.join(ROOT, f), encoding='utf-8') as fh:
        for ln in fh.read().splitlines():
            lines.append(ln.replace('\t', '    '))
    lines.append('')

PER_PAGE = 55
half = PER_PAGE * 30
if len(lines) > half * 2:
    picked = lines[:half] + lines[-half:]
else:
    picked = lines + [''] * (half * 2 - len(lines))


def set_font(run, east='宋体', latin='Courier New', size=7.5, bold=False):
    run.font.name = latin
    run._element.rPr.rFonts.set(qn('w:eastAsia'), east)
    run.font.size = Pt(size)
    run.font.bold = bold


def add_field(paragraph, instr):
    run = paragraph.add_run()
    r = run._r
    fld1 = OxmlElement('w:fldChar')
    fld1.set(qn('w:fldCharType'), 'begin')
    it = OxmlElement('w:instrText')
    it.set(qn('xml:space'), 'preserve')
    it.text = instr
    fld2 = OxmlElement('w:fldChar')
    fld2.set(qn('w:fldCharType'), 'separate')
    t = OxmlElement('w:t')
    t.text = '1'
    fld3 = OxmlElement('w:fldChar')
    fld3.set(qn('w:fldCharType'), 'end')
    for el in (fld1, it, fld2, t, fld3):
        r.append(el)
    return run


doc = Document()
sec = doc.sections[0]
sec.page_width = Mm(210)
sec.page_height = Mm(297)
sec.top_margin = Cm(2)
sec.bottom_margin = Cm(2)
sec.left_margin = Cm(2)
sec.right_margin = Cm(2)

normal = doc.styles['Normal']
normal.font.name = 'Courier New'
normal._element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
normal.font.size = Pt(7.5)
normal.paragraph_format.space_after = Pt(0)
normal.paragraph_format.line_spacing = 1.0

hp = sec.header.paragraphs[0]
hp.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_font(hp.add_run(HEADER_TEXT), east='黑体', latin='Arial', size=9)

fp = sec.footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_font(fp.add_run('第 '), east='宋体', latin='Arial', size=9)
add_field(fp, 'PAGE')
set_font(fp.add_run(' 页 共 '), east='宋体', latin='Arial', size=9)
add_field(fp, 'NUMPAGES')
set_font(fp.add_run(' 页'), east='宋体', latin='Arial', size=9)

for i, ln in enumerate(picked):
    p = doc.add_paragraph()
    if i > 0 and i % PER_PAGE == 0:
        p.paragraph_format.page_break_before = True
    is_sep = ln.startswith('// ========== 文件:')
    set_font(p.add_run(ln), size=7.5, bold=is_sep)

doc.save(OUT)
print(f'files: {len(files)}, total lines: {len(lines)}, picked: {len(picked)}, pages: {len(picked) // PER_PAGE}')
print('DOCX:', OUT, os.path.getsize(OUT), 'bytes')
