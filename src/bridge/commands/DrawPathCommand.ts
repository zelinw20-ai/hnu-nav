import type { Engine } from "@/engine/engine";
import type { Command } from "../Command";

export class DrawPathCommand implements Command{
    constructor(private path:number[][]){}
    execute(engine: Engine): void {
        engine.drawPath(this.path)
    }
}