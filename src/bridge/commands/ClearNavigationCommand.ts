import type { Command } from "../Command";
import type { Building } from "@/engine/Type";
import { START_COLOR } from "@/bridge/domain";
import type { Engine } from "@/engine/engine";


export class ClearNavigationCommand{
    constructor(private startBuilding:Building|null ,private endBuilding:Building|null){}
    execute(engine :Engine){
        engine.untintBuilding(this.startBuilding)
        engine.untintBuilding(this.endBuilding)
        engine.clearPath()
    }
}