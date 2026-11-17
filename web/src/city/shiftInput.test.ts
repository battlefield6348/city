import { expect, it } from 'vitest';
import { updateShiftKeys } from './shiftInput';
it('treats left and right Shift equally, including generic remote-keyboard events', () => {
 for(const location of [1,2]) {
  const keys=new Set<string>(); const code=location===2?'ShiftRight':'ShiftLeft';
  updateShiftKeys(keys,{key:'Shift',code,location,shiftKey:true},true);
  expect(keys.has(code)).toBe(true);
  updateShiftKeys(keys,{key:'Shift',code,location,shiftKey:false},false);
  expect(keys.size).toBe(0);
  updateShiftKeys(keys,{key:'Shift',code:'Shift',location,shiftKey:true},true);
  expect(keys.has(code)).toBe(true);
 }
});
it('recovers missing modifier events and clears a released Shift when focus returns', () => {
 const keys=new Set<string>();
 updateShiftKeys(keys,{key:'W',code:'KeyW',location:0,shiftKey:true},true);
 expect(keys.has('ShiftLeft')).toBe(true);
 updateShiftKeys(keys,{key:'w',code:'KeyW',location:0,shiftKey:false},true);
 expect(keys.size).toBe(0);
});
