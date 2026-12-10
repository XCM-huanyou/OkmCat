# -*- coding: utf-8 -*-
"""OkmCat 专属配音库维护脚本。

扫描源码中的猫咪台词(喂食短语/求夸回复/摸头语/提示语),生成:
1. public/voice/manifest.json  — {台词: 音频文件名} 映射(仅含已录制的)
2. public/voice/待录音清单.txt — 全部台词 + 录音状态 + 目标文件名

音频命名规则: md5(台词utf8)[:10].mp3,放入 public/voice/ 后重跑本脚本即可。
"""
import hashlib
import io
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE_DIR = os.path.join(ROOT, 'public', 'voice')
os.makedirs(VOICE_DIR, exist_ok=True)


def read(p: str) -> str:
    return io.open(os.path.join(ROOT, p), encoding='utf-8').read()


def chinese_literals(src: str, min_len: int = 2, max_len: int = 42) -> list:
    """抽取源码中的中文字符串字面量(过滤模板占位与纯 key)。"""
    out = []
    for m in re.finditer(r"'([^'\\]{%d,%d})'" % (min_len, max_len), src):
        s = m.group(1).strip()
        if re.search(r'[一-鿿]', s) and not re.search(r'\{|\}|%s|http|data-|class=|px|rgba|#', s):
            out.append(s)
    return out


def block_literals(src: str, start_marker: str, end_marker: str) -> list:
    """抽取两个标记之间的字符串字面量。"""
    i = src.find(start_marker)
    if i < 0:
        return []
    j = src.find(end_marker, i)
    if j < 0:
        j = len(src)
    return chinese_literals(src[i:j])


phrases = set()

# 1) 零食:喂食/吃糖短语
snack = read('src/snackBag.ts')
for marker in ('const FOOD_PHRASES', 'const CANDY_PHRASES'):
    for s in block_literals(snack, marker, '];'):
        phrases.add(s)

# 2) 求夸机器人:全部主题回复 + 通用/问候/感谢(剔除触发关键词 keys)
bot = read('src/praiseBot.ts')
bot_keys = set()
for km in re.finditer(r'(?:keys:\s*\[|_KEYS\s*=\s*\[)(.*?)\]', bot, re.S):
    for s in chinese_literals(km.group(1)):
        bot_keys.add(s)
for s in chinese_literals(bot):
    if s not in bot_keys:
        phrases.add(s)

# 3) 主程序:进食提醒/ earning 提示等 speakText 话术
main = read('src/main.ts')
for s in block_literals(main, 'function handleTypingRewardEvents', 'function '):
    phrases.add(s)

# 4) 摸头默认台词
phrases.add('我在')

phrases = sorted(phrases)


def fname(p: str) -> str:
    return hashlib.md5(p.encode('utf-8')).hexdigest()[:10] + '.mp3'


existing = {f for f in os.listdir(VOICE_DIR) if f.endswith('.mp3')}
manifest = {}
for p in phrases:
    f = fname(p)
    if f in existing:
        manifest[p] = f

with io.open(os.path.join(VOICE_DIR, 'manifest.json'), 'w', encoding='utf-8') as fh:
    json.dump(manifest, fh, ensure_ascii=False, indent=1)

lines = ['OkmCat 专属配音 · 待录音清单(共 %d 条,已录 %d 条)' % (len(phrases), len(manifest)), '',
         '命名规则:每条台词导出为一个 mp3,文件名 = 清单第三列,放入本目录后重跑 scripts/voice-build.py', '',
         '[状态] 台词 | 文件名', '']
for p in phrases:
    mark = '✓' if fname(p) in existing else '·'
    lines.append('%s %s | %s' % (mark, p, fname(p)))

with io.open(os.path.join(VOICE_DIR, '待录音清单.txt'), 'w', encoding='utf-8') as fh:
    fh.write('\n'.join(lines))

print('phrases:', len(phrases), '| recorded:', len(manifest))
print('manifest ->', os.path.join(VOICE_DIR, 'manifest.json'))
print('checklist ->', os.path.join(VOICE_DIR, '待录音清单.txt'))
