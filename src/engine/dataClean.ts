import type { Building, Road, water ,Tree} from './Type';



// 临时硬编码：海南大学是多校区大边界，南边 13 公里外混进了另一个校区（33 栋）。
// 按纬度丢掉。TODO：拿到海甸校区独立边界后删掉这行，改用 area 查询。
export const LAT_THRESHOLD = 20.035
export const DENSITY=5

async function fetchGeoJson(url:string):Promise<any|null>{
    try{
        const res=await fetch(url)
        if(!res.ok){
            return null
        }
        const text=await res.text()
        if (!text.startsWith('{')) {
      console.warn(`[data] ${url} 返回的不是 JSON（dev 下通常是 SPA fallback 的 index.html），已跳过`)
      return null
    }
    return JSON.parse(text)
  } catch (e) {
    console.warn(`[data] ${url} 加载失败`, e)
    return null
    }
}

export async function loadBuildings() :Promise<Building[]>{
    const res=await fetchGeoJson('data/buildings_merged.geojson')
    const geo=await res.json()

    const buildings:Building[]=[]
    for(const f of geo.features){
        const ring=f.geometry.coordinates[0]
        ring.pop()
        const clean=ring.filter((p:number[])=>Array.isArray(p)&&p.length>=2&&
        Number.isFinite(p[0])&&Number.isFinite(p[1]))

        const result=clean.filter((p:number[],i:number)=>i==0||p[0]!==clean[i-1][0]||p[1]!==clean[i-1][1])
        if(result.length>=3){
            const avgLat = result.reduce((sum:number, p:number[]) => sum + (p[1]??0), 0) / result.length
            if(avgLat >= LAT_THRESHOLD){
                buildings.push({vertices:result,building:f.properties.building??'yes',name:f.properties.name??"未命名",osmId:f.properties['@id'].split('/')[1]??' '})
            }
        }
    }
    return buildings
}


export async function loadRoads():Promise<Road[]>{
    const res=await fetch('/data/road.geojson')
    if(!res.ok){
        return []
    }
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



export async function loadTrees():Promise<Tree[]>{
    const res=await fetch('/data/trees.geojson')
    if(!res.ok){
        return []
    }
    const geo =await res.json()
    const trees=geo.features.filter((t:any,i:number)=> i % DENSITY === 0)
    return trees.map((f:any)=>({
        lon:f.geometry.coordinates[0],
        lat:f.geometry.coordinates[1],
        treeTypeId:f.properties.treeTypeId??0
    }))
}


export async function loadWater():Promise<water[]>{
    const response=await fetch('/data/water.geojson');
    if(!response.ok){
        return []
    }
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

export async function loadCampus():Promise<Building[]>{
    const geo=await fetchGeoJson('/data/campus.geojson')
    if(!geo){
        return []
    }
    const campusbuildings:Building[]=[]
    for(const f of geo.features){
        const ring=f.geometry.coordinates[0]
        ring.pop()
        const clean=ring.filter((p:number[])=>Array.isArray(p)&&p.length>=2&&
        Number.isFinite(p[0])&&Number.isFinite(p[1]))

        const result=clean.filter((p:number[],i:number)=>i==0||p[0]!==clean[i-1][0]||p[1]!==clean[i-1][1])
        if(result.length>=3){
            const avgLat = result.reduce((sum:number, p:number[]) => sum + (p[1]??0), 0) / result.length
            if(avgLat >= LAT_THRESHOLD){
                campusbuildings.push({vertices:result,building:f.properties.building??'yes',name:f.properties.name??"未命名",osmId:f.properties['@id'].split('/')[1]??' '})
            }
        }
    }
    return campusbuildings
}

export async function loadCell(cellId:string):Promise<Building[]>{
    const geo=await fetchGeoJson(`/data/cells/cell-${cellId}.geojson`)
    const cellbuildings:Building[]=[]
    if(!geo){
        return []
    }
    for(const f of geo.features){
        const ring=f.geometry.coordinates[0]
        ring.pop()
        const clean=ring.filter((p:number[])=>Array.isArray(p)&&p.length>=2&&
        Number.isFinite(p[0])&&Number.isFinite(p[1]))

        const result=clean.filter((p:number[],i:number)=>i==0||p[0]!==clean[i-1][0]||p[1]!==clean[i-1][1])
        if(result.length>=3){
            const avgLat = result.reduce((sum:number, p:number[]) => sum + (p[1]??0), 0) / result.length
            if(avgLat >= LAT_THRESHOLD){
                cellbuildings.push({vertices:result,building:f.properties.building??'yes',name:f.properties.name??"未命名",osmId:f.properties['@id'].split('/')[1]??' '})
            }
        }
    }
    return cellbuildings
}