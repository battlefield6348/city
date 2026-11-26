import {describe,it,expect,vi,afterEach} from 'vitest';
import {parseCommand,commandNonce} from './protocol';
describe('Hop network command boundary',()=>{
 afterEach(()=>vi.unstubAllGlobals());
 it('creates unique bounded nonces when the internal HTTP browser has no randomUUID API',()=>{
  vi.stubGlobal('crypto',{});const values=Array.from({length:100},()=>commandNonce());
  expect(new Set(values).size).toBe(100);expect(values.every(v=>v.length<=80)).toBe(true);
  expect(parseCommand({nonce:values[0],action:'request',destination:'home'})).not.toBeNull();
 });
 it('accepts only bounded commands with the required destination or ride ID',()=>{
  expect(parseCommand({nonce:'once',action:'request',destination:'home'})).toEqual({nonce:'once',action:'request',destination:'home',ride:undefined});
  expect(parseCommand({nonce:'once',action:'board',ride:'hop-1-1'})).not.toBeNull();
  for(const c of [null,{},[],{nonce:'',action:'request',destination:'home'},{nonce:'a'.repeat(81),action:'request',destination:'home'},{nonce:'x',action:'teleport',ride:'x'},{nonce:'x',action:'board'},{nonce:'x',action:'request',destination:{id:'home'}}])expect(parseCommand(c)).toBeNull();
 });
});
