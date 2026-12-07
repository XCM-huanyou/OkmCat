# -*- coding: utf-8 -*-
"""给指定文件的函数定义批量插入中文注释。
用法: python scripts/annotate-fns.py <目标文件> <注释映射py文件>
映射文件内容为 COMMENTS = {'函数名': '中文说明', ...}
已在定义行上方有注释(// 或 /* 或 *)的函数自动跳过。
"""
import io
import re
import sys
import importlib.util


def main():
    target, mapfile = sys.argv[1], sys.argv[2]
    spec = importlib.util.spec_from_file_location('m', mapfile)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    comments = mod.COMMENTS

    with io.open(target, encoding='utf-8') as f:
        lines = f.read().splitlines(keepends=True)

    is_rust = target.endswith('.rs')
    if is_rust:
        pat_tpl = r'^(?P<ind>\s*)(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+__NAME__\b[^{;]*\{?\s*$'
    else:
        pat_tpl = (r'^(?P<ind>\s*)(?:(?:public|private|protected|static|abstract|override|async|export)\s+)*'
                   r'(?:function\s+)?__NAME__\s*[(<][^;]*\)\s*(?::[^{;]+)?\{\s*$')

    used = set()
    out = []
    inserted = 0
    for i, line in enumerate(lines):
        matched = None
        for name, cmt in comments.items():
            if name in used:
                continue
            m = re.match(pat_tpl.replace('__NAME__', re.escape(name)), line)
            if m:
                matched = (name, m.group('ind'))
                break
        if matched:
            name, ind = matched
            prev = ''
            for j in range(len(out) - 1, -1, -1):
                if out[j].strip():
                    prev = out[j].strip()
                    break
            has_doc = prev.startswith('//') or prev.startswith('*') or prev.startswith('/*')
            if not has_doc:
                out.append(f'{ind}// {comments[name]}\n')
                inserted += 1
            used.add(name)
        out.append(line)

    with io.open(target, 'w', encoding='utf-8', newline='') as f:
        f.writelines(out)
    missing = [k for k in comments if k not in used]
    print(f'{target}: 插入 {inserted} 条注释, 匹配 {len(used)}/{len(comments)}')
    if missing:
        print('  未匹配:', ', '.join(missing))


if __name__ == '__main__':
    main()
