import {describe,it,expect} from 'vitest';
import {layoutCity} from '../layout';
import {highwayFor} from '../highway';
import {suburbsFor} from '../suburbs';
import {leisureFor} from '../leisure';
import {homeAt,homeDoorSpot,costcoDoorSpot} from '../costco';
import {officeSite,officeDoorOutside} from '../office';
import {roadGraph} from './world';
import {nearestStop,route,projection,distance} from './roads';
import type {IssueSummary} from '@/api/issues';
function world(size:number){
 const issues:IssueSummary[]=Array.from({length:size},(_,i)=>({key:`IINI-${i}`,type:i<4?'epic':'story',parent_key:i<4?null:`IINI-${i%4}`,status:'done',summary:'測試',priority:'medium',assignee_id:null,reporter_id:null,labels:[],due_date:null,sprint_id:null,story_points:2,children_total:0,children_done:0,created_at:'',updated_at:'',deleted_at:null}));
 const l=layoutCity(issues),h=highwayFor(l),s=suburbsFor(l,h),le=leisureFor(s.bounds,s.plazas.find(p=>p.kind==='shrine'),h?.airport?.side,s);s.roads.push(le.hill.connector);
 const g=roadGraph(l,h,s,le),home=homeAt(l.districts)!;
 return {g,l,s,le,home};
}
describe('Hop uses actual city road surfaces',()=>{
 for(const size of [40,160])it(`connects home, OFFICE and Costco on a ${size}-issue city`,()=>{
  const {g,l,s,le,home}=world(size);
  const entries=[homeDoorSpot(home,'out'),officeDoorOutside(officeSite(l)!),costcoDoorSpot(s.costco!,'out'),le.parking];
  const stops=entries.map(p=>nearestStop(g,{...p,y:0},()=>true,35,e=>g.components[e.from]===g.primary));
  expect(stops.every(Boolean),JSON.stringify(entries)).toBe(true);
  for(let i=1;i<stops.length;i++){
   const plan=route(g,stops[0]!,stops[i]!);   expect(plan,`route ${i}`).not.toBeNull();
   for(const p of plan!.points){
    const gap=Math.min(...g.roads.flatMap(r=>r.points.slice(1).map((b,k)=>{const a=r.points[k]!,q=projection(a,b,p);return Math.abs(q.y-p.y)<.3?distance(p,q)-r.width/2:Infinity;})));
    expect(gap,`off-road ${JSON.stringify(p)}`).toBeLessThan(.08);
   }
  }
 });
});
