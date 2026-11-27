#!/usr/bin/env python3
"""把 S204 街機實際用到的素材從原始下載資料夾匯入 web/public/arcade/。

用法：python3 web/scripts/arcade-assets.py [原始素材資料夾]
預設資料夾 ~/.cache/iini-arcade-assets，內含各素材包解壓後的內容：
  tasen/ male/ streets/ forest/ mountain/ fort/ mh1/ mh2/ mh3/ ninja/ pvfx/（pvfx/x、mh1/x … 為解壓目錄）
素材名稱、作者、下載頁面與授權見 web/src/city/arcade/OFFICIAL_ASSETS.md。
只匯入使用到的檔案；沒用到的素材包不會被複製進 repo。
"""
import json, os, shutil, sys
from PIL import Image

RAW = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/.cache/iini-arcade-assets')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'arcade')


def put(src, dst):
    src = os.path.join(RAW, src)
    if not os.path.exists(src):
        sys.exit(f'找不到素材：{src}\n請先依 OFFICIAL_ASSETS.md 下載並解壓到 {RAW}')
    dst = os.path.join(OUT, dst)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)


# 授權檔原文
put('mh1/x/Martial Hero/License.txt', 'licenses/martial-hero-1.txt')
put('mh2/x/Martial Hero 2/License.txt', 'licenses/martial-hero-2.txt')
put('mh3/x/Martial Hero 3/License.txt', 'licenses/martial-hero-3.txt')
put('streets/Streets of Fight files/public-license.txt', 'licenses/streets-of-fight.txt')
put('forest/parallax_forest_pack/license.txt', 'licenses/forest-background.txt')
put('mountain/parallax_mountain_pack/license.txt', 'licenses/mountain-at-dusk.txt')
put('fort/Fort of Illusion Files/public-license.txt', 'licenses/fort-of-illusion.txt')
put('pvfx/x/LICENSE.txt', 'licenses/pvfx-foundry.txt')
put('pvfx/x/THIRD_PARTY_NOTICES.txt', 'licenses/pvfx-foundry-third-party.txt')

# LuizMelo Martial Hero 1～3：每個動作一條橫向精靈條
MH = {
    'martial-hero-1': ('mh1/x/Martial Hero/Sprites', {
        'idle': 'Idle', 'run': 'Run', 'attack1': 'Attack1', 'attack2': 'Attack2', 'hit': 'Take Hit',
        'death': 'Death', 'jump': 'Jump', 'fall': 'Fall'}),
    'martial-hero-2': ('mh2/x/Martial Hero 2/Sprites', {
        'idle': 'Idle', 'run': 'Run', 'attack1': 'Attack1', 'attack2': 'Attack2', 'hit': 'Take hit',
        'death': 'Death', 'jump': 'Jump', 'fall': 'Fall'}),
    'martial-hero-3': ('mh3/x/Martial Hero 3/Sprite', {
        'idle': 'Idle', 'run': 'Run', 'attack1': 'Attack1', 'attack2': 'Attack2', 'attack3': 'Attack3',
        'hit': 'Take Hit', 'death': 'Death', 'up': 'Going Up', 'down': 'Going Down'}),
}
for hero, (base, files) in MH.items():
    for name, src in files.items():
        put(f'{base}/{src}.png', f'heroes/{hero}/{name}.png')

# ansimuz Streets of Fight：Brawler Girl、Enemy Punk 精靈條，以及官方預覽的街景
SOF = 'streets/Streets of Fight files'
for who, folder, files in [
    ('brawler-girl', 'Brawler Girl', ['idle', 'walk', 'jab', 'punch', 'kick', 'jump', 'jump_kick', 'dive_kick', 'hurt']),
    ('enemy-punk', 'Enemy Punk', ['idle', 'walk', 'punch', 'hurt']),
]:
    for f in files:
        put(f'{SOF}/Spritesheets/{folder}/{f}.png', f'streets/{who}/{f}.png')
put(f'{SOF}/Previews/Stage/preview_stage.png', 'stages/streets-of-fight.png')

# 背景視差層
F = 'forest/parallax_forest_pack/layers/parallax-forest-'
for n in ['back-trees', 'middle-trees', 'front-trees', 'lights']:
    put(f'{F}{n}.png', f'stages/forest/{n}.png')
M = 'mountain/parallax_mountain_pack/layers/parallax-mountain-'
for n in ['bg', 'montain-far', 'mountains', 'trees', 'foreground-trees']:
    put(f'{M}{n}.png', f'stages/mountain/{n}.png')
L = 'fort/Fort of Illusion Files/Layers/'
for n in ['back', 'mountains', 'front']:
    put(f'{L}{n}.png', f'stages/fort/{n}.png')

# PVFX Foundry 特效（lit／grid）
FX = [
    'impacts/punch-hit', 'impacts/block-guard', 'impacts/hit-spark',
    'projectiles/fireball-flight', 'projectiles/fireball-impact',
    'fire/phoenix-burst', 'ice/ice-cast', 'ice/frost-nova', 'ice/frost-armor',
    'status/power-up-aura', 'status/frozen-chill', 'melee/uppercut', 'melee/spin-slash',
]
for e in FX:
    fam, name = e.split('/')
    put(f'pvfx/x/effects/{e}/lit/grid/sprite-sheet.png', f'fx/{fam}-{name}.png')
    m = json.load(open(os.path.join(RAW, f'pvfx/x/effects/{e}/lit/grid/manifest.json')))
    slim = {'size': m['source_size'], 'pivot': m['pivot'], 'frames': [
        {'x': f['sheet']['x'], 'y': f['sheet']['y'], 'w': f['sheet']['width'], 'h': f['sheet']['height'],
         'ms': f['duration']['numerator_ms'] / f['duration']['denominator']} for f in m['frames']]}
    json.dump(slim, open(os.path.join(OUT, f'fx/{fam}-{name}.json'), 'w'), separators=(',', ':'))

# Tasen Defender／Male Tasen Defender：只把用到的格子重新打包成小圖集
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from arcade_tasen import pack_all
    pack_all(RAW, OUT)
except ImportError:
    pass
print('arcade assets imported to', os.path.normpath(OUT))
