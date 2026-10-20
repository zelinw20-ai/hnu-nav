import type {FlyState} from "../Type";
import * as THREE from "three";
import {OrbitControls} from "three/examples/jsm/controls/OrbitControls.js";

export class cameraController{
    private flyState:FlyState|null=null//飞状态
    private isFly:boolean=false
    private camera:THREE.Camera;
    private controls:OrbitControls;
    constructor(camera:THREE.Camera,controls:OrbitControls){
        this.camera=camera
        this.controls=controls
    }

    flyTo(pos:THREE.Vector3,target:THREE.Vector3){
            this.flyState={
                startPos:this.camera.position.clone(),
                endPos:pos.clone(),
                startTarget:this.controls.target.clone(),
                endTarget:target.clone(),
                t:0,
                duration:1.2
            }
        }
    
        getViewState() { 
            return { cameraPos: this.camera.position, target: this.controls.target } 
        }

        resetView(){
        this.flyTo(this.controls.position0,this.controls.target0);
        }
        easeInOutCubic(x: number) {
        return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
        }

        flyCycle(delta:number){
            if(this.isFly){
                this.controls.enabled=false
            }else{
                this.controls.enabled=true
            }
            if(this.flyState){
                this.isFly=true
                this.flyState.t+=delta/this.flyState.duration
                const k=this.easeInOutCubic(Math.min(Math.max(this.flyState.t, 0), 1))
                this.camera.position.lerpVectors(this.flyState.startPos,this.flyState.endPos,k)
                this.controls.target.lerpVectors(this.flyState.startTarget,this.flyState.endTarget,k)
                if(this.flyState.t>=1){
                    this.flyState=null
                    this.isFly=false
                }
            }
        }
}