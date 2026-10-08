import type { Building } from "@/engine/Type";
import { END_COLOR } from "@/bridge/domain";
import type { Engine } from "@/engine/engine";

export class MarkEndCommand{
    constructor(private building:Building|null ){}
    execute(engine :Engine){
        if(!this.building)return
        engine.highlightBuilding(null)
        engine.tintBuilding(this.building,END_COLOR)
    }
}