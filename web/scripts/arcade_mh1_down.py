"""赤燼（Martial Hero 1）倒地條：原檔 Death 只跪倒不躺平。

前段用 Martial Hero 1 自己的 Death 0～4 格，後段接同作者 Martial Hero 2 Death 的倒下與躺平格（4～6），
逐色換成 Martial Hero 1 的調色盤、對齊腳底錨點。輸出 heroes/martial-hero-1/down.png（200×200 一格）。
"""
import os
from PIL import Image

CELL = 200
MH1_ANCHOR, MH2_ANCHOR = (94, 122), (97, 128)
PALETTE = {
    '08080d': '331a19', '000334': '331a19', '171723': '341a25', '1c1c27': '3c1e2b', '222232': '452432',
    '1d1d39': '4f2a3a', '323243': '4d2d2c',
    '232774': '97828a', '333892': 'beacb3', '1f0d60': '7c5969', 'ffffff': 'beacb3',
    '878790': '442b61', 'a0a0ad': '5f4181', 'b5a4a4': '9e7688',
    'a11324': 'ce2038', 'cd2c3f': 'ce2038', '881422': '8a0b41',
    'b47d55': '9e7688', 'c9a179': '9a7686',
}
RGB = {tuple(bytes.fromhex(k)): tuple(bytes.fromhex(v)) for k, v in PALETTE.items()}


def cells(path):
    im = Image.open(path).convert('RGBA')
    return [im.crop((i * CELL, 0, (i + 1) * CELL, CELL)) for i in range(im.width // CELL)]


def recolor(fr):
    px = fr.load()
    for y in range(fr.height):
        for x in range(fr.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (*RGB.get((r, g, b), (r, g, b)), a)
    return fr


def build(heroes_dir):
    own = cells(os.path.join(heroes_dir, 'martial-hero-1', 'death.png'))[:5]
    dx, dy = MH1_ANCHOR[0] - MH2_ANCHOR[0], MH1_ANCHOR[1] - MH2_ANCHOR[1]
    borrowed = []
    for fr in cells(os.path.join(heroes_dir, 'martial-hero-2', 'death.png'))[4:7]:
        moved = Image.new('RGBA', (CELL, CELL))
        moved.alpha_composite(recolor(fr), (dx, dy))
        borrowed.append(moved)
    frames = own + borrowed
    out = Image.new('RGBA', (CELL * len(frames), CELL))
    for i, fr in enumerate(frames):
        out.alpha_composite(fr, (i * CELL, 0))
    out.save(os.path.join(heroes_dir, 'martial-hero-1', 'down.png'))
    return len(frames)


if __name__ == '__main__':
    import sys
    print(build(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'public', 'arcade', 'heroes')))
