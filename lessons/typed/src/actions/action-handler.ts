import type { TestStep } from "../models/types.js";

export interface ActionHandler {

    execute(step: TestStep): Promise<void>;

}
