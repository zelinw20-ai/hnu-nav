 const METERS_PER_DEG_LAT = 111320
import type {Building} from './dataClean'

 export function getCenter(buildings:Building[]){
    let lonMin=Number.MAX_VALUE
    let lonMax=-Infinity
    let latMin=Number.MAX_VALUE
    let latMax=-Infinity
    for(const b of buildings){
        for(const p of b.vertices){
            lonMin=Math.min(lonMin,p[0])
            lonMax=Math.max(lonMax,p[0])
            latMin=Math.min(latMin,p[1])
            latMax=Math.max(latMax,p[1])
        }
        
    }
    const center={lon:(lonMin+lonMax)/2,lat:(latMin+latMax)/2}
    return center
 }
 export function geoToScene(lon:number,lat:number,center:{lon:number,lat:number}){
    const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos((center.lat * Math.PI) / 180)  // ← 弧度！
    const x = (lon - center.lon) * metersPerDegLon
    const z = (lat - center.lat) * METERS_PER_DEG_LAT
    return { x, z }
 }