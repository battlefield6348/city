"""Puffolotti 的 MUGEN 格鬥角色（OpenGameArt，CC0）挑格與圖集打包。

原始素材是一個角色一個 GIF（幾百到幾千格、沒有標註），每格畫布固定、人物腳底位置一致。
這裡把對打機用到的動作挑出來，依角色體型縮到目標高度後排成「一列一個動作」的小圖集：
  public/arcade/duel/<角色>.png，格數、錨點與攻擊伸出去的格（peak）併進 src/city/arcade/duel/atlas.json。
格號（GIF 的第幾格，0 起算）是逐格排成對照圖人工核對過的。
"""
import json, os
import numpy as np
from PIL import Image

# 角色 → (GIF, 待機身高縮到幾像素)。Tasen 的待機身高是 78，體型差異照原作比例保留。
SOURCES = {
    'woman': ('puff/woman.gif', 80),
    'ninja': ('puff/ninja.gif', 84),
    'meany': ('puff/meany.gif', 96),
    'proto': ('puff/proto.gif', 84),
}

# 同一列最多幾格；更長的動作平均抽格，圖集才不會太寬。
MAX_FRAMES = 14

# 動作 → (起, 迄) 含兩端，或 {'frames': [...]} 指定格號。
CATALOG = {
    'woman': {
        'idle': (0, 7), 'walk': (66, 77), 'crouch': (90, 92), 'jump': {'frames': [269, 271, 274, 278, 282, 286, 290, 294]},
        'jab': (8, 11), 'punch': (12, 16), 'hpunch': (120, 126), 'lkick': (48, 53), 'kick': (26, 33), 'hkick': (54, 59),
        'cpunch': (539, 544), 'ckick': (36, 41), 'jpunch': (319, 323), 'jkick': (300, 307), 'rising': (42, 47), 'spin': (127, 139),
        'cast': (120, 126), 'hit': (183, 187), 'block': (165, 169), 'down': {'frames': [352, 353, 355]}, 'getup': (358, 364),
        'win': (327, 335), 'rush': (485, 512), 'throw': (249, 256),
    },
    # 原圖沒有投技，借張臂發勁那幾格；重拳是駝背姿勢的前衝拳；連打是紅色長矛連刺。
    'ninja': {
        'idle': (0, 11), 'walk': (29, 40), 'crouch': (15, 17), 'jump': (65, 74), 'jab': (120, 125), 'punch': (112, 119),
        'hpunch': (584, 597), 'lkick': (126, 131), 'kick': (132, 140), 'hkick': (141, 149), 'cpunch': (235, 242),
        'ckick': (255, 263), 'jpunch': (213, 216), 'jkick': (316, 323), 'rising': (506, 513), 'spin': (150, 159),
        'cast': (338, 348), 'hit': (396, 401), 'block': (102, 105), 'down': {'frames': [422, 423, 431]}, 'getup': (186, 191),
        'win': (568, 575), 'rush': (486, 503), 'throw': (102, 111),
    },
    # 原圖沒有連打，連打是刺拳、拳、衝拳接在一起；旋風是縮成球滾過去。
    'meany': {
        'idle': (0, 7), 'walk': (85, 96), 'crouch': (166, 168), 'jump': (253, 262), 'jab': (7, 10), 'punch': (11, 18),
        'hpunch': (46, 54), 'lkick': (428, 435), 'kick': (406, 414), 'hkick': (394, 402), 'cpunch': (171, 177),
        'ckick': (442, 451), 'jpunch': (505, 511), 'jkick': (459, 466), 'rising': (195, 202), 'spin': (376, 384),
        'cast': (241, 249), 'hit': (70, 76), 'block': (562, 565), 'down': {'frames': [355, 356, 358]}, 'getup': (373, 376),
        'win': (640, 648), 'throw': (133, 144), 'rush': (8, 25),
    },
    # 連打是約六下左右交替的拳；投技是抓住往後摔。
    'proto': {
        'idle': (240, 251), 'walk': (166, 177), 'crouch': (2271, 2273),
        'jump': {'frames': [558, 559, 560, 562, 564, 566, 568, 558]}, 'jab': (250, 256), 'punch': (279, 287),
        'hpunch': (1872, 1882), 'lkick': (389, 397), 'kick': (412, 421), 'hkick': (423, 432),
        'cpunch': {'frames': [2273, 2274, 2275, 2276, 2277, 2278, 2289, 2290, 2291]}, 'ckick': (713, 723), 'jpunch': (599, 606),
        'jkick': (665, 672), 'rising': (2185, 2194), 'spin': (2130, 2139), 'cast': (2530, 2540), 'hit': (62, 67),
        'block': (54, 57), 'down': {'frames': [77, 93, 95]}, 'getup': (527, 534), 'win': (201, 209), 'throw': (1126, 1139),
        'rush': (778, 797),
    },
}

