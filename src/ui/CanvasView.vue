<template>
      <div class="chat-view" >
        <div class="chat-button" @click="isOpen=!isOpen">
          <el-icon><Pointer /></el-icon>
        </div>
        <ChatView :style="{transform:isOpen?'translateX(0)':'translateX(-200%)'}"
        @showBuilding="onShowBuilding"
        @showPath="onShowPath"
        ></ChatView>
      </div>
     <div class="canvas-wrapper">
      <SearchBar class="search-bar" @select="onSelectBuilding"></SearchBar> 
      <NavigationBar class="nav-bar" :startName="startBuilding?.name||'起点'" :endName="endBuilding?.name||'终点'" @reset="reset"></NavigationBar>
      <div id="container" @pointerdown="onCanvasClick" @pointermove="onPointMove" @pointerleave="onPointLeave"></div>
      <div ref="hudEl" class="hud"></div>
      </div>
    <BuildingDetailDialog v-model="dialogVisible"
     v-model:isObjectConfig="isObjectConfig"
     :buildingDetail="buildingDetail"
     :isSetStart="isSetStart"
     :isSetEnd="isSetEnd"
     :isReset="isReset"
     @setStart="setStart"
     @setEnd="setEnd"
     @reset="reset"
     ></BuildingDetailDialog>
</template>
<script setup lang="ts">
import {ref,onMounted,onUnmounted, reactive} from 'vue';
import type { Engine } from '../engine/engine.ts';
import { ResetViewCommand } from '../bridge/ResetViewCommand.ts';
import { Dispatcher } from '../bridge/Dispatcher.ts';
import { SelectBuildingCommand } from '@/bridge/commands/SelectBuildingCommand.ts';
import {getBuilding} from '@/api/buildingsApi.ts';
import type { Building } from '@/engine/Type.ts';
import BuildingDetailDialog from './BuildingDetailDialog.vue'
import type { BuildingDetail,structuredRoute,structuredBuilding } from '@/api/apiType.ts'
import { ElMessage } from 'element-plus'
import SearchBar from './SearchBar.vue'
import { MarkStartCommand} from '@/bridge/commands/MarkStartCommand.ts'
import { MarkEndCommand} from '@/bridge/commands/MarkEndCommand.ts'
import { ClearNavigationCommand} from '@/bridge/commands/ClearNavigationCommand.ts'
import { getBuildingCenterLonLat } from '@/bridge/domain.ts';
import { findPath } from '@/api/routeApi.ts';
import { DrawPathCommand } from '@/bridge/commands/DrawPathCommand.ts';
import NavigationBar from './NavigationBar.vue';
import ChatView from './chatView.vue';
import { Pointer } from '@element-plus/icons-vue'

let dialogVisible=ref(false)
let dispatcher:Dispatcher;
let engine:Engine|null;
let isSetStart=ref(false)
let isSetEnd=ref(false)
let isReset=ref(true)
const hudEl=ref<HTMLDivElement>()


const hoverBuilding=ref<Building|null>(null)
const isObjectConfig=ref(false)
const buildingDetail=ref<BuildingDetail|null>(null)
const startBuilding=ref<Building|null>(null)
const endBuilding=ref<Building|null>(null)
const currentBuilding=ref<Building|null>(null)
const startToEnd=reactive<{
  start:number[],
  end:number[]
}>({
  start:[],
  end:[]
})
const isOpen=ref(false)

onMounted( async()=>{
  const {Engine:EngineCtor}=await import('../engine/engine.ts')
  engine=new EngineCtor(document.getElementById('container') as HTMLDivElement,(s)=>{
    if(hudEl.value){
      hudEl.value.textContent =
        `FPS ${s.fps.toFixed(0)} | calls ${s.calls} | tris ${s.triangles} | lines ${s.lines} | geometries ${s.geometries} | textures ${s.textures} | loadTime ${s.loadTime.toFixed(2)}`
    }
  });
  dispatcher=new Dispatcher(engine);

})

async function onCanvasClick(e:MouseEvent){
  const building=engine?.pickBuilding(e.clientX,e.clientY)
  if(!building){
    return
  }
  currentBuilding.value=building
  dispatcher.execute(new SelectBuildingCommand(building))
  try{
    const res=await getBuilding(building?.osmId)
   dialogVisible.value=true
   isObjectConfig.value=true
   buildingDetail.value=res
  }
  catch(err:any){
    ElMessage.error(err.message);
  }
}

function onPointMove(e:PointerEvent){
  const b=engine?.pickBuilding(e.clientX,e.clientY)
  if(!b){
    return
  }
  if(b?.osmId!==hoverBuilding.value?.osmId){
    hoverBuilding.value=b;
    (e.target as HTMLElement) .style.cursor=b?'pointer':'default'
  }
}

