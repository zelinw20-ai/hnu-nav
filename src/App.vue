

<template>
  <div>
    <button @click="show=!show">切换显示</button>
  </div>
  <CanvasView v-if="show"></CanvasView>
  
</template>
<script setup lang="ts">
import { ref } from 'vue';
import CanvasView from './ui/CanvasView.vue';

const show=ref(true);
</script>