# 自動找 peak 的攻擊動作：取人物最往前伸的那幾格。
ATTACKS = ['jab', 'punch', 'hpunch', 'lkick', 'kick', 'hkick', 'cpunch', 'ckick', 'jpunch', 'jkick']


def frames_of(v):
    if isinstance(v, dict):
        return list(v['frames'])
    a, b = v
    return list(range(a, b + 1))


def sample(fl, n):
    if len(fl) <= n:
        return fl
    return [fl[round(k * (len(fl) - 1) / (n - 1))] for k in range(n)]


def read_frames(path, wanted):
    im, out = Image.open(path), {}
    for i in sorted(wanted):
        im.seek(i)
        out[i] = im.convert('RGBA')
    return out


def pack_one(raw, out, who, cat):
    src, target = SOURCES[who]
    plan = {anim: sample(frames_of(v), MAX_FRAMES) for anim, v in cat.items()}
    frames = read_frames(os.path.join(raw, src), {i for fl in plan.values() for i in fl})
    idle = [frames[i].getbbox() for i in plan['idle']]
    foot_x = np.mean([(b[0] + b[2]) / 2 for b in idle])
    foot_y = max(b[3] for b in idle)
    s = target / (foot_y - min(b[1] for b in idle))
    box = None
    for f in frames.values():
        b = f.getbbox()
        if b:
            box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    cw, ch = int(np.ceil((box[2] - box[0]) * s)) + 2, int(np.ceil((box[3] - box[1]) * s)) + 2
    width = max(len(fl) for fl in plan.values())
    atlas = Image.new('RGBA', (width * cw, len(plan) * ch), (0, 0, 0, 0))
    anims = {}
    for row, (anim, fl) in enumerate(plan.items()):
        reach = []
        for k, i in enumerate(fl):
            f = frames[i].crop(box)
            f = f.resize((max(1, round(f.width * s)), max(1, round(f.height * s))), Image.LANCZOS)
            a = np.array(f)
            a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
            f = Image.fromarray(a)
            atlas.alpha_composite(f, (k * cw + 1, row * ch + 1))
            b = f.getbbox()
            reach.append(b[2] if b else 0)
        meta = {'row': row, 'n': len(fl)}
        if anim in ATTACKS:
            top = max(reach)
            hits = [k for k, r in enumerate(reach) if r >= top - 2]
            meta['peak'] = [hits[0], hits[-1]]
        anims[anim] = meta
    d = os.path.join(out, 'duel')
    os.makedirs(d, exist_ok=True)
    atlas.save(os.path.join(d, f'{who}.png'), optimize=True)
    ax = round((foot_x - box[0]) * s) + 1
    ay = round((foot_y - box[1]) * s) + 1
    return {'cell': [cw, ch], 'anchor': [ax, ay], 'height': target, 'anims': anims}


def pack_all(raw, out):
    here = os.path.dirname(os.path.abspath(__file__))
    path = os.path.join(here, '..', 'src', 'city', 'arcade', 'duel', 'atlas.json')
    meta = json.load(open(path))
    for who, cat in CATALOG.items():
        meta[who] = pack_one(raw, out, who, cat)
        print(who, meta[who]['cell'], meta[who]['anchor'])
    json.dump(meta, open(path, 'w'), indent=1)
