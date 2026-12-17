import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { CityScene } from '../CityScene';
import { cityRuntime, setCityTheme } from '../cityRuntime';
import { CITY_THEMES } from '../cityThemes';
import { SpellFx } from '../spellView';
import { pressure, type Clash, type ElementShot } from './elements';
import { castOf, snakeStroke, SPELLS, waveStroke } from './wandSpell';
import { nextRuin } from './ruin';
import { spellBook } from './spellBook';

const from = {x:-3,y:1,z:0}, to = {x:3,y:1,z:0};
const a: ElementShot = { kind:'triangle', id:41, owner:1, from, to, power:0.5 };
const b: ElementShot = { kind:'water', id:42, owner:2, from:to, to:from, power:1 };
const duel: Clash = { phase:'start', a, b, clicks:[0,0], ms:3000 };

it('橫向波浪左右皆可畫，直向 S 和三角形保留原招式', () => {
  expect(castOf(waveStroke).kind).toBe('water');
  expect(castOf([...waveStroke].reverse()).kind).toBe('water');
  expect(castOf(snakeStroke).kind).toBe('spiral');
  expect(castOf(spellBook.find(p => p.kind === 'triangle')!.points).kind).toBe('triangle');
  expect(SPELLS.triangle.label).toBe('火球');
  expect(nextRuin('water',null)).toBe('topple');
  expect(pressure(4,4)).toBe(0.5);
  expect(pressure(6,4)).toBeGreaterThan(0.5);
});

it('球相撞後改畫兩束光，結束時釋放場景物件', () => {
  const load = vi.spyOn(THREE.TextureLoader.prototype,'load').mockReturnValue(new THREE.Texture());
  try {
    const scene = new THREE.Scene(), fx = new SpellFx(scene,new THREE.Texture());
    for (const s of [a,b]) fx.cast(s.kind,[],s.from,s.to,null,SPELLS[s.kind].color,0.3,1,s.id);
    const balls: THREE.Mesh[] = [];
    scene.traverse(o=>{ if (o instanceof THREE.Mesh && o.geometry instanceof THREE.SphereGeometry) balls.push(o); });
    expect(balls).toHaveLength(2);
    fx.clash(duel);
    fx.update(0);
    expect(scene.children).toHaveLength(1);
    fx.clash({...duel,phase:'end'});
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  } finally { load.mockRestore(); }
});

it('對波期間左鍵按住只算一次，平手抵消，勝方單獨結算，旁觀者不送傷害', () => {
  const prev = cityRuntime.theme;
  setCityTheme(CITY_THEMES.magic);
  try {
    const scene = Object.assign(Object.create(CityScene.prototype), {
      spellFx:{clash:vi.fn()}, events:{element:vi.fn(),clash:vi.fn()}, dead:null, peers:new Map(), magicFeet:()=>new THREE.Vector3(),
      spellEffect:vi.fn(),spellVisual:vi.fn(),endInk:vi.fn()
    });
    scene.elementEvent(duel,2);
    scene.aimButton(0,true);
    scene.aimButton(0,true);
    scene.aimButton(0,false);
    scene.aimButton(0,true);
    expect(scene.events.element).toHaveBeenCalledTimes(2);
    expect(scene.events.element).toHaveBeenCalledWith({click:a.id});
    scene.elementEvent({...duel,phase:'end'},2);
    expect(scene.spellEffect).not.toHaveBeenCalled();
    expect(scene.clash).toBeNull();
    const won = {...duel,phase:'end',clicks:[2,5]};
    scene.elementEvent(won,3);
    scene.elementEvent(won,1);
    expect(scene.spellEffect).not.toHaveBeenCalled();
    scene.elementEvent(won,2);
    expect(scene.spellEffect).toHaveBeenCalledTimes(1);
    expect(scene.spellEffect).toHaveBeenCalledWith('water',expect.objectContaining(from),expect.anything(),1,100);
  } finally { setCityTheme(prev); }
});
