<template>
     <button @click="resetView">重置视图</button>
    <div id="container" @click="onCanvasClick"></div>
</template>
<script setup lang="ts">
import { onMounted,onUnmounted } from 'vue';
import { Engine } from '../engine/engine.ts';
import { ResetViewCommand } from '../bridge/ResetViewCommand.ts';
import { Dispatcher } from '../bridge/Dispatcher.ts';
import { SelectBuildingCommand } from '@/bridge/commands/SelectBuildingCommand.ts';
import {getBuilding} from '@/api/buildingsApi.ts';

let dispatcher:Dispatcher;
let engine:Engine;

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
  const res=await getBuilding(building?.osmId)
  console.log(res)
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
</style>