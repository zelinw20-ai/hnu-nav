import * as THREE from "three";
import type {Building} from "../Type";
import { BloomRenderer } from "../bloomRenderer";


export class highlightManager{


    private selectLayer:THREE.Mesh|undefined=undefined;
    private startLayer:THREE.Mesh|undefined=undefined;
    private endLayer:THREE.Mesh|undefined=undefined;
    private fadingMat:THREE.MeshLambertMaterial|null=null//高亮的淡入
    private fadeTarget=1
    private fadeSpeed=0.05//步长
    private screen:THREE.Scene;
    private getMaterial:(building:string)=>THREE.MeshLambertMaterial;
    private buildBuildingGeometry:(b:Building)=>THREE.ExtrudeGeometry;
    private bloomRenderer:BloomRenderer;
    
    constructor(screen:THREE.Scene,
        getMaterial:(building:string)=>THREE.MeshLambertMaterial,
        buildBuildingGeometry:(b:Building)=>THREE.ExtrudeGeometry,
        bloomRenderer:BloomRenderer
        ){
        this.screen=screen
        this.getMaterial=getMaterial
        this.buildBuildingGeometry=buildBuildingGeometry
        this.bloomRenderer=bloomRenderer
    }

    highlightBuilding(b:Building|null){
            if(this.selectLayer){
                this.screen.remove(this.selectLayer)
                this.selectLayer.geometry.dispose()
                if(Array.isArray(this.selectLayer.material)){
                    this.selectLayer.material.forEach(m=>m.dispose())
                }else{
                    this.selectLayer.material.dispose()
                }
                this.selectLayer=undefined
            }
            if(!b)return
            const overGeo=this.buildBuildingGeometry(b)
            const overMat=this.getMaterial(b.building).clone()
            overMat.polygonOffset=true
            overMat.polygonOffsetFactor = -1
            overMat.polygonOffsetUnits = -1
            overMat.emissive=new THREE.Color(0xff8800)
            //overMat.emissiveIntensity=0.5
            this.fadingMat=overMat
            this.fadeTarget=1
            this.selectLayer=new THREE.Mesh(overGeo,overMat)
            this.bloomRenderer.selectObject3d(this.selectLayer)
            this.screen.add(this.selectLayer)
           // this.render()
        }
        tintBuilding(b:Building,color:THREE.Color){
                const curGeo=this.buildBuildingGeometry(b)
                if(!curGeo)return
                const curMat=this.getMaterial(b.building).clone()
                curMat.emissive=color
                curMat.emissiveIntensity=0.5
                curMat.polygonOffset=true
                curMat.polygonOffsetFactor = -1
                curMat.polygonOffsetUnits = -1
                if(color.equals(new THREE.Color(0x4caf50))){
                    this.startLayer=new THREE.Mesh(curGeo,curMat)
                    this.screen.add(this.startLayer)
                }else{
                    this.endLayer=new THREE.Mesh(curGeo,curMat)
                    this.screen.add(this.endLayer)
                }
                
            }
        
            untintBuilding(){
                if(this.startLayer){
                    this.screen.remove(this.startLayer)
                    this.startLayer.geometry.dispose()
                    if(Array.isArray(this.startLayer.material)){
                        this.startLayer.material.forEach(m=>m.dispose())
                    }else{
                        this.startLayer.material.dispose()
                    }
                }
                if(this.endLayer){
                    this.screen.remove(this.endLayer)
                    this.endLayer.geometry.dispose()
                    if(Array.isArray(this.endLayer.material)){
                        this.endLayer.material.forEach(m=>m.dispose())
                    }else{
                        this.endLayer.material.dispose()
                    }
                }
                this.startLayer=undefined
                this.endLayer=undefined
            }

            highlightCycle(){
                if(this.fadingMat){
                const diff = this.fadeTarget - this.fadingMat.emissiveIntensity
          if(Math.abs(diff) < 0.01){
              this.fadingMat.emissiveIntensity = this.fadeTarget   // 到位，停
              this.fadingMat = null
          }else{
              this.fadingMat.emissiveIntensity += Math.sign(diff) * Math.min(Math.abs(diff), this.fadeSpeed)
          }
            }  
            }
}