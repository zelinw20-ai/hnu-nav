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

export type FrameStats={
    calls:number,
    fps:number,
    triangles:number,
    points: number       // 点（树 InstancedMesh 走这里）
  lines: number        // 线（362 条 Line2 走这里）
  geometries: number   // 几何体个数（累计值）
  textures: number     // 纹理个数（累计值）
  loadTime: number    // 加时间（累计值）
}

export type chunkEntry={
    building:Building,
    matrix:THREE.Matrix4
}

export type BuildingIndex={
    aabbArr:{building:Building,aabb:THREE.Box3}[]
    buildingsMap:Map<string,Building>
    chunksMap:Map<string,chunkEntry[]>
}

export type water={
    vertices:[number,number][]
}