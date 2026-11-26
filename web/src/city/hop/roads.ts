import type { Point } from '../walk';

export type Position = Point & { y: number };
export type Road = { id: string; points: Position[]; width: number; speed: number };
export type Edge = { id: number; from: number; to: number; a: Position; b: Position; length: number; width: number; speed: number; road: string };
export type Graph = { nodes: Position[]; edges: Edge[]; out: number[][]; roads: Road[]; signature: string; components:number[]; primary:number };
export type Stop = { edge: number; along: number; car: Position & { heading: number }; walk: Position };
export type Route = { points: (Position & { speed: number })[]; length: number; seconds: number };
const EPS = 0.002;
export const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x,a.z-b.z);
const mix = (a: Position,b: Position,t:number): Position => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
const cross = (a: Point,b: Point) => a.x*b.z-a.z*b.x;
const sub = (a:Point,b:Point) => ({x:a.x-b.x,z:a.z-b.z});
const key = (p:Position) => [p.x,p.y,p.z].map(n=>Math.round(n*500)).join(',');
export function projection(a:Position,b:Position,p:Point) {
  const dx=b.x-a.x,dz=b.z-a.z, l=dx*dx+dz*dz;
  const t=l ? Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)) : 0;
  return { ...mix(a,b,t),t };
}
/** Build connections only where the rendered road surfaces meet at the same height. */
export function buildGraph(roads:Road[]):Graph {
  const segments: {a:Position;b:Position;road:Road;cuts:number[]}[]=[];
  for(const road of roads) for(let i=1;i<road.points.length;i++) {
    const a=road.points[i-1]!,b=road.points[i]!;
    if(distance(a,b)>EPS) segments.push({a,b,road,cuts:[0,1]});
  }
  const buckets=new Map<string,number[]>();
  const cell=4;
  segments.forEach((s,i)=>{
    for(let x=Math.floor(Math.min(s.a.x,s.b.x)/cell);x<=Math.floor(Math.max(s.a.x,s.b.x)/cell);x++)
      for(let z=Math.floor(Math.min(s.a.z,s.b.z)/cell);z<=Math.floor(Math.max(s.a.z,s.b.z)/cell);z++) {
        const k=`${x},${z}`; const list=buckets.get(k)??[];list.push(i);buckets.set(k,list);
      }
  });
  const pairs=new Set<string>();
  for(const indices of buckets.values()) for(let i=0;i<indices.length;i++) for(let j=i+1;j<indices.length;j++) {
    const ai=indices[i]!,bi=indices[j]!,pair=`${ai}:${bi}`;
    if(pairs.has(pair)) continue; pairs.add(pair);
    const a=segments[ai]!,b=segments[bi]!,u=sub(a.b,a.a),v=sub(b.b,b.a),w=sub(b.a,a.a),det=cross(u,v);
    if(Math.abs(det)>1e-8) {
      const t=cross(w,v)/det,q=cross(w,u)/det;
      if(t>=-EPS&&t<=1+EPS&&q>=-EPS&&q<=1+EPS&&Math.abs(mix(a.a,a.b,t).y-mix(b.a,b.b,q).y)<0.06) {a.cuts.push(Math.max(0,Math.min(1,t)));b.cuts.push(Math.max(0,Math.min(1,q)));}
    } else {
      for(const [s,o] of [[a,b],[b,a]] as const) for(const p of [o.a,o.b]) {
        const q=projection(s.a,s.b,p);
        if(distance(q,p)<EPS&&Math.abs(q.y-p.y)<0.06) s.cuts.push(q.t);
      }
    }
  }
  const nodes:Position[]=[],edges:Edge[]=[],out:number[][]=[],ids=new Map<string,number>();
  function node(p:Position) { const k=key(p);let id=ids.get(k);if(id===undefined){id=nodes.length;ids.set(k,id);nodes.push(p);out.push([]);}return id; }
  for(const s of segments) {
    const cuts=[...new Set(s.cuts.map(n=>Math.round(n*1e7)/1e7))].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++) {
      const a=mix(s.a,s.b,cuts[i-1]!),b=mix(s.a,s.b,cuts[i]!);if(distance(a,b)<EPS)continue;
      const na=node(a),nb=node(b);
      for(const [from,to,p,q] of [[na,nb,a,b],[nb,na,b,a]] as const) {
        const id=edges.length;edges.push({id,from,to,a:p,b:q,length:distance(p,q),width:s.road.width,speed:s.road.speed,road:s.road.id});out[from]!.push(id);
      }
    }
  }
  const components:number[]=Array(nodes.length).fill(-1),sizes:number[]=[];
  for(let n=0;n<nodes.length;n++)if(components[n]===-1){const id=sizes.length,q=[n];components[n]=id;for(const v of q)for(const e of out[v]!)if(components[edges[e]!.to]===-1){components[edges[e]!.to]=id;q.push(edges[e]!.to);}sizes.push(q.length);}
  const primary=sizes.indexOf(Math.max(...sizes));
  let hash=2166136261; for(const p of nodes) for(const n of [p.x,p.y,p.z]) hash=Math.imul(hash^Math.round(n*1000),16777619);
  return {nodes,edges,out,roads,components,primary,signature:`${nodes.length}:${edges.length}:${hash>>>0}`};
}
function offset(edge:Edge,along:number,amount:number):Position {
  const dx=(edge.b.x-edge.a.x)/edge.length,dz=(edge.b.z-edge.a.z)/edge.length;
  const p=mix(edge.a,edge.b,along/edge.length);
  return {x:p.x-dz*amount,y:p.y,z:p.z+dx*amount};
}
/** Full road footprint including crossing roads, not just the selected curb. */
export function outsideRoad(graph:Graph,p:Position,margin=.15):boolean {
  return !graph.edges.some(e=>{
    const q=projection(e.a,e.b,p);
    return Math.abs(q.y-p.y)<.5&&Math.hypot(q.x-p.x,q.z-p.z)<e.width/2+margin;
  });
}
export function nearestStop(graph:Graph,p:Position,safe:(p:Position)=>boolean=()=>true,maxWalk=35,allow:(edge:Edge)=>boolean=()=>true):Stop|null {
  let best:Stop|null=null,score=maxWalk;
  for(const e of graph.edges) {
    if(e.length<1.8||!allow(e))continue;
    const q=projection(e.a,e.b,p); if(Math.abs(q.y-p.y)>1.2)continue;
    for(const shift of [0,-1,1,-2,2,-3,3]){
      const along=Math.max(.85,Math.min(e.length-.85,q.t*e.length+shift));
      const walk=offset(e,along,e.width/2+.25),d=distance(walk,p);
      if(d>=score||!safe(walk))continue;
      const car=offset(e,along,Math.max(.3,e.width/2-.34));
      best={edge:e.id,along,car:{...car,heading:Math.atan2(e.b.x-e.a.x,e.b.z-e.a.z)},walk};score=d;
    }
  }
  return best;
}
/** Nearby alternative curbs, one safe position per directed edge. */
export function nearbyStops(graph:Graph,p:Position,safe:(p:Position)=>boolean,maxWalk=35,limit=8):Stop[]{
  const candidates:Stop[]=[];
  for(const e of graph.edges){
    if(e.length<1.8||graph.components[e.from]!==graph.primary)continue;
    const q=projection(e.a,e.b,p);if(Math.abs(q.y-p.y)>1.2)continue;
    for(const shift of [0,-1,1,-2,2,-3,3]){
      const along=Math.max(.85,Math.min(e.length-.85,q.t*e.length+shift)),walk=offset(e,along,e.width/2+.25);if(distance(walk,p)>maxWalk)continue;
      const car=offset(e,along,Math.max(.3,e.width/2-.34));candidates.push({edge:e.id,along,walk,car:{...car,heading:Math.atan2(e.b.x-e.a.x,e.b.z-e.a.z)}});
    }
  }
  candidates.sort((a,b)=>distance(a.walk,p)-distance(b.walk,p));
  const result:Stop[]=[],seen=new Set<number>();
  for(const s of candidates){
    if(seen.has(s.edge)||!safe(s.walk))continue;
    if(result.length&&distance(s.walk,p)>distance(result[0]!.walk,p)+4)break;
    result.push(s);seen.add(s.edge);if(result.length===limit)break;
  }
  return result;
}
/** A* on directed road edges. Same-height crossings are the only permitted joins. */
/** `shortest`：阿伯只看距離、不管哪條路比較快（會鑽小段、山路）。 */
export function route(graph:Graph,from:Stop,to:Stop,shortest=false):Route|null {
  const h=shortest?1:4;
  const start=graph.edges[from.edge],goal=graph.edges[to.edge];if(!start||!goal)return null;
  let path:number[]=[];
  if(start.id!==goal.id||to.along<from.along) {
    // The state is the incoming directed edge, not only the junction. This
    // keeps turn restrictions valid when several approaches reach one node.
    const open=[start.id],cost=new Map([[start.id,0]]),parent=new Map<number,number>(),closed=new Set<number>();
    let found:number|null=null;
    while(open.length){
      let k=0;for(let i=1;i<open.length;i++)if(cost.get(open[i]!)!+distance(graph.edges[open[i]!]!.b,goal.a)/h<cost.get(open[k]!)!+distance(graph.edges[open[k]!]!.b,goal.a)/h)k=i;
      const id=open.splice(k,1)[0]!;if(closed.has(id))continue;closed.add(id);
      const prev=graph.edges[id]!,deadEnd=(graph.out[prev.to]?.length??0)===1;
      if(prev.to===goal.from&&(goal.to!==prev.from||deadEnd)){found=id;break;}
      for(const next of graph.out[prev.to]??[]){
        const e=graph.edges[next]!;if(e.to===prev.from&&!deadEnd)continue;
        const value=cost.get(id)!+(shortest?e.length:e.length/e.speed);if(value>=(cost.get(next)??Infinity))continue;
        cost.set(next,value);parent.set(next,id);open.push(next);
      }
    }
    if(found===null)return null;
    let edge=found;while(edge!==start.id){path.unshift(edge);const p=parent.get(edge);if(p===undefined)return null;edge=p;}

  }
  const chain=[start.id,...path,...(start.id===goal.id&&to.along>=from.along?[]:[goal.id])];
  const points:Route['points']=[];
  const add=(p:Position,speed:number)=>{const last=points[points.length-1];if(!last||distance(last,p)>.001)points.push({...p,speed});else last.speed=speed;};
  add(from.car,1);
  for(let i=0;i<chain.length;i++) {
    const e=graph.edges[chain[i]!]!,begin=i===0?Math.min(e.length,from.along+.7):Math.min(.7,e.length/3),end=i===chain.length-1?Math.max(0,to.along-1.5):e.length-Math.min(.7,e.length/3),side=Math.min(.65,e.width/4);
    const a=offset(e,begin,side),b=offset(e,Math.max(begin,end),side);
    add(a,e.speed);add(b,e.speed);
    const next=graph.edges[chain[i+1]??-1];if(!next)continue;
    const p2=offset(next,Math.min(.7,next.length/3),Math.min(.65,next.width/4));
    const u=sub(e.b,e.a),v=sub(next.b,next.a),det=cross(u,v);
    if(Math.abs(det)<1e-8&&u.x*v.x+u.z*v.z>0){
      // Straight junction: stay in the lane. A centreline control point made
      // every straight crossing veer inward and back out again.
      add(b,Math.min(e.speed,next.speed));add(p2,next.speed);continue;
    }
    add(b,1.5);
    let control=graph.nodes[e.to]!;
    if(Math.abs(det)>1e-8){const t=cross(sub(p2,b),v)/det;control={x:b.x+u.x*t,z:b.z+u.z*t,y:(b.y+p2.y)/2};}
    for(let k=1;k<=6;k++){const t=k/6,s=1-t;add({x:s*s*b.x+2*s*t*control.x+t*t*p2.x,z:s*s*b.z+2*s*t*control.z+t*t*p2.z,y:b.y+(p2.y-b.y)*t},1.5);}
  }
  add(offset(goal,Math.max(0,to.along-.6),Math.max(.3,goal.width/2-.34)),1);
  add(to.car,1);
  let length=0,seconds=0;for(let i=1;i<points.length;i++){const d=distance(points[i-1]!,points[i]!);length+=d;seconds+=d/points[i-1]!.speed;}
  return {points,length,seconds};
}
// Routes are immutable. Cache arc lengths once; obstacle probes and rendering
// can locate a segment without rescanning every preceding bend each frame.
const routeLengths=new WeakMap<Route,number[]>();
function lengths(plan:Route){
  let values=routeLengths.get(plan);
  if(!values){values=[0];for(let i=1;i<plan.points.length;i++)values.push(values[i-1]!+distance(plan.points[i-1]!,plan.points[i]!));routeLengths.set(plan,values);}
  return values;
}
function segment(plan:Route,metres:number){
  const values=lengths(plan);let lo=1,hi=values.length-1;
  while(lo<hi){const mid=(lo+hi)>>>1;if(values[mid]!<=metres)lo=mid+1;else hi=mid;}
  return lo;
}
function positionAt(plan:Route,metres:number){
  if(plan.points.length<2)return plan.points[0]!;
  const s=Math.max(0,Math.min(plan.length,metres)),i=segment(plan,s),values=lengths(plan),a=plan.points[i-1]!,b=plan.points[i]!;
  return mix(a,b,Math.min(1,(s-values[i-1]!)/(values[i]!-values[i-1]!||1)));
}
/** Continuous tangent across polyline joins, including the +/-PI boundary. */
export function pointOnRoute(plan:Route,metres:number):Position&{heading:number;speed:number} {
  if(plan.points.length<2)return {...plan.points[0]!,heading:0,speed:0};
  const s=Math.max(0,Math.min(plan.length,metres)),p=positionAt(plan,s),before=positionAt(plan,s-.25),after=positionAt(plan,s+.25);
  return {...p,heading:Math.atan2(after.x-before.x,after.z-before.z),speed:plan.points[segment(plan,s)-1]!.speed};
}
/** Brake for the next lower limit, rather than crawling along the whole street. */
export function routeSpeed(plan:Route,metres:number,braking=2.8):number {
  const values=lengths(plan),i=segment(plan,metres);let limit=plan.points[i-1]?.speed??0;
  for(let k=i;k<plan.points.length;k++){
    const d=values[k]!-metres;if(d>limit*limit/(2*braking)+.5)break;
    limit=Math.min(limit,Math.sqrt(plan.points[k]!.speed**2+2*braking*Math.max(0,d)));
  }
  return limit;
}
