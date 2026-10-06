import type { Command } from "../Command";
import type { Engine } from "@/engine/engine";
import type{Building} from "@/engine/Type";
import { getBuildingCenter,getFlightEndpoint } from "@/bridge/domain";
export class SelectBuildingCommand implements Command{

    constructor(private building:Building|null ){}

    execute(engine :Engine){
        if(!this.building)return
        const center=getBuildingCenter(this.building!,engine.getCampusCenter())
        const view = engine.getViewState()
        const end=getFlightEndpoint(center,view.cameraPos,view.target,250)
        engine.highlightBuilding(this.building );
        engine.flyTo(end.pos,end.target)
    }
}
