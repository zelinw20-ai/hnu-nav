import type {Center ,Tree} from "../Type";
import * as THREE from "three";
import { geoToScene } from "../geo";
export class treeRenderer{
    private trees:Tree[];
    private allBuildingsCenter:Center;
    private screen: THREE.Scene;
    constructor(trees:Tree[],allBuildingsCenter:Center,screen: THREE.Scene){
        this.trees=trees;
        this.allBuildingsCenter=allBuildingsCenter;
        this.screen=screen;
    }

    treeRender(){
         const trunkGeo = new THREE.CylinderGeometry(0.6, 0.8, 4, 12)   // 树干
                const crownGeo = new THREE.ConeGeometry(3.2, 4, 8)            // 树冠
                const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4c2a })
                const crownMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32 })
                const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,this.trees.length)
                const crowns=new THREE.InstancedMesh(crownGeo,crownMat,this.trees.length)
                const m=new THREE.Matrix4()
                this.trees.forEach((t,i)=>{
                    const p=geoToScene(t.lon,t.lat,this.allBuildingsCenter)
                    const rot=(t.treeTypeId*137.5)%360
                    const scale=0.85+ ((t.treeTypeId * 7) % 10) / 30
                    const e = new THREE.Euler(0, rot * Math.PI / 180, 0)
                    const q = new THREE.Quaternion().setFromEuler(e)
                    m.compose(
                        new THREE.Vector3(p.x,1,-p.z),
                        q,
                        new THREE.Vector3(scale,scale,scale)
                    )
                    trunks.setMatrixAt(i,m)
                    m.compose(
                        new THREE.Vector3(p.x,4,-p.z),
                        q,
                        new THREE.Vector3(scale,scale,scale)
                    )
                    crowns.setMatrixAt(i,m)
                })
                trunks.instanceMatrix.needsUpdate=true
                crowns.instanceMatrix.needsUpdate=true
                this.screen.add(trunks)
                this.screen.add(crowns)
}
}