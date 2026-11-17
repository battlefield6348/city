import { SEA_DROP, SHALLOW_W, SHORE_WIGGLE, shoreAt, type Beach } from './beach';
import type { Point } from './walk';
export const WAVE_PERIOD = 7;
export const WAVE_REACH = 2.5;
export const SEA_SURFACE_Y = 0.06 - SEA_DROP;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); };

/** CPU counterpart of beachModel WAVE_GLSL, using the same clock and shore curve. */
export function seaSurfaceAt(b: Pick<Beach, 'out' | 'shore'>, p: Point, seconds: number) {
  const time = seconds % 10000;
  const u = p.x * -b.out.z + p.z * b.out.x;
  const a = p.x * b.out.x + p.z * b.out.z;
  const d = a - shoreAt(b, u);
  const phase = time / WAVE_PERIOD + Math.sin(u * 0.05) * 0.04;
  const ph = phase - Math.floor(phase);
  const run = smooth(0.5, 0.72, ph) * (1-smooth(0.72, 1, ph));
  const edge = -WAVE_REACH * run + Math.sin(u*0.31+time*0.4)*0.15;
  const front = 14 + (edge-14)*smooth(0, 0.72, ph);
  const k = (d-front)/1.3;
  const rise = smooth(0,0.12,ph)*(1-smooth(0.5,0.7,ph));
  const crest = 0.3*Math.exp(-k*k)*(k<0?1.4:1)*rise*smooth(0,4,d);
  const swell = 0.1*Math.sin(0.42*a+1.5*time+0.12*u)+0.05*Math.sin(0.85*a-0.33*u+2.4*time)+0.022*Math.sin(1.9*(p.x*0.7+p.z*0.3)+3.1*time);
  const open = smooth(SHALLOW_W+2*SHORE_WIGGLE+1,SHALLOW_W+2*SHORE_WIGGLE+13,d)*(1-smooth(60,90,d));
  return SEA_SURFACE_Y + swell*open + crest;
}

/** Furthest inland edge of the current wash, measured along beach.out. */
export function shorelineEdgeAt(b: Pick<Beach, 'out' | 'shore'>, p: Point, seconds: number) {
  const time=seconds%10000, u=p.x*-b.out.z+p.z*b.out.x;
  const cycle=time/WAVE_PERIOD+Math.sin(u*0.05)*0.04, ph=cycle-Math.floor(cycle);
  const run=smooth(0.5,0.72,ph)*(1-smooth(0.72,1,ph));
  return shoreAt(b,u)-WAVE_REACH*run+Math.sin(u*0.31+time*0.4)*0.15;
}
export function shoreIsWet(b: Pick<Beach, 'out' | 'shore'>, p: Point, ground: number, seconds: number) {
  return p.x*b.out.x+p.z*b.out.z >= shorelineEdgeAt(b,p,seconds) && ground <= seaSurfaceAt(b,p,seconds)+0.03;
}
