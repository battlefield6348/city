import type { Box,Point } from '../walk';
function clear(a:Point,b:Point,boxes:readonly Box[]) {
  return !boxes.some(box=>{
    let enter=0,exit=1;
    for(const [v,d,min,max] of [[a.x,b.x-a.x,box.minX,box.maxX],[a.z,b.z-a.z,box.minZ,box.maxZ]] as const){
      if(Math.abs(d)<1e-9){if(v<min||v>max)return false;}
      else {const t1=(min-v)/d,t2=(max-v)/d;enter=Math.max(enter,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));if(enter>exit)return false;}
    }
    return enter<=exit;
  });
}
/** Bounded sidewalk search; swept edges cannot jump across narrow fences. */
function searchWalk(from:Point,to:Point,boxes:readonly Box[],limit:number,path?:Point[],bounds?:Box):boolean {
  if(Math.hypot(to.x-from.x,to.z-from.z)>limit)return false;
  const margin=3,step=.4,minX=Math.min(from.x,to.x)-margin,minZ=Math.min(from.z,to.z)-margin;
  const cols=Math.ceil((Math.abs(from.x-to.x)+margin*2)/step)+1,rows=Math.ceil((Math.abs(from.z-to.z)+margin*2)/step)+1;
  const local=boxes.filter(b=>b.maxX>=minX&&b.minX<=minX+cols*step&&b.maxZ>=minZ&&b.minZ<=minZ+rows*step);
  const at=(p:Point)=>({x:Math.round((p.x-minX)/step),z:Math.round((p.z-minZ)/step)}),a=at(from),b=at(to);
  const point=(x:number,z:number)=>({x:minX+x*step,z:minZ+z*step});
  if(!clear(from,point(a.x,a.z),local)||!clear(to,point(b.x,b.z),local))return false;
  const seen=new Uint8Array(cols*rows),queue=[a.z*cols+a.x];seen[queue[0]!]=1;
  const parents = path ? new Int32Array(cols * rows).fill(-1) : null;
  for(let i=0;i<queue.length&&i<18000;i++) {
    const n=queue[i]!,x=n%cols,z=Math.floor(n/cols);if(x===b.x&&z===b.z) {
      if (path && parents) {
        for (let node = n; node !== -1; node = parents[node]!) path.push(point(node % cols, Math.floor(node / cols)));
        path.reverse();
        path.unshift(from);
        path.push(to);
      }
      return true;
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
      const u=x+dx,v=z+dz,id=v*cols+u;
      if(u<0||u>=cols||v<0||v>=rows||seen[id]||!clear(point(x,z),point(u,v),local))continue;
      const next = point(u, v);
      if (bounds && (next.x < bounds.minX || next.x > bounds.maxX || next.z < bounds.minZ || next.z > bounds.maxZ)) continue;
      if (parents) parents[id] = n;
      seen[id]=1;queue.push(id);
    }
  }
  return false;
}


export function walkReachable(from: Point, to: Point, boxes: readonly Box[], limit = 40): boolean {
  return searchWalk(from, to, boxes, limit);
}

export function walkingPath(from: Point, to: Point, boxes: readonly Box[], bounds: Box): Point[] | null {
  const path: Point[] = [];
  if (!searchWalk(from, to, boxes, 40, path, bounds)) return null;
  return path;
}
