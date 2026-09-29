// 建筑样式
const BUILDING_COLORS: Record<string, number> = {
      university: 0xe8e0d0,
      dormitory: 0xc8d8e8,
      library: 0xe8d890,
      hospital: 0xe8c8c8,
      residential: 0xd8c8b8,
      commercial: 0xe8d0b8,
      school: 0xe0e0c8,
  }

  const BUILDING_HEIGHTS: Record<string, number> = {
      library: 40,
      university: 30,
      hospital: 30,
      dormitory: 20,
      residential: 20,
      apartments: 20,
      commercial: 15,
      house: 15,
      school: 25,
      gatehouse: 8,
  }

  export function getBuildingColor(building: string): number {
      return BUILDING_COLORS[building] ?? 0xdadada
  }

  export function getBuildingHeight(building: string): number {
      return BUILDING_HEIGHTS[building] ?? 15
  }