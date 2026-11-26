import {it,expect} from 'vitest';
import {depositTexture} from './depositTexture';
it('creates reusable detailed irregular snow and water footprints without opaque tile corners',()=>{
 const snow=depositTexture('snow'),water=depositTexture('water');
 for(const t of [snow,water]){
  const {width}=t.image,data=t.image.data!;
  expect(data[3]).toBe(0);expect(data[(width*width-1)*4+3]).toBe(0);
  expect(data[(Math.floor(width/2)*width+Math.floor(width/2))*4+3]).toBeGreaterThan(100);
  expect(new Set(data.filter((_,i)=>i%4===3)).size).toBeGreaterThan(30);t.dispose();
 }
 expect(snow.image.data).not.toEqual(water.image.data);
});
