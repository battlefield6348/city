import {isHopTier} from './options';
import type { Command } from './service';
export function parseCommand(data:unknown):Command|null {
  if(!data||typeof data!=='object')return null;
  const c=data as Command;
  if(typeof c.nonce!=='string'||c.nonce.length<1||c.nonce.length>80||!['request','cancel','board','exit'].includes(c.action))return null;
  if(c.action==='request'&&(typeof c.destination!=='string'||c.destination.length>100))return null;
  if(c.action!=='request'&&(typeof c.ride!=='string'||c.ride.length>90))return null;
  if(c.tier!==undefined&&!isHopTier(c.tier))return null;
  return {...(c.tier?{tier:c.tier}:{}),nonce:c.nonce,action:c.action,ride:c.ride,destination:c.destination};
}

let sequence=0;
/** Internal HTTP deployments do not expose crypto.randomUUID. */
export function commandNonce():string {
  return globalThis.crypto?.randomUUID?.()??`hop-${Date.now().toString(36)}-${++sequence}-${Math.random().toString(36).slice(2)}`;
}
