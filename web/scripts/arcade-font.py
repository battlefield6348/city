#!/usr/bin/env python3
"""把街機紙條用的手寫字體「芫荽 Iansui」切成只含紙條用字的小字型（SIL OFL 1.1）。

用法：~/.cache/iini-arcade-assets/venv/bin/python web/scripts/arcade-font.py [Iansui-Regular.ttf]
需要 fonttools 與 brotli。紙條文字改了就重跑一次；缺字會列出來（畫紙條時會退回系統楷體）。
輸出：web/public/arcade/fonts/iansui-notes.woff2、iansui-notes.chars.txt、OFL.txt
"""
import re, shutil, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path.home() / '.cache/iini-arcade-assets/iansui'
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else CACHE / 'Iansui-Regular.ttf'
OUT = ROOT / 'public/arcade/fonts'
TEXT_FILES = ['catalog.ts', 'keymap.ts', 'duel/moves.ts', 'brawl/secrets.ts', 'brawl/heroes.ts']

chars = {chr(c) for c in range(0x20, 0x7f)}
for name in TEXT_FILES:
    text = (ROOT / 'src/city/arcade' / name).read_text(encoding='utf-8')
    chars |= {ch for ch in text if ord(ch) > 0x7f and ch not in '→↓↑←↘↙↗↖'}
chars.discard('\u3000')
chars.add('\u3000')

font = TTFont(SRC)
cmap = font.getBestCmap()
missing = sorted(ch for ch in chars if ord(ch) not in cmap and ch != '\u3000')
if missing:
    print('字體缺字（會退回系統字）：', ''.join(missing))

OUT.mkdir(parents=True, exist_ok=True)
options = subset.Options()
options.flavor = 'woff2'
options.layout_features = ['kern', 'locl']
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.notdef_outline = True
sub = subset.Subsetter(options)
sub.populate(text=''.join(sorted(chars)))
sub.subset(font)
subset.save_font(font, OUT / 'iansui-notes.woff2', options)
(OUT / 'iansui-notes.chars.txt').write_text(''.join(sorted(chars)), encoding='utf-8')
shutil.copy(CACHE / 'OFL.txt', OUT / 'OFL.txt')
print(f'{len(chars)} 字 → {(OUT / "iansui-notes.woff2").stat().st_size} bytes')
