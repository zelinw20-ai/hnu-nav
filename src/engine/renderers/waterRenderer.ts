import type {Center ,water} from "../Type";
import * as THREE from "three";
import { geoToScene } from "../geo";

export class waterRenderer{
    private screen: THREE.Scene;
    private allBuildingsCenter:Center;
    private waters:water[];
       constructor(screen: THREE.Scene,allBuildingsCenter:Center,waters:water[]){
        this.screen=screen;
        this.allBuildingsCenter=allBuildingsCenter;
        this.waters=waters;
    }

    waterRender(){
        const waterMaterial=new THREE.MeshLambertMaterial({
            color:0x9ec8d8,
            transparent:true,
            opacity:0.8,
            side:THREE.DoubleSide   
        })
        for(let w of this.waters){
                    const shape=new THREE.Shape();
                    const firstPoint=w.vertices[0]
                        if(firstPoint){
                        const fp=geoToScene(firstPoint[0],firstPoint[1],this.allBuildingsCenter)
                        shape.moveTo(fp.x,fp.z)
                            for(let p of w.vertices.slice(1)){
                                const point=geoToScene(p[0],p[1],this.allBuildingsCenter)
                                shape.lineTo(point.x,point.z)
                            }
                        const geometry = new THREE.ShapeGeometry(shape)
                        geometry.rotateX(-Math.PI/2)
                        const mesh=new THREE.Mesh(geometry,waterMaterial)
                        mesh.position.y=0.1                // 地面 0 / 道路 0.2 之间
                        mesh.receiveShadow=true
                        this.screen.add(mesh)
                        }
                }
    }
}
