import type {BuildingDetail} from './Type.ts';
import request from './request.ts';

export function getBuilding(osmId:string):Promise<BuildingDetail>{
    return request.get(`/buildings/${osmId}`)
}
