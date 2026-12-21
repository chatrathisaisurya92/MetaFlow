import { FillAction, ClickAction, DropdownAction, VerifyAction } from "./actions/handlers.js";
import { ExecutionEngine } from "./engine/execution-engine.js";

const engine = new ExecutionEngine({ fill: new FillAction(), click: new ClickAction(), dropdown: new DropdownAction(), verify: new VerifyAction() });
engine.run({
    id: "TC001", name: "Customer registration",
    steps: [{ id: "S01", field: "Customer Name", action: "fill", enabled: true, value: "Demo" },
        { id: "S02", field: "Save", action: "click", enabled: true },
        { id: "S03", field: "Status", action: "verify", enabled: true, expected: "Saved", actual: "Saved" }]
}).then(result => console.dir(result, { depth: null })).catch(error => { console.error(error); process.exitCode = 1; });
