import * as THREE from 'three'
export class LazyLoad{
    constructor(){
        
    }
    visibleCell(camera:THREE.PerspectiveCamera,radius:number){
    const cx=camera.position.x
    const cz=camera.position.z
    const minX = Math.floor((cx - radius) / 500)
    const maxX = Math.floor((cx + radius) / 500)
    const minZ = Math.floor((cz - radius) / 500)
    const maxZ = Math.floor((cz + radius) / 500)
    const cells:string[]=[]
    for(let x=minX;x<=maxX;x++){
        for(let z=minZ;z<=maxZ;z++){
            cells.push(`${x}-${z}`)
        }
    }
    return cells
    }
}
