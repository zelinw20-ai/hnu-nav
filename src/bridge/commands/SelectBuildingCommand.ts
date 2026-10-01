import type { Command } from "../Command";
import type { Engine } from "@/engine/engine";
import type{Building} from "@/engine/dataClean";

export class SelectBuildingCommand implements Command{

    constructor(private building:Building|null ){}

    execute(engine :Engine){
        engine.selectBuilding(this.building );
    }
}
