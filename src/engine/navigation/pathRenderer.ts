import * as THREE from "three";
import type {Center} from "../Type";
import { geoToScene } from "../geo";
import { Line2, } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
export class pathRenderer{

    private pathLine:Line2|null=null
    private screen:THREE.Scene;
    private allBuildingsCenter:Center;
    private el:HTMLDivElement;

    constructor(screen:THREE.Scene,
        allBuildingsCenter:Center,
        el:HTMLDivElement){
            
        this.screen=screen
        this.allBuildingsCenter=allBuildingsCenter
        this.el=el
    }

    drawPath(path:number[][]){
            if(!path||path.length===0)return
            this.clearPath()
            const positions:number[]=[]
            for(const v of path){
                if(!v[0]||!v[1])return
                const p=geoToScene(v[0],v[1],this.allBuildingsCenter)
                positions.push(p.x,0.5,-p.z)
            }
            const geometry=new LineGeometry()
            geometry.setPositions(positions)
            const material=new LineMaterial({ color: 0xff6600, linewidth: 8 })
            material.resolution.set(this.el.clientWidth,this.el.clientHeight)
            this.pathLine=new Line2(geometry,material)
            this.screen.add(this.pathLine)
        }
    
        clearPath(){
            if(this.pathLine){
                this.screen.remove(this.pathLine)
                this.pathLine.geometry.dispose()
                this.pathLine.material.dispose()
                this.pathLine=null
            }
        }
}