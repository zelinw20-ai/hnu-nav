<template >
    <el-dialog v-model="visible"
    v-model:isObjectConfig="isObjectConfig"
    class="glass-dialog"
    width="420px"
    align-center
    modal-class="glass-modal"
    :transition="transitionConfig"
    >
    <template #header>
      <div class="glass-header">
        <span class="glass-dot"></span>
        <span class="glass-title">{{ buildingDetail?.name || '无名称' }}</span>
      </div>
    </template>
    <div class="glass-content">
      <p class="glass-desc">{{ buildingDetail?.description || '该建筑暂无简介，待后续补充。' }}</p>
    </div>
    <template #footer>
      <div class="glass-footer">
        <el-button v-if="!isSetStart" type="primary" @click="setStart">设置为起点</el-button>
        <el-button v-if="!isSetEnd" type="primary" @click="setEnd">设置为终点</el-button>
        <el-button v-if="isSetEnd&&isSetStart" type="primary" @click="reset">重置</el-button>
      </div>
    </template>
    </el-dialog>
</template>
<script setup lang="ts">
import { ref,computed } from 'vue'
import type { DialogTransition } from 'element-plus';
import type{BuildingDetail} from '@/api/apiType'
const props=defineProps<{
    buildingDetail:BuildingDetail|null
}>()
const isObjectConfig = defineModel<boolean>('isObjectConfig',{default:false})
const visible=defineModel<boolean>({default:false})
const isSetStart=ref(false)
const isSetEnd=ref(false)
const emit=defineEmits(['setStart','setEnd','reset'])

const transitionConfig = computed<DialogTransition | undefined>(() => {
  if (isObjectConfig.value) {
    return {
      name: 'dialog-custom-object',
      appear: true,
      mode: 'out-in',
      duration: 500,
    }
  }
})

function setStart(){
  isSetStart.value=true
  visible.value=false
  emit('setStart')
}

function setEnd(){
  isSetEnd.value=true
  visible.value=false
  emit('setEnd')
}

function reset(){
  isSetStart.value=false
  isSetEnd.value=false
  visible.value=false
  emit('reset')
}






</script>
<style scoped>
.glass-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.glass-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #3b6fb6;
}

.glass-title {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #16242f;
}

.glass-content {
  padding: 4px 0;
}

.glass-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.8;
  color: #33485c;
}
</style>
<style>


/* 弹窗玻璃（.el-dialog teleport 到 body，scoped 失效，必须放非 scoped 块） */
.glass-dialog {
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 20px;
  box-shadow: 0 12px 48px rgba(20, 40, 60, 0.2);
  padding: 24px 28px;
}

.glass-dialog .el-dialog__header {
  padding: 0 0 12px;
  margin-right: 0;
}

.glass-dialog .el-dialog__body {
  padding: 0;
}

/* 遮罩轻玻璃 */
.glass-modal {
  background: rgba(20, 30, 45, 0.18);
  backdrop-filter: blur(0.3px);
  -webkit-backdrop-filter: blur(5px);
}


/* Object Configuration Animation */
.dialog-custom-object-enter-active,
.dialog-custom-object-leave-active,
.dialog-custom-object-enter-active .el-dialog,
.dialog-custom-object-leave-active .el-dialog {
  transition: all 0.5s cubic-bezier(0.25, 0.8, 0.25, 1);
}

.dialog-custom-object-enter-from,
.dialog-custom-object-leave-to {
  opacity: 0;
}

.dialog-custom-object-enter-from .el-dialog,
.dialog-custom-object-leave-to .el-dialog {
  transform: rotate(180deg) scale(0.5);
  opacity: 0;
}
</style>