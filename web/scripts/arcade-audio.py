#!/usr/bin/env python3
"""把街機用到的音效、語音與音樂轉成小的 ogg，放進 public/arcade/audio/。

用法：~/.cache/iini-arcade-assets/venv/bin/python web/scripts/arcade-audio.py
需要 imageio-ffmpeg（內含 ffmpeg）。素材都是 CC0，來源與下載頁見 src/city/arcade/OFFICIAL_ASSETS.md：
  ninja/        Ninja Adventure Asset Pack（揮空、元素、選單、音樂）
  kenney-audio/ Kenney Impact Sounds（拳腳打擊）、Kenney Voiceover Pack: Fighter（報幕）、
                cicifyre Female RPG Voice Starter Pack（女聲）、qubodup slightscreams（男聲）、Freesound grizzlymittz〈KO〉（報幕 K.O.）
同一個音效可以有好幾個版本（播的時候隨機挑一個），檔名是 名稱-0.ogg、名稱-1.ogg…；
版本數寫進 src/city/arcade/sfx.json，`audio.ts` 的 `SfxName` 直接由它推出來，不用手動同步。
"""
import json, shutil, subprocess
from pathlib import Path
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1]
RAW = Path.home() / '.cache/iini-arcade-assets'
PACK = RAW / 'ninja/x/Ninja Adventure - Asset Pack'
KA = RAW / 'kenney-audio'
OUT = ROOT / 'public/arcade/audio'
MANIFEST = ROOT / 'src/city/arcade/sfx.json'
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def N(rel):  # Ninja Adventure
    return PACK / 'Audio' / rel


def K(name):  # Kenney Impact Sounds
    return KA / 'impact/Audio' / f'{name}.ogg'


def A(name):  # Kenney 報幕
    return KA / 'voice/Audio' / f'{name}.ogg'


def F(kind, line):  # cicifyre 女聲：Type 1 可愛、Type 2 中音、Type 3 成熟
    return KA / 'fvoice/RPG Voice Starter Pack' / f'Type {kind}' / f'{line}.wav'


def M(n):  # qubodup 男聲
    return KA / 'screams' / f'slightscream-{n:02d}.flac'


# 一個來源，或 (來源們, 濾鏡)：多個來源會疊在一起（重擊＝拳聲＋低頻撞擊）。
def mix(*srcs, rate=1.0, gain=0.0):
    return (list(srcs), rate, gain)


S = 'Sounds/'
SFX = {
    # 揮空、出招
    'swing': N(S + 'Whoosh & Slash/Whoosh.wav'),
    'swing-heavy': N(S + 'Whoosh & Slash/Whoosh2.wav'),
    'slash': N(S + 'Whoosh & Slash/Slash3.wav'),
    'launch': N(S + 'Whoosh & Slash/Launch.wav'),
    'jump': N(S + 'Jump & Bounce/Jump.wav'),
    'land': [K(f'footstep_concrete_{i:03d}') for i in range(3)],
    # 命中：輕擊、中擊、重擊各 5 個版本，連段時不會一直是同一聲
    'hit': [K(f'impactPunch_medium_{i:03d}') for i in range(5)],
    'hit-kick': [K(f'impactPunch_heavy_{i:03d}') for i in range(5)],
    'hit-heavy': [mix(K(f'impactPunch_heavy_{i:03d}'), N(S + 'Hit & Impact/Impact2.wav'), rate=0.92) for i in range(3)],
    'guard': [K(f'impactGeneric_light_{i:03d}') for i in range(5)],
    'ko': mix(K('impactPunch_heavy_004'), N(S + 'Hit & Impact/Impact5.wav'), rate=0.85),
    'fall': [K(f'impactSoft_heavy_{i:03d}') for i in range(3)],
    # 元素與技能
    'fireball': N(S + 'Elemental/Fireball.wav'),
    'fire-hit': N(S + 'Elemental/Explosion2.wav'),
    'ice-hit': N(S + 'Magic & Skill/Magic3.wav'),
    'fusion': N(S + 'Elemental/Explosion4.wav'),
    'awaken': N(S + 'Bonus/PowerUp2.wav'),
    # 選單與結算
    'menu-move': N(S + 'Menu/Move2.wav'),
    'menu-accept': N(S + 'Menu/Accept2.wav'),
    'menu-cancel': N(S + 'Menu/Cancel.wav'),
    'round-start': N('Jingles/LevelUp1.wav'),
    'win': N('Jingles/Success2.wav'),
    'lose': N('Jingles/GameOver2.wav'),
    'secret': N('Jingles/Secret1.wav'),
}

# 報幕（真人配音）：播放時排隊，一句講完才講下一句。
ANNOUNCER = {
    'an-choose': 'choose_your_character', 'an-ready': 'ready', 'an-fight': 'fight', 'an-final': 'final_round',
    'an-round-1': 'round_1', 'an-round-2': 'round_2', 'an-round-3': 'round_3', 'an-round-4': 'round_4', 'an-round-5': 'round_5',
    'an-you-win': 'you_win', 'an-you-lose': 'you_lose', 'an-winner': 'winner', 'an-perfect': 'flawless_victory',
    'an-time': 'time', 'an-game-over': 'game_over', 'an-p1': 'player_1', 'an-p2': 'player_2', 'an-tie': "it's_a_tie",
}

# 角色聲線 → 出招、受擊、倒地、三種喊招。男聲素材沒有標註也沒有台詞，依長短分：
# 短而響的當出招、較長的當受擊、最長的當倒地；沒有喊招（播放時改用出招聲）。不同體型用變調區分。
FEMALE = {'attack': ['attack1', 'attack2', 'attack3'], 'hurt': ['damaged1', 'damaged2', 'damaged3'], 'ko': ['damaged2'],
          'fire': ['fire', 'burn'], 'ice': ['ice', 'freeze'], 'wind': ['cyclone', 'tornado']}
MALE = {'attack': [8, 11, 2, 12], 'hurt': [5, 10, 14, 4], 'ko': [15]}
VOICES = {
    'f1': ('f', 1, 1.0), 'f2': ('f', 2, 1.0), 'f3': ('f', 3, 1.0),
    'm': ('m', 0, 1.0), 'mlo': ('m', 0, 0.8), 'mhi': ('m', 0, 1.12),
}
for vid, (kind, t, rate) in VOICES.items():
    for line in (FEMALE if kind == 'f' else MALE):
        if kind == 'f':
            srcs = [F(t, x) for x in FEMALE[line]]
            pitch = 0.88 if line == 'ko' else rate
        else:
            srcs = [M(n) for n in MALE[line]]
            pitch = rate * (0.9 if line == 'ko' else 1)
        SFX[f'vo-{vid}-{line}'] = [mix(s, rate=pitch) for s in srcs]

MUSIC = {
    'duel': 'Musics/17 - Fight.ogg',
    'brawl': 'Musics/34  - Fight.ogg',
}

# 人聲剪掉開頭的靜音（喊聲才會跟動作對上）並統一音量；打擊聲不壓，保留原本的力道差。
VOICE_NORM = 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100'


def encode(src, dst: Path, voice=False):
    srcs, rate, gain = src if isinstance(src, tuple) else ([src], 1.0, 0.0)
    for s in srcs:
        if not Path(s).exists():
            raise SystemExit(f'找不到素材：{s}\n請先依 OFFICIAL_ASSETS.md 下載並解壓到 {RAW}')
    dst.parent.mkdir(parents=True, exist_ok=True)
    args = [FFMPEG, '-y', '-v', 'error']
    for s in srcs:
        args += ['-i', str(s)]
    chain = []
    if len(srcs) > 1:
        chain.append(''.join(f'[{i}:a]' for i in range(len(srcs))) + f'amix=inputs={len(srcs)}:normalize=0')
    post = ['aresample=44100']
    if rate != 1.0:
        post.append(f'asetrate={int(44100 * rate)},aresample=44100')
    if voice:
        post.append(VOICE_NORM)
    if gain:
        post.append(f'volume={gain}dB')
    head = (chain[0] + ',') if chain else '[0:a]'
    args += ['-filter_complex', head + ','.join(post), '-ac', '1', '-c:a', 'libvorbis', '-q:a', '3', str(dst)]
    subprocess.run(args, check=True)


sfx_dir = OUT / 'sfx'
counts = {}
for name, src in SFX.items():
    voice = name.startswith('vo-')
    if isinstance(src, list) and len(src) == 1:
        src = src[0]
    if isinstance(src, list):
        for i, s in enumerate(src):
            encode(s, sfx_dir / f'{name}-{i}.ogg', voice)
        counts[name] = len(src)
    else:
        encode(src, sfx_dir / f'{name}.ogg', voice)
        counts[name] = 1
for name, file in ANNOUNCER.items():
    encode(A(file), sfx_dir / f'{name}.ogg', True)
    counts[name] = 1
# Kenney 報幕包沒有「K.O.」：用 Freesound grizzlymittz〈KO〉（CC0，官方 HQ 預覽檔）
encode(KA.parent / 'freesound/535238-ko-hq.ogg', sfx_dir / 'an-ko.ogg', True)
counts['an-ko'] = 1
for name, rel in MUSIC.items():
    src = PACK / 'Audio' / rel
    (OUT / 'music').mkdir(parents=True, exist_ok=True)
    subprocess.run([FFMPEG, '-y', '-v', 'error', '-i', str(src), '-ac', '2', '-c:a', 'libvorbis', '-b:a', '72k', str(OUT / 'music' / f'{name}.ogg')], check=True)

# 只刪已經不用的舊檔，不整個資料夾重建：開發伺服器監看中的資料夾被刪掉會抓不到新檔
keep = {f'{n}-{i}.ogg' if k > 1 else f'{n}.ogg' for n, k in counts.items() for i in range(k)}
for old in sfx_dir.glob('*.ogg'):
    if old.name not in keep:
        old.unlink()
shutil.copy(PACK / 'LICENSE.txt', OUT / 'LICENSE-ninja-adventure.txt')
shutil.copy(KA / 'impact/License.txt', OUT / 'LICENSE-kenney-impact.txt')
shutil.copy(KA / 'voice/License.txt', OUT / 'LICENSE-kenney-voiceover.txt')
# 這兩包沒有附授權檔，授權寫在下載頁上，照抄一份
(OUT / 'LICENSE-voices.txt').write_text(
    'Female RPG Voice Starter Pack — cicifyre (Cici Fyre)\n'
    'https://opengameart.org/content/female-rpg-voice-starter-pack\n'
    'License: CC0 1.0 ("Credit appreciated, but not required.")\n\n'
    '15 vocal male strain/hurt/pain/jump sounds — qubodup (Iwan Gabovitch)\n'
    'https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds\n'
    'License: CC0 1.0 ("Available under CC0 starting 2024-08-30.")\n\n'
    'KO — grizzlymittz（Freesound #535238）\n'
    'https://freesound.org/people/grizzlymittz/sounds/535238/\n'
    'License: CC0 1.0\n\n'
    'https://creativecommons.org/publicdomain/zero/1.0/\n')
json.dump(counts, open(MANIFEST, 'w'), indent=1)
total = sum(p.stat().st_size for p in OUT.rglob('*.ogg'))
files = sum(1 for _ in sfx_dir.glob('*.ogg'))
print(f'{len(counts)} 種音效（{files} 個檔）、{len(MUSIC)} 首音樂 → {total // 1024} KB')
