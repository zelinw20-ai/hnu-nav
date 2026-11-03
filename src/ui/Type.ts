export type MessageRole='user'|'assistant'

export type chatMessage={
    id:string,
    role:MessageRole,
    content:string
    status?:'thinking'
}
export type structuredBuilding={
    osmId:string
    name:string
    lon:number
    lat:number
}
export type structuredRoute={
    from:structuredBuilding
    to:structuredBuilding
    via?:structuredBuilding[]
    path:number[][]
}
export type callBack={
    onDelta:(content:string)=>void
    onStructured:(structured:{type:'building',building:structuredBuilding}|{type:'route',route:structuredRoute}|{type:'none'})=>void
    onError:(err:any)=>void
    onDone:()=>void
}