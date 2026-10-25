import type { Building, BuildingIndex,Center,chunkEntry } from "../Type"
import * as THREE from "three"
import { geoToScene } from "../geo"
import { getBuildingHeight } from "../buildingStyle"
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

export class buildingRenderer{
    private buildingIndex:BuildingIndex
    private allBuildingsCenter:Center
    private getMaterial:(building:string)=>THREE.MeshLambertMaterial
    private screen:THREE.Scene
    private labels:CSS2DObject[]=[]
    static CELL_SIZE=500;
    private outsideGeo=new THREE.BoxGeometry(1,1,1)
    
    constructor(buildingIndex:BuildingIndex,
        allBuildingsCenter:Center,
        getmaterial:(building:string)=>THREE.MeshLambertMaterial,
        screen:THREE.Scene){
        //上面是engine传入的参数
        this.screen=screen
        this.getMaterial=getmaterial
        this.buildingIndex=buildingIndex
        this.allBuildingsCenter=allBuildingsCenter
    }

    buildBuildingGeometry(b:Building):THREE.ExtrudeGeometry{
        const shape=new THREE.Shape()
        const firstPoint=b.vertices[0]
        if(firstPoint){
                const first=geoToScene(firstPoint[0],firstPoint[1],this.allBuildingsCenter)
                shape.moveTo(first.x,first.z)
                for(let p of b.vertices.slice(1)){
                    const point=geoToScene(p[0],p[1],this.allBuildingsCenter)
                    shape.lineTo(point.x,point.z)
                }
            }
        const geo=new THREE.ExtrudeGeometry(shape,{depth:getBuildingHeight(b.building)})
        geo.rotateX(-Math.PI/2)
        return geo
    }

    splitBuildings(buildings:Building[]):{campus:Building[],outside:Building[]}{
        const campus:Building[]=[]
        const outside:Building[]=[]
        for(const b of buildings){
            if(b.building=='yes'||b.name=='未命名'){
                outside.push(b)
            }else{
                campus.push(b)
            }
        }
        return {campus,outside}
    }

    buildChunks(outside:Building[]){
        for(const b of outside){
            this.buildingIndex.buildingsMap.set(b.osmId,b)
            let minX=Infinity
            let maxX=-Infinity
            let minZ=Infinity
            let maxZ=-Infinity
            if(b.vertices.length===0){
                continue
            }
            for(const [lon,lat] of b.vertices){
                const p =geoToScene(lon,lat,this.allBuildingsCenter)
                if (p.x < minX) minX = p.x         // ② 比小，更小就更新
                if (p.x > maxX) maxX = p.x         //    比大，更大就更新
                if (p.z < minZ) minZ = p.z
                if (p.z > maxZ) maxZ = p.z
            }
            const cx=(minX+maxX)/2
            const cz=(minZ+maxZ)/2
            const W=maxX-minX
            const D=maxZ-minZ
            const H=getBuildingHeight(b.building)
            this.buildingIndex.aabbArr.push({building:b,aabb:new THREE.Box3(
                new THREE.Vector3(minX,0,-maxZ),
                new THREE.Vector3(maxX,H,-minZ)
            )
            })
            const cellX=Math.floor(cx/buildingRenderer.CELL_SIZE)
            const cellZ=Math.floor(cz/buildingRenderer.CELL_SIZE)
            const chunkId=`${cellX}-${cellZ}`
            const m=new THREE.Matrix4()
            if(this.buildingIndex.chunksMap.get(chunkId)){
                this.buildingIndex.chunksMap.get(chunkId)?.push({building:b,matrix:m.compose(new THREE.Vector3(cx,H/2,-cz),new THREE.Quaternion(),new THREE.Vector3(W,H,D))})
            }else{
                this.buildingIndex.chunksMap.set(chunkId,[{building:b,matrix:m.compose(new THREE.Vector3(cx,H/2,-cz),new THREE.Quaternion(),new THREE.Vector3(W,H,D))}])
            }
        }
    }

    renderOutsideChunks(chunksMap:Map<string,chunkEntry[]>){
        const outsideMat=this.getMaterial('yes')
        for(const [chunkId,entries] of chunksMap ){
            const im=new THREE.InstancedMesh(this.outsideGeo,outsideMat,entries.length)
            entries.forEach((e,index)=>{
                im.setMatrixAt(index,e.matrix)
            })
            im.instanceMatrix.needsUpdate=true
            im.frustumCulled=true
            this.screen.add(im)
        }
    }
    rerenderChunk(chunkId:string){
        const entries=this.buildingIndex.chunksMap.get(chunkId)
        if(!entries){
            return
        }
        const outsideMat=this.getMaterial('yes')
        const im=new THREE.InstancedMesh(this.outsideGeo,outsideMat,entries.length)
        entries.forEach((e,index)=>{
            im.setMatrixAt(index,e.matrix)
        })
        im.instanceMatrix.needsUpdate=true
        im.frustumCulled=true
        this.screen.add(im)
    }

    renderCampus(campus:Building[]){
        const groups=new Map<THREE.Material,THREE.ExtrudeGeometry[]>()
         for(let b of campus){
            const shape=new THREE.Shape();
            const firstPoint=b.vertices[0]
            if(firstPoint){
                const first=geoToScene(firstPoint[0],firstPoint[1],this.allBuildingsCenter)
                shape.moveTo(first.x,first.z)
                for(let p of b.vertices.slice(1)){
                    const point=geoToScene(p[0],p[1],this.allBuildingsCenter)
                    shape.lineTo(point.x,point.z)
                }
                const geo=new THREE.ExtrudeGeometry(shape,{depth:getBuildingHeight(b.building)})
                geo.rotateX(-Math.PI/2)
                const mat=this.getMaterial(b.building)
                const currMesh=new THREE.Mesh(geo,mat)
                const aabb=new THREE.Box3().setFromObject(currMesh)
                this.buildingIndex.aabbArr.push({building:b,aabb})
                this.buildingIndex.buildingsMap.set(b.osmId,b)
                currMesh.dispose()
                groups.get(mat)?.push(geo)??groups.set(mat,[geo])
            }
            if(b.name&&b.name!='未命名'){
                let sumlon:number=0
                let sumlat:number=0
                for(let [lon,lat] of b.vertices){
                    sumlon+=lon
                    sumlat+=lat
                }
                const n=b.vertices.length
                const c=geoToScene(sumlon/n,sumlat/n,this.allBuildingsCenter)
                const h=getBuildingHeight(b.building)
                const div=document.createElement('div')
                div.textContent=b.name
                div.className='building-label'
                const label=new CSS2DObject(div)
                label.position.set(c.x,h+1,-c.z)
                label.userData={
                    minDist:500,
                    maxDist:1200
                }
                this.screen.add(label)
                this.labels.push(label)
            }
        }
        for(const [mat,geos] of groups){
                    const merged=mergeGeometries(geos)
                    const mesh=new THREE.Mesh(merged,mat)
                    this.screen.add(mesh)
                    geos.forEach(g=>g.dispose())
                }
    }
    updateLabelOpacity(camera: THREE.Camera) {
    for (const label of this.labels) {
        const dist = camera.position.distanceTo(label.position)
        if (dist < label.userData.minDist) {
            label.element.style.opacity = '1'
        } else if (dist > label.userData.maxDist) {
            label.element.style.opacity = '0'
        } else {
            label.element.style.opacity = String(
                1 - (dist - label.userData.minDist) / (label.userData.maxDist - label.userData.minDist)
            )
        }
    }
}
}