export type Road={
    vertices:[number,number][]
    highway:string
}

export async function loadRoads():Promise<Road[]>{
    const res=await fetch('/data/road.geojson')
    const geo=await res.json()
    const roads:Road[]=[]
    for(const f of geo.features){
        const ring=f.geometry.coordinates
        const clean=ring.filter((p:number[])=>Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        const result = clean.filter((p: number[], i: number) =>
              i === 0 || p[0] !== clean[i-1][0] || p[1] !== clean[i-1][1])
          if (result.length >= 2) {                       // 线至少 2 个点
              roads.push({ vertices: result, highway: f.properties?.highway ?? 'unclassified' })
          }
    }
    return roads
}
