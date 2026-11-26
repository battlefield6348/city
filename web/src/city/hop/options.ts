import type {Route} from './roads';
import {shortcut,type Offroad} from './shortcut';
export type HopTier='standard'|'premium'|'uncle';
export type HopWeather='clear'|'rain'|'snow';
export const hopOptions={
 standard:{name:'普通',model:'taxi',description:'一般計程車',speed:1,corner:1,acceleration:2.2,braking:3.2},
 premium:{name:'尊爵',model:'supercar',description:'跑車・約 3 秒破百',speed:1.7,corner:1.3,acceleration:2.5,braking:4.5},
 uncle:{name:'阿伯出事了',model:'ae86',description:'AE86・急加速、激烈過彎',speed:1.8,corner:1.7,acceleration:4.8,braking:5.5}
} as const;
export const crashChance=(weather:HopWeather)=>weather==='snow'?.5:weather==='rain'?.35:.2;
export function optionRoute(route:Route,tier:HopTier,offroad?:Offroad):Route {
 const option=hopOptions[tier];if(tier==='uncle'&&offroad)route=shortcut(route,offroad);if(option.speed===1&&option.corner===1)return route;
 const points=route.points.map(p=>({...p,speed:p.speed>2?p.speed*option.speed:p.speed>1?p.speed*option.corner:p.speed}));
 let seconds=0;for(let i=1;i<points.length;i++)seconds+=Math.hypot(points[i]!.x-points[i-1]!.x,points[i]!.z-points[i-1]!.z)/points[i-1]!.speed;
 return {points,length:route.length,seconds};
}

export const isHopTier=(value:unknown):value is HopTier=>typeof value==='string'&&Object.prototype.hasOwnProperty.call(hopOptions,value);
