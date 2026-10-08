import type { BuildingLonLatCenter } from "./apiType.js";
import request from "./request.js";

export function findPath(start:BuildingLonLatCenter,end:BuildingLonLatCenter){
    return request.post('/route',{start,end})
}
