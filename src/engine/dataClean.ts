export type Building={
    vertices:[number,number][]
    building:string
    name:string
    osmId:string
}

// 临时硬编码：海南大学是多校区大边界，南边 13 公里外混进了另一个校区（33 栋）。
// 按纬度丢掉。TODO：拿到海甸校区独立边界后删掉这行，改用 area 查询。
const LAT_THRESHOLD = 20.035

export async function loadBuildings() :Promise<Building[]>{
    const res=await fetch('/data/666.geojson')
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