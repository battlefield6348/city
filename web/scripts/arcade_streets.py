"""格鬥機的三個街景：用 Streets of Fight 的 Stage Layers（tileset、back、fore、props）重新拼。

原包只有一張官方預覽圖是拼好的；以前三個場地都裁那一張，看起來一樣。這裡照原圖的分層方式
（上 96 高建築立面、下 144 高人行道與馬路，合計 240 高，與預覽圖同尺寸、地面位置不變）
排出三條不同的街，各 640 寬。輸出 stages/streets/<id>.png。
"""
import os
from PIL import Image

W, H, FACADE = 640, 240, 96

# tileset.png 裡的建築立面與地面（x0, y0, x1, y1）
T = {
    'pizza': (0, 0, 224, 96), 'pillar': (240, 0, 272, 96), 'shop': (288, 0, 512, 96),
    'brick': (0, 112, 48, 208), 'pipe': (64, 112, 112, 208), 'window': (128, 112, 176, 208), 'door': (192, 112, 240, 208),
    'wall': (256, 112, 304, 208), 'wall-a': (320, 112, 352, 208), 'wall-b': (368, 112, 400, 208), 'wall-c': (464, 112, 496, 208),
    'bars': (416, 128, 448, 208),
    'ground': (48, 224, 160, 368),
    'garage': (176, 224, 288, 320), 'shutter': (304, 224, 416, 320), 'graffiti': (432, 224, 528, 320),
}
# fore.png：左邊路燈、右邊樹叢
FORE = {'lamp': (16, 0, 56, 144), 'bush': (72, 0, 160, 144)}

STAGES = {
    'garage': {
        'facade': ['brick', 'garage', 'pipe', 'door', 'shutter', 'window', 'graffiti', 'brick', 'garage'],
        'props': [('hydrant', 120, 140), ('barrel', 468, 146), ('car', 196, 240)],
        'fore': [('lamp', 20), ('lamp', 340), ('bush', 560)],
    },
    'market': {
        'facade': ['pizza', 'pillar', 'shop', 'pillar', 'wall', 'door', 'window'],
        'props': [('sushi-1', 231, 78), ('sushi-2', 487, 78), ('banner-hor1', 74, 30), ('banner-hor2', 520, 30)],
        'fore': [('lamp', 160), ('bush', 0), ('lamp', 470)],
    },
    'alley': {
        'facade': ['shutter', 'wall-a', 'bars', 'pipe', 'graffiti', 'wall-b', 'shutter', 'wall-c', 'garage', 'brick'],
        'props': [('barrel', 40, 146), ('barrel', 540, 146), ('hydrant', 262, 140), ('car', 400, 240), ('ethereum-1', 250, 24)],
        'fore': [('bush', 120), ('lamp', 600)],
    },
}
PROPS = {
    'hydrant': 'props/hydrant.png', 'barrel': 'props/barrel.png', 'car': 'props/car.png',
    'sushi-1': 'props/Sushi/sushi-1.png', 'sushi-2': 'props/Sushi/sushi-2.png',
    'banner-hor1': 'props/banner-hor/banner-hor1.png', 'banner-hor2': 'props/banner-hor/banner-hor2.png',
    'ethereum-1': 'props/Ethereum/ethereum-1.png',
}


def build(layers_dir, out_dir):
    tiles = Image.open(os.path.join(layers_dir, 'tileset.png')).convert('RGBA')
    back = Image.open(os.path.join(layers_dir, 'back.png')).convert('RGBA')
    fore = Image.open(os.path.join(layers_dir, 'fore.png')).convert('RGBA')
    os.makedirs(out_dir, exist_ok=True)
    for sid, st in STAGES.items():
        img = Image.new('RGBA', (W, H), (0, 0, 0, 255))
        for x in range(0, W, back.width):
            img.alpha_composite(back, (x, 0))
        x = 0
        for name in st['facade']:
            box = T[name]
            piece = tiles.crop(box)
            img.alpha_composite(piece, (x, FACADE - piece.height))
            x += piece.width
        g = tiles.crop(T['ground'])
        for x in range(0, W, g.width):
            img.alpha_composite(g, (x, FACADE))
        for name, x in st['fore']:
            piece = fore.crop(FORE[name])
            img.alpha_composite(piece, (x, H - piece.height))
        for name, x, bottom in st['props']:
            p = Image.open(os.path.join(layers_dir, PROPS[name])).convert('RGBA')
            img.alpha_composite(p, (x, bottom - p.height))
        img.convert('RGB').save(os.path.join(out_dir, f'{sid}.png'))
    return list(STAGES)


if __name__ == '__main__':
    raw = os.path.expanduser('~/.cache/iini-arcade-assets/streets/Streets of Fight files/Stage Layers')
    print(build(raw, os.path.join(os.path.dirname(__file__), '..', 'public', 'arcade', 'stages', 'streets')))
