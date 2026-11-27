"""Tasen Defender／Male Tasen Defender 的動作目錄與圖集打包。

原始素材（OpenGameArt，CC0）是沒有標註的 MUGEN 格子圖（35 欄、每格固定大小，約 1200 格），
這裡把街機用到的動作挑出來重新排成「一列一個動作」的小圖集：
  public/arcade/duel/tasen.png、male-tasen.png，格數與錨點寫進 src/city/arcade/duel/atlas.json。
兩張原圖的動作順序前段相同、後段略有位移，所以男版每個動作各有自己的格號。
"""
import json, os
import numpy as np
from PIL import Image

SHEETS = {
    'tasen': ('tasen/Spritesheet32bits_0.png', 139, 121, 35),
    'male-tasen': ('male/32bits-spritesheet.png', 158, 137, 35),
}

# 動作 → (起, 迄) 格號（含）。tasen 是原圖格號，男版另列。
TASEN = {
    'idle': (42, 57), 'walk': (446, 461), 'crouch': (202, 203), 'jump': (308, 315), 'punch': (61, 69), 'kick': (204, 211),
    'cpunch': (540, 548), 'ckick': (549, 558), 'jpunch': (316, 321), 'jkick': (339, 348), 'rising': (196, 201), 'spin': (222, 230),
    'cast': (137, 148), 'hit': (122, 126), 'block': (130, 132), 'down': (127, 129), 'getup': (264, 266), 'win': (291, 299),
    # 輕／重拳腳：原圖前段（< 190 格）兩位角色格號相同，所以兩份目錄共用同一組範圍
    'jab': (83, 87), 'hpunch': (100, 106), 'lkick': (114, 120), 'hkick': (107, 111),
    # 原圖沒有連拳與投技，分別沿用刺拳與重拳那幾格
    'rush': (83, 87), 'throw': (100, 106),
}
MALE = {
    'idle': (42, 57), 'walk': (394, 409), 'crouch': (198, 199), 'jump': (309, 316), 'punch': (61, 69), 'kick': (200, 207),
    'cpunch': (488, 496), 'ckick': (497, 506), 'jpunch': (313, 318), 'jkick': (302, 311), 'rising': (192, 197), 'spin': (218, 226),
    'cast': (137, 148), 'hit': (122, 126), 'block': (130, 132), 'down': (127, 129), 'getup': (254, 256), 'win': (274, 279),
    'jab': (83, 87), 'hpunch': (100, 106), 'lkick': (114, 120), 'hkick': (107, 111),
    # 原圖沒有連拳與投技，分別沿用刺拳與重拳那幾格
    'rush': (83, 87), 'throw': (100, 106),
}
CATALOG = {'tasen': TASEN, 'male-tasen': MALE}
ANIMS = list(TASEN.keys())


# 攻擊動畫「伸出去打到」的格（從 duel/atlas.json 量出每格最前面的像素得到：
# 拳在第 1~2 格、腳在第 4~6 格，兩位角色相同）。sim 的判定生效期間畫面就停在這幾格。
PEAK = {'punch': [1, 2], 'kick': [4, 6], 'cpunch': [2, 4], 'ckick': [4, 6], 'spin': [3, 5],
        'jab': [1, 3], 'hpunch': [3, 3], 'throw': [3, 3], 'lkick': [5, 6], 'hkick': [2, 3]}


def pack_all(raw, out):
    meta = {}
    for who, (src, cw, ch, cols) in SHEETS.items():
        im = Image.open(os.path.join(raw, src)).convert('RGBA')
        cat = CATALOG[who]
        width = max(b - a + 1 for a, b in cat.values())
        atlas = Image.new('RGBA', (width * cw, len(ANIMS) * ch), (0, 0, 0, 0))
        idle_boxes = []
        for row, anim in enumerate(ANIMS):
            a, b = cat[anim]
            for k, i in enumerate(range(a, b + 1)):
                r, c = divmod(i, cols)
                cell = im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
                atlas.alpha_composite(cell, (k * cw, row * ch))
                if anim == 'idle' and cell.getbbox():
                    idle_boxes.append(cell.getbbox())
        ax = int(round(np.mean([(b[0] + b[2]) / 2 for b in idle_boxes])))
        ay = max(b[3] for b in idle_boxes)
        top = min(b[1] for b in idle_boxes)
        d = os.path.join(out, 'duel')
        os.makedirs(d, exist_ok=True)
        atlas.save(os.path.join(d, f'{who}.png'), optimize=True)
        meta[who] = {'cell': [cw, ch], 'anchor': [ax, ay], 'height': ay - top,
                     'anims': {anim: {'row': row, 'n': cat[anim][1] - cat[anim][0] + 1, **({'peak': PEAK[anim]} if anim in PEAK else {})} for row, anim in enumerate(ANIMS)}}
    here = os.path.dirname(os.path.abspath(__file__))
    json.dump(meta, open(os.path.join(here, '..', 'src', 'city', 'arcade', 'duel', 'atlas.json'), 'w'), indent=1)
