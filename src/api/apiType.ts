
export type BuildingDetail={
    id:number
    osmId:string
    name:string
    description:string
}

export type BuildingLonLatCenter=[
    averageLon:number,
    averageLat:number
]
export type structuredBuilding={
    osmId:string
    name:string
    lon?:number
    lat?:number
}
export type structuredRoute={
    from:structuredBuilding
    to:structuredBuilding
    via?:structuredBuilding[]
    path:number[][]
}

export type aiResponse={
    response:{
        reply:string,
        structured:{
            type:'none'|'building'|'route',
            building?:structuredBuilding,
            route?:structuredRoute,
        }
    }
}
