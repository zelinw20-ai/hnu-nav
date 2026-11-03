import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadRoads, loadWater, loadTrees, loadCampus,loadCell } from './dataClean';
import type {Building, BuildingIndex} from './Type';
import {getBuildingColor,} from './buildingStyle'
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { BloomRenderer } from './bloomRenderer';
import type { Tree } from './Type';
import { Timer } from 'three';
import type { Center } from '../engine/Type';
import type { FrameStats } from '../engine/Type';


import { buildingRenderer, } from './renderers/buildingRenderer';
import { roadRenderer } from './renderers/roadRenderer';
import { treeRenderer } from './renderers/treeRenderer';
import { waterRenderer } from './renderers/waterRenderer';
import { picker } from './interaction/picker';
import { highlightManager } from './interaction/highlightManager';
import { cameraController } from './navigation/cameraController';
import { pathRenderer } from './navigation/pathRenderer';
import { LazyLoad } from './lazyload/lazyLoad';



export class Engine{

    static CELL_SIZE:number=500

    el:HTMLDivElement;
    screen : THREE.Scene=new THREE.Scene();//场景
    camera : THREE.PerspectiveCamera;//相机
    renderer : THREE.WebGLRenderer=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer: true});//渲染器
    labelRenderer:CSS2DRenderer=new CSS2DRenderer();//2D渲染器
    
    ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),        // 4000×4000，盖住校园（±2000 范围）
    new THREE.MeshLambertMaterial({ color:0xd8d8c8 })  // 浅土色
  )//地面
    controls: OrbitControls;//轨道控制器
    dirLight = new THREE.DirectionalLight(0xfff0d8, 1.5)   // 白色，强度 1.5  平型光
    ambLight = new THREE.AmbientLight(0xccd8e8, 0.6)   // 强度 0.6，比平行光弱  环境光
    bloomRenderer:BloomRenderer;
    
    private disposed:boolean=false;
    private materialMap:Map<string,THREE.MeshLambertMaterial>=new Map()
    private timer:Timer=new Timer();//定时器
    private allBuildingsCenter:Center={ lon: 110.320480, lat: 20.054509 }
    private frameCount=0
    private fpsWindowStart=performance.now()
    private loadTime:number=0.0;
    private sceneReady = false
    private firstFrameMarked = false
    private buildingIndex:BuildingIndex
    private buildingRenderer:buildingRenderer
    private roadRenderer?:roadRenderer
    private treeRenderer?:treeRenderer
    private waterRenderer?:waterRenderer
    private pathRenderer:pathRenderer
    private picker:picker
    private highlightManager:highlightManager
    private cameraController:cameraController
    private lazyLoad:LazyLoad;
    private loadedCells=new Set<string>();
    private penddingCells=new Set<string>();
    private lastCheckout=new THREE.Vector3(Infinity,Infinity,Infinity)
    private readyQueue:Array<{id:string,buildings:Building[]}>=[]


    private getMaterial(building:string):THREE.MeshLambertMaterial{
        let m=this.materialMap.get(building)
        if(!m){
            m=new THREE.MeshLambertMaterial({color:getBuildingColor(building)})
            this.materialMap.set(building,m)
        }
        return m
    }

    resizeHandle=()=>{
        this.camera.aspect = this.el.clientWidth / this.el.clientHeight
        this.camera.updateProjectionMatrix()
        this.renderer.setSize(this.el.clientWidth, this.el.clientHeight)
        this.labelRenderer.setSize(this.el.clientWidth, this.el.clientHeight)
    }

    constructor(el:HTMLDivElement,private onFrame?:(stats:FrameStats)=>void){
        performance.mark('canvas-create')
        this.el=el;

        this.screen.background = new THREE.Color(0xffffff)   // 替换现在的 0xffffff
        this.screen.fog = new THREE.Fog(0xffffff, 3000, 7000)

        this.camera=new THREE.PerspectiveCamera(45 , this.el.clientWidth / this.el.clientHeight, 1 , 6000);
        this.camera.position.set(500, 1000, 500);
        this.camera.lookAt(0,0,0);
        
        
        this.renderer.setSize(this.el.clientWidth, this.el.clientHeight);
        this.bloomRenderer=new BloomRenderer(this.screen,this.camera,this.renderer);
        this.renderer.shadowMap.enabled = false //开启阴影
        this.labelRenderer.setSize(this.el.clientWidth, this.el.clientHeight);
        this.labelRenderer.domElement.style.position='absolute'
        this.labelRenderer.domElement.style.top='0'
        this.labelRenderer.domElement.style.pointerEvents='none'
        this.el.appendChild(this.labelRenderer.domElement)

        this.ground.rotation.x = -Math.PI / 2              // 平面默认竖着，转 90° 让它躺平
        this.ground.position.y = 0        
        this.ground.receiveShadow = true                  // 放在 y=0（楼底）
        this.screen.add(this.ground)

        this.controls=new OrbitControls(this.camera,this.renderer.domElement)
        this.controls.enableDamping=false ;
        this.controls.zoomToCursor = true
        this.controls.minDistance=20
        this.controls.maxDistance=6000
        this.controls.zoomSpeed=2
        //this.controls.addEventListener('change',this.render)
        

        this.dirLight.position.set(1500, 3000, 1500)
        this.dirLight.castShadow = true
        this.dirLight.shadow.camera.left = -1500
        this.dirLight.shadow.camera.right = 1500
        this.dirLight.shadow.camera.top = 1500
        this.dirLight.shadow.camera.bottom = -1500
        this.dirLight.shadow.camera.near = 10
        this.dirLight.shadow.camera.far = 10000
        this.dirLight.shadow.mapSize.set(4096, 4096)    

       

        this.screen.add(this.dirLight)
        this.screen.add(this.ambLight)

        this.renderer.info.autoReset = false

        this.buildingIndex={
            aabbArr:[],
            buildingsMap:new Map(),
            chunksMap:new Map()
        }
        this.buildingRenderer=new buildingRenderer(
            this.buildingIndex,
            this.allBuildingsCenter,
            this.getMaterial.bind(this),
            this.screen,
        )
        this.picker=new picker(
            this.buildingIndex,
            this.renderer,
            this.camera
        )
        this.highlightManager=new highlightManager(
            this.screen,
            this.getMaterial.bind(this),
            this.buildingRenderer.buildBuildingGeometry.bind(this.buildingRenderer),
            this.bloomRenderer
        )
        this.cameraController=new cameraController(
            this.camera,
            this.controls
        )
        this.pathRenderer=new pathRenderer(
            this.screen,
            this.allBuildingsCenter,
            this.el
        )

        
        
        this.renderer.setAnimationLoop(()=>{
            this.renderer.info.reset()
            this.timer.update()
            this.controls.update();
            const delta=this.timer.getDelta()
           
            this.cameraController.flyCycle(delta)
            this.highlightManager.highlightCycle()
            this.buildingRenderer.updateLabelOpacity(this.camera)
            this.bloomRenderer.render()
            this.labelRenderer.render(this.screen, this.camera)
            if (this.sceneReady && !this.firstFrameMarked) {
                performance.mark('scene-ready')
                this.loadTime=performance.measure('loadTime','canvas-create','scene-ready').duration
                this.firstFrameMarked = true

            }
            this.frameCount++
            const now=performance.now()
            const elapsed=now-this.fpsWindowStart
            if(elapsed>=500){
                const fps=(this.frameCount*1000)/elapsed
                this.onFrame?.({
                    fps,
                    calls: this.renderer.info.render.calls,
                    triangles: this.renderer.info.render.triangles,
                    points: this.renderer.info.render.points,
                    lines: this.renderer.info.render.lines,
                    geometries: this.renderer.info.memory.geometries,
                    textures: this.renderer.info.memory.textures,
                    loadTime: this.loadTime,
                })
                this.frameCount=0
                this.fpsWindowStart=now
            }
            if(this.camera.position.distanceTo(this.lastCheckout)>250){
                this.lastCheckout.copy(this.camera.position)
                this.loadCellInViewport()
            }
            this.nick()
        })

        window.addEventListener('resize',this.resizeHandle)
        this.el.appendChild(this.renderer.domElement);
        this.lazyLoad=new LazyLoad();

        this.buildingCampus();
        console.log("基线",this.renderer.info.memory)    
        
    }

    dispose(){
        this.disposed=true;
        this.bloomRenderer.dispose()
        this.renderer.setAnimationLoop(null)
        window.removeEventListener('resize',this.resizeHandle)
        this.controls.dispose()
        this.renderer.dispose()
        this.renderer.domElement.remove()
        this.labelRenderer.domElement.remove()
        this.screen.traverse(obj => {
        if (obj instanceof THREE.Mesh||obj instanceof THREE.Line) {
                obj.geometry.dispose()
                obj.material.dispose()
            }
        })
        this.renderer.forceContextLoss()
        performance.clearMarks()
        performance.clearMeasures()
        console.log("释放后",this.renderer.info.memory)
    }

    async buildingCampus(){
        performance.mark('startLoad')
        const campusbuildings= await loadCampus();
        performance.mark('endLoadBuildings')
        const roads=await loadRoads();
        const waters=await loadWater();
        const trees:Tree[]=await loadTrees();
        if(this.disposed){
            return
        }
        
        performance.mark('startRenderBuildings')
        this.buildingRenderer.renderCampus(campusbuildings)
        this.loadCellInViewport()
        performance.mark('endRenderBuildings')
        
        this.roadRenderer=new roadRenderer(roads,
            this.screen,
            this.allBuildingsCenter,
            this.el
        )
        this.roadRenderer.roadsRender()

        this.waterRenderer=new waterRenderer(this.screen,
            this.allBuildingsCenter,
            waters
        )
        this.waterRenderer.waterRender()

        this.treeRenderer=new treeRenderer(trees,
            this.allBuildingsCenter,
            this.screen
        )
        this.treeRenderer.treeRender()
       
        performance.mark('endLoad')
        this.sceneReady = true
    }

    pickBuilding(x:number,y:number){
        return this.picker.pickBuilding(x,y)
    }
    highlightBuilding(building:Building|null){
        this.highlightManager.highlightBuilding(building)
    }
    tintBuilding(b:Building,color:THREE.Color){
        this.highlightManager.tintBuilding(b,color)
    }
    untintBuilding(){
        this.highlightManager.untintBuilding()
    }
    findBuildingByOsmId(id:string):Building | null{
        return this.buildingIndex.buildingsMap.get(id)??null
    }
    flyTo(pos:THREE.Vector3,target:THREE.Vector3){
        this.cameraController.flyTo(pos,target)
    }
    resetView(){
        this.cameraController.resetView()
    }
    getViewState(){
        return this.cameraController.getViewState()
    }
    getCampusCenter(){
        return this.allBuildingsCenter
    }
    drawPath(path:number[][]){
        this.pathRenderer.drawPath(path)
    }
    clearPath(){
        this.pathRenderer.clearPath()
    }
    async loadCellInViewport(){
        const cells=this.lazyLoad.visibleCell(this.camera,1500)
        for(const id of cells){
            if(this.loadedCells.has(id)||this.penddingCells.has(id)){   
                continue
            }
            this.penddingCells.add(id)
            try{
                loadCell(id).then(buildings=>{
                    this.readyQueue.push({id,buildings})
                    if(this.disposed){
                        return 
                    }
                })
            }catch(e){
                console.warn(`[engine] ${id} load失败`, e)
            }
        }
    }
    nick(){
        const start=performance.now()
        while(this.readyQueue.length&&performance.now()-start<8){
            const {id,buildings}=this.readyQueue.shift()!
            try{
            this.buildingRenderer.buildChunks(buildings)
            this.buildingRenderer.rerenderChunk(id)
            this.loadedCells.add(id)   
            }catch(e){
                console.warn(`[engine] ${id} 加载失败`, e)
            }
            finally{
                this.penddingCells.delete(id)
            }
        }
    }
}
