
import type { Engine } from '../engine/engine';

export interface Command{
    execute(engine:Engine):void;
}