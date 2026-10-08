<template>
     <button @click="resetView">重置视图</button>
     <div class="canvas-wrapper">
      <SearchBar class="search-bar" @select="onSelectBuilding"></SearchBar>
      <div id="container" @pointerdown="onCanvasClick" @pointermove="onPointMove" @pointerleave="onPointLeave"></div>
      </div>
    <BuildingDetailDialog v-model="dialogVisible"
     v-model:isObjectConfig="isObjectConfig"
     :buildingDetail="buildingDetail"
     @reset="resetView"
     ></BuildingDetailDialog>
</template>
<script setup lang="ts">
import {ref,onMounted,onUnmounted} from 'vue';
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

let dialogVisible=ref(false)
let dispatcher:Dispatcher;
let engine:Engine;

const hoverBuilding=ref<Building|null>(null)
const isObjectConfig=ref(false)
const buildingDetail=ref<BuildingDetail|null>(null)

onMounted( async()=>{
  engine=new Engine(document.getElementById('container') as HTMLDivElement);
  dispatcher=new Dispatcher(engine);

})

async function onCanvasClick(e:MouseEvent){
  const building=engine.pickBuilding(e.clientX,e.clientY)
  if(!building){
    return
  }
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
  top: 25px;

}

</style>