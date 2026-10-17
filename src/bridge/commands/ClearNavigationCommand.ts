
import type { Engine } from "@/engine/engine";


export class ClearNavigationCommand{
    constructor(){}
    execute(engine :Engine){
        engine.untintBuilding()
        engine.clearPath()
    }
}