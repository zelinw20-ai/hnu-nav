<template>
     <button @click="resetView">重置视图</button>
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
import { Engine } from '../engine/engine.ts';
import { ResetViewCommand } from '../bridge/ResetViewCommand.ts';
import { Dispatcher } from '../bridge/Dispatcher.ts';
import { SelectBuildingCommand } from '@/bridge/commands/SelectBuildingCommand.ts';
import {getBuilding} from '@/api/buildingsApi.ts';
import type { Building } from '@/engine/Type.ts';
import BuildingDetailDialog from './BuildingDetailDialog.vue'
import type { BuildingDetail } from '@/api/apiType.ts'
import { ElMessage } from 'element-plus'
import SearchBar from './SearchBar.vue'
import { MarkStartCommand} from '@/bridge/commands/MarkStartCommand.ts'
import { MarkEndCommand} from '@/bridge/commands/MarkEndCommand.ts'
import { ClearNavigationCommand} from '@/bridge/commands/ClearNavigationCommand.ts'
import { getBuildingCenterLonLat } from '@/bridge/domain.ts';
import { findPath } from '@/api/routeApi.ts';
import { DrawPathCommand } from '@/bridge/commands/DrawPathCommand.ts';
import NavigationBar from './NavigationBar.vue';

let dialogVisible=ref(false)
let dispatcher:Dispatcher;
let engine:Engine;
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

onMounted( async()=>{
  engine=new Engine(document.getElementById('container') as HTMLDivElement,(s)=>{
    if(hudEl.value){
      hudEl.value.textContent =
        `FPS ${s.fps.toFixed(0)} | calls ${s.calls} | tris ${s.triangles} | lines ${s.lines} | geometries ${s.geometries} | textures ${s.textures} | loadTime ${s.loadTime.toFixed(2)}`
    }
  });
  dispatcher=new Dispatcher(engine);

})

async function onCanvasClick(e:MouseEvent){
  const building=engine.pickBuilding(e.clientX,e.clientY)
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
  const b=engine.pickBuilding(e.clientX,e.clientY)
  if(b?.osmId!==hoverBuilding.value?.osmId){
    hoverBuilding.value=b;
    (e.target as HTMLElement) .style.cursor=b?'pointer':'default'
  }
}

function onPointLeave(){
  hoverBuilding.value=null
}

async function onSelectBuilding(osmId:string){
  const building=engine.findBuildingByOsmId(osmId)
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
  const res=await findPath(startToEnd.start as number[],startToEnd.end as number[])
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
  dispatcher.execute(new ClearNavigationCommand(startBuilding.value,endBuilding.value))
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
  engine.dispose();
})

function resetView(){
  dispatcher.execute(new ResetViewCommand());
}
</script>
<style scoped>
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