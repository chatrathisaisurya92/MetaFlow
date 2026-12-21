const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function executeScenario(scenario) {
    const results = [];
    for (const step of scenario.steps) {
        if (step.enabled === false) {
            results.push({ field: step.field, status: "Skipped" });
            continue;
        }
        await wait(100);
        const passed = step.action === "fill" ? Boolean(step.value?.trim()) : step.action === "verify" ? step.actual === step.expected : true;
        results.push({ field: step.field, status: passed ? "Passed" : "Failed" });
    }
    return { id: scenario.id, results };
}
const scenarios = [
    { id: "TC001", steps: [{ field: "Name", action: "fill", value: "Demo" }, { field: "Save", action: "click" }] },
    { id: "TC002", steps: [{ field: "Name", action: "fill", value: "" }] }
];
Promise.allSettled(scenarios.map(executeScenario)).then(results => console.dir(results, { depth: null }));
