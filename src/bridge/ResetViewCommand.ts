import type { Engine } from "@/engine/engine";
import type { Command } from "./Command";

export class ResetViewCommand implements Command{
    execute(engine :Engine){
        engine.resetView();
    }
    
}