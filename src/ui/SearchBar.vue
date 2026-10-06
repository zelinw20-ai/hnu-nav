<template>
    <div class="search-box">
        <el-select  
            class="search-select"
            filterable 
            placeholder="请输入搜索内容"
            v-model="searchId"
            remote
            :remote-method="inputSearch"
            @change="selectBuilding"
            :suffix-icon="Search"
            >
            <el-option v-for="item in selectList" 
            :key="item.osmId" 
            :value="item.osmId" 
            :label="item.name" 
            class="search-option"
            >{{ item.name }}</el-option>
        </el-select>
        <el-icon class="search-icon">
            <Search />
        </el-icon>
    </div>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import {searchBuildings} from '@/api/buildingsApi'
import type { BuildingDetail } from '@/api/apiType'

let timer:any=null
let searchId=ref('')
let selectList=ref<BuildingDetail[]>([])
const emit=defineEmits(['select'])
 
 function inputSearch(value:string){
    if(timer){
        clearTimeout(timer)
    }
    timer=setTimeout(async ()=>{
        const res=await searchBuildings(value)
        selectList.value=res
    },300)
}

 function selectBuilding(){
    if(searchId.value){
        emit('select',searchId.value)
    }
}



</script>
<style scoped>
    .search-box{
        position: absolute;
        top: 25px;
        left: 50%;
        transform: translateX(-50%);
        width: 300px;
    }
    .search-select:deep(.el-select__wrapper){
        background: rgba(255, 255, 255, 0.35);
        backdrop-filter: blur(24px) saturate(180%);
        -webkit-backdrop-filter: blur(24px) saturate(180%); /* Safari 必须 */
        border: 1px solid rgba(255, 255, 255, 0.6);          /* 玻璃边缘高光 */
         border-radius: 20px;
         box-shadow: 0 12px 48px rgba(20, 40, 60, 0.2);
         height: 40px;
         line-height: 40px;
    }
    .search-option{
        background: transparent;
    }
    .search-icon{
        position: absolute;
        width: 40px;
        height: 40px;
        line-height: 40px;     /* 玻璃边缘高光 */
    }
</style>
