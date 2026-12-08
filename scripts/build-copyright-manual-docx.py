# -*- coding: utf-8 -*-
"""生成软著文档鉴别材料(操作说明书)的可编辑 Word 版。

内容数据与 PDF 版同源,均来自 scripts/copyright-manual-content.py,
保证 Word 版与已提交的 PDF 版文字、章节、截图完全一致。
"""
import importlib.util
import os

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Mm, Pt

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'docs', 'OkmCat-v2.2.4-文档鉴别材料-操作说明书.docx')
HEADER_TEXT = 'OK猫桌面智能宠物软件(OkmCat) V2.2.4 文档鉴别材料(操作说明书)'
SHOTS = os.path.join(ROOT, 'docs', 'manual-shots')

spec = importlib.util.spec_from_file_location(
    'manual_content', os.path.join(HERE, 'copyright-manual-content.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
DOC = mod.DOC


def set_font(run, east='宋体', latin='Times New Roman', size=12, bold=False):
    run.font.name = latin
    run._element.rPr.rFonts.set(qn('w:eastAsia'), east)
    run.font.size = Pt(size)
    run.font.bold = bold


def add_field(paragraph, instr):
    """向段落追加一个 Word 字段(如 PAGE / NUMPAGES)。"""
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
sec.top_margin = Cm(2.5)
sec.bottom_margin = Cm(2)
sec.left_margin = Cm(2)
sec.right_margin = Cm(2)

normal = doc.styles['Normal']
normal.font.name = 'Times New Roman'
normal._element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
normal.font.size = Pt(12)

# 页眉:材料标题
hp = sec.header.paragraphs[0]
hp.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_font(hp.add_run(HEADER_TEXT), east='黑体', latin='Arial', size=9)

# 页脚:第 X 页 共 Y 页
fp = sec.footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_font(fp.add_run('第 '), size=9)
add_field(fp, 'PAGE')
set_font(fp.add_run(' 页 共 '), size=9)
add_field(fp, 'NUMPAGES')
set_font(fp.add_run(' 页'), size=9)

for b in DOC:
    kind = b[0]
    if kind == 'h1':
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(18)
        p.paragraph_format.space_after = Pt(12)
        set_font(p.add_run(b[1]), east='黑体', latin='Arial', size=16, bold=True)
    elif kind == 'h2':
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(6)
        set_font(p.add_run(b[1]), east='黑体', latin='Arial', size=13, bold=True)
    elif kind == 'p':
        p = doc.add_paragraph()
        p.paragraph_format.first_line_indent = Pt(24)
        p.paragraph_format.line_spacing = 1.5
        set_font(p.add_run(b[1]), size=12)
    elif kind == 'li':
        p = doc.add_paragraph()
        p.paragraph_format.line_spacing = 1.5
        set_font(p.add_run('· ' + b[1]), size=12)
    elif kind == 'img':
        name, wpt, cap = b[1], b[2], b[3]
        doc.add_picture(os.path.join(SHOTS, name), width=Cm(wpt / 28.35))
        doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
        cp = doc.add_paragraph()
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cp.paragraph_format.space_after = Pt(12)
        set_font(cp.add_run(cap), size=10.5, bold=True)
    elif kind == 'gap':
        continue

doc.save(OUT)
print('DOC blocks:', len(DOC))
print('DOCX:', OUT, os.path.getsize(OUT), 'bytes')
