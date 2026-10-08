import type { Command } from "../Command";
import type { Building } from "@/engine/Type";
import { START_COLOR } from "@/bridge/domain";
import type { Engine } from "@/engine/engine";



export class MarkStartCommand implements Command{
    constructor(private building:Building|null ){}
    execute(engine :Engine){
        if(!this.building)return
        engine.highlightBuilding(null)
        engine.tintBuilding(this.building,START_COLOR)
    }
}