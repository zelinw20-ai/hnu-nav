<template>
    <div class="nav-bar">
        <div class="start">
            <div class="dot-start"></div>
            <span>{{startName}}</span>
        </div>
        <div class="end">
            <div class="dot-end"></div>
            <span>{{endName}}</span>
        </div>
        <el-button class="reset-btn" @click="reset">重置</el-button>
    </div>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { Dispatcher } from '@/bridge/Dispatcher'

const props=defineProps({
    startName:{
        type:String,
        default:'起点'
    },
    endName:{
        type:String,
        default:'终点'
    }
})
const emit=defineEmits(['reset'])
function reset(){
    emit('reset')
}
</script>
<style scoped>
.nav-bar {
  position: absolute;
  top: 25px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(10px) saturate(180%);
  -webkit-backdrop-filter: blur(10px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 16px;          /* 卡片圆角 16px（不是弹窗 20px） */
  box-shadow: 0 8px 32px rgba(20, 40, 60, 0.15);
  color: #16242F;
  font-size: 14px;
  .reset-btn {
    height: 32px;
    border-radius: 999px;
    color: #000;
    --el-button-text-color: #000;
    --el-button-hover-text-color: #000;
    --el-button-active-text-color: #000;
    --el-button-bg-color: rgba(255, 255, 255, 0.5);
    --el-button-hover-bg-color: rgba(255, 255, 255, 0.7);
    --el-button-active-bg-color: rgba(255, 255, 255, 0.6);
    --el-button-border-color: rgba(255, 255, 255, 0.6);
    --el-button-hover-border-color: rgba(255, 255, 255, 0.85);
    --el-button-active-border-color: rgba(255, 255, 255, 0.7);
  }
}
.dot-start { width: 10px; height: 10px; border-radius: 50%; background: #4caf50; }
.dot-end   { width: 10px; height: 10px; border-radius: 50%; background: #f44336; }
.start{
  display: flex;
  align-items: center;
  gap: 4px;
}
.end{
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>