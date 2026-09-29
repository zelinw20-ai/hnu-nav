import type { Engine } from "@/engine/engine";
import type { Command } from "./Command";

export class Dispatcher{
    private engine!:Engine;
    constructor(engine:Engine){
        this.engine=engine;
    }
    execute(cmd:Command){
        cmd.execute(this.engine);
    }
}