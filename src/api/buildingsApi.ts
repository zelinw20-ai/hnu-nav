import type {BuildingDetail} from './apiType.ts';
import request from './request.ts';

export function getBuilding(osmId:string):Promise<BuildingDetail>{
    return request.get(`/buildings/${osmId}`)
}

export function searchBuildings(query:string):Promise<BuildingDetail[]>{
    return request.get(`/buildings/search`,{params:{query}})
}
