import * as THREE from "three";
import type {BuildingIndex,Building} from "../Type";
export class picker{
    private buildingIndex:BuildingIndex;
    private renderer:THREE.WebGLRenderer;
    private camera:THREE.PerspectiveCamera;
    constructor(buildingIndex:BuildingIndex,
        renderer:THREE.WebGLRenderer,
        camera:THREE.PerspectiveCamera){
            
        this.buildingIndex=buildingIndex;
        this.renderer=renderer;
        this.camera=camera;
    }
    pickBuilding(clientX:number,clientY:number):Building | null{
            const rect=this.renderer.domElement.getBoundingClientRect()
            const ndc=new THREE.Vector2(
            ((clientX - rect.left) / rect.width) * 2 - 1,
            -((clientY - rect.top) / rect.height) * 2 + 1
            )
            const raycaster=new THREE.Raycaster()
            raycaster.setFromCamera(ndc,this.camera)
            for(const item of this.buildingIndex.aabbArr){
                if(raycaster.ray.intersectsBox(item.aabb)){
                    return item.building
                }
            }
            return null
        }
}