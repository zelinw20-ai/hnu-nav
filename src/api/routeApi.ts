import type { BuildingLonLatCenter } from "./apiType.js";
import request from "./request.js";

export function findPath(start:number[],end:number[],via?:Array<number[]>){
    return request.post('/route',{start,end,via})
}