function onPointLeave(){
  hoverBuilding.value=null
}

async function onSelectBuilding(osmId:string){
  const building=engine?.findBuildingByOsmId(osmId)
  if(!building){
    return
  }
  currentBuilding.value=building
  try{
    dispatcher.execute(new SelectBuildingCommand(building))
    const res=await getBuilding(osmId)
    dialogVisible.value=true
    isObjectConfig.value=true
    buildingDetail.value=res
  }
  catch(err:any){
    ElMessage.error(err.message);
  }
}

function setStart(){
  if(!currentBuilding.value){
    return
  }
  startBuilding.value=currentBuilding.value
  dispatcher.execute(new MarkStartCommand(currentBuilding.value))
  isSetStart.value=true
  resetView()
  
}

async function setEnd(){
  if(!currentBuilding.value){
    ElMessage.error('请先选择建筑')
    return
  }
  if(currentBuilding.value==startBuilding.value){
    ElMessage.error('起点不能与终点相同')
    return
  }
  
  endBuilding.value=currentBuilding.value
  isSetEnd.value=true
  dispatcher.execute(new MarkEndCommand(currentBuilding.value))
  startToEnd.start=getBuildingCenterLonLat(startBuilding.value as Building)
  startToEnd.end=getBuildingCenterLonLat(endBuilding.value as Building)
  console.log(startToEnd.start,startToEnd.end)
  const res=await findPath(startToEnd.start as number[],startToEnd.end as number[])
  console.log(res)
  if(!res.data.path||res.data.path.length===0){
    ElMessage.error('未找到路径')
    return
  }
  dispatcher.execute(new DrawPathCommand(res.data.path))
  isReset.value=false
  resetView()
  
}

function reset(){
  if(startBuilding.value==null||endBuilding.value==null){
    resetView()
    return
  }
  dispatcher.execute(new ClearNavigationCommand())
  startBuilding.value=null
  endBuilding.value=null
  currentBuilding.value=null
  startToEnd.start=[]
  startToEnd.end=[]
  isSetStart.value=false
  isSetEnd.value=false
  isReset.value=true
  resetView()
}



onUnmounted(()=>{
  console.log('dispose');
  engine?.dispose();
})

function resetView(){
  dispatcher.execute(new ResetViewCommand());
}

function onShowBuilding(building:structuredBuilding){
  const targetBuilding=engine?.findBuildingByOsmId(building.osmId)
  if(!targetBuilding){
    return
  }
  dispatcher.execute(new SelectBuildingCommand(targetBuilding))
}
function onShowPath(route:structuredRoute){
  console.log(route)
  if(!engine){
    return
  }
  dispatcher.execute(new MarkStartCommand(engine?.findBuildingByOsmId(route.from.osmId)))
  dispatcher.execute(new MarkEndCommand(engine?.findBuildingByOsmId(route.to.osmId)))
  dispatcher.execute(new DrawPathCommand(route.path))
}
</script>
<style scoped>
.chat-view{
  position: absolute;
  margin-top: 50px;
  margin-left: 20px;
  z-index: 10;
  transition: transform .3s ease;
}
.chat-button{
  position: fixed;
  left: 20px;
  top: 20px;
  
  z-index: 11;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 0 12px 48px rgba(20, 40, 60, 0.2);
  color: #3b6fb6;
  font-size: 22px;
  cursor: pointer;
  pointer-events: auto;   /* 恢复按钮可点击 */
  transition: background .15s ease, box-shadow .15s ease, transform .15s ease;
}
.chat-button:hover{
  background: rgba(255, 255, 255, 0.6);
  box-shadow: 0 12px 48px rgba(20, 40, 60, 0.28);
}
.chat-button:active{
  transform: scale(0.92);
}
#container{
  height: 700px;
  width: 100%;
  border: 1px solid #000;
  position: relative;
}
.canvas-wrapper{
  position: relative;
}
.search-bar{
  position: absolute;
  z-index: 10;
  top: 80px;

}
.nav-bar{
  position: absolute;
  z-index: 10;
  top: 25px;
}
.hud {
  position: absolute;
  top: 120px;              /* 避开 NavigationBar(25px) 和 SearchBar(80px) */
  left: 12px;
  z-index: 20;
  padding: 8px 12px;
  background: rgba(0, 0, 0, .65);
  color: #0f0;
  font: 12px/1.7 monospace;
  border-radius: 6px;
  pointer-events: none;    /* 不挡鼠标，楼栋还能点 */
}
</style>