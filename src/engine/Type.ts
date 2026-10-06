import * as THREE from 'three'

export type Building={
    vertices:[number,number][]
    building:string
    name:string
    osmId:string
}

export type Road={
    vertices:[number,number][]
    highway:string
}

export type Tree={
    lon:number,
    lat:number,
    treeTypeId:number
}

export type FlyState = null | {
  startPos: THREE.Vector3     // 相机起点（打断重飞时取当前值）
  endPos: THREE.Vector3       // 相机终点
  startTarget: THREE.Vector3  // controls.target 起点
  endTarget: THREE.Vector3    // controls.target 终点 = 建筑中心
  t: number                   // 归一化进度 0~1
  duration: number            // 秒（0.6~0.8）
}

export interface Center{
    lon:number
    lat:number
}