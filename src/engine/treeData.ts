
export type Tree={
    lon:number,
    lat:number,
    treeTypeId:number
}

export const DENSITY=5

export async function loadTrees():Promise<Tree[]>{
    const res=await fetch('/data/trees.geojson')
    const geo =await res.json()
    const trees=geo.features.filter((t:any,i:number)=> i % DENSITY === 0)
    return trees.map((f:any)=>({
        lon:f.geometry.coordinates[0],
        lat:f.geometry.coordinates[1],
        treeTypeId:f.properties.treeTypeId??0
    }))
}
