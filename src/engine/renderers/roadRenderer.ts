import type { Road,Center } from "../Type";
import * as THREE from "three";
import { geoToScene } from "../geo";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js"
import { Line2 } from "three/examples/jsm/lines/Line2.js"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
export class roadRenderer{

    private roads: Road[];
    private screen: THREE.Scene;
    private allBuildingsCenter:Center;
    private el:HTMLDivElement;

    constructor(roads: Road[],
        screen: THREE.Scene,
        allBuildingsCenter:Center,
        el:HTMLDivElement){
        this.roads=roads;
        this.screen=screen;
        this.allBuildingsCenter=allBuildingsCenter;
        this.el=el;
    }

    roadsRender(){
        const lineMaterial=new LineMaterial({
             color: 0xc0c0c0,
             linewidth: 5
            })
        lineMaterial.resolution.set(this.el.clientWidth, this.el.clientHeight)
        for(let r of this.roads){
            const position:number[]=[]
            for(let v of r.vertices){
                const p=geoToScene(v[0],v[1],this.allBuildingsCenter)
                position.push(p.x,0.2,-p.z)
            }
            const geometry = new LineGeometry()
            geometry.setPositions(position)                     // 吃扁平数组 [x,y,z,...]
            this.screen.add(new Line2(geometry, lineMaterial))
        }
    }

}