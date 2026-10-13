import * as THREE from 'three'
import type {Building} from '@/engine/Type.ts'
import { geoToScene } from '@/engine/geo'
import { getBuildingHeight } from '@/engine/buildingStyle'

export function getBuildingCenter(building:Building, campusCenter:{lon:number,lat:number}): THREE.Vector3{
    
    let sumlat=0
    let sumlon=0
    for(const [lon,lat] of building.vertices){
        sumlon+=lon
        sumlat+=lat
    }
    sumlat/=building.vertices.length
    sumlon/=building.vertices.length
    const geo=geoToScene(sumlon,sumlat,campusCenter)
    return new THREE.Vector3(geo.x,getBuildingHeight(building.building)/2,-geo.z)
}

export function getFlightEndpoint(center:THREE.Vector3, cameraPos:THREE.Vector3, target:THREE.Vector3, D:number): { pos: THREE.Vector3, target: THREE.Vector3 }{
    const dir=new THREE.Vector3(
        cameraPos.x-target.x,
        0,
        cameraPos.z-target.z
    ).normalize()
    const horiz = Math.hypot(cameraPos.x - target.x,
                         cameraPos.z - target.z)
    const tilt = Math.atan2(cameraPos.y - target.y, horiz)
    const P=new THREE.Vector3(
        center.x,
        center.y,
        center.z
    )
    return {
        pos:new THREE.Vector3(
            P.x+dir.x*D*Math.cos(tilt),
            P.y+D*Math.sin(tilt),
            P.z+dir.z*D*Math.cos(tilt)
        ),
        target:P.clone()
    }

    
}
export function getBuildingCenterLonLat(targetBuilding:Building):[number,number]{
    let sumlon=0
    let sumlat=0
    for(const [lon,lat] of targetBuilding.vertices){
        sumlon+=lon
        sumlat+=lat
    }
    sumlat/=targetBuilding.vertices.length
    sumlon/=targetBuilding.vertices.length
    return [sumlon,sumlat]
}



export const START_COLOR=new THREE.Color(0x4caf50)
export const END_COLOR=new THREE.Color(0xf44336)
