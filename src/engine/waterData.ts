export type water={
    vertices:[number,number][]
}
const LAT_THRESHOLD=20.035;
export async function loadWater():Promise<water[]>{
    const response=await fetch('/data/water.geojson');
    const geo=await response.json();
    const waters:water[]=[];
    for(let w of geo.features){
        const ring=w.geometry.coordinates[0];
        ring.pop();
        const clean=ring.filter((p:number[])=>Array.isArray(p)&&p.length>=2&&
        Number.isFinite(p[0])&&Number.isFinite(p[1]))
        const result=clean.filter((p:number[],i:number)=>i===0||p[0]!==clean[i-1][0]||p[1]!==clean[i-1][1])
        if(result.length>=3){
              const avgLat=result.reduce((sum:number,p:number[])=>sum+(p[1]??0),0)/result.length
              if(avgLat>=LAT_THRESHOLD){
                  waters.push({vertices:result})
              }
          }
    }
    return waters;
}
