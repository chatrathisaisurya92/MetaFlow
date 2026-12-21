const screenName = "Customer Registration";

const steps = [
    {
        action: "fill",
        field: "Customer Name",
        value: "Demo Customer",
        enabled: true
    },
    {
        action: "dropdown",
        field: "Country",
        value: "India",
        enabled: true
    },
    {
        action: "fill",
        field: "Phone Number",
        value: "9999999999",
        enabled: false
    },
    {
        action: "click",
        field: "Save",
        enabled: true
    },
    {
        action: "verify",
        field: "Success Message",
        expected: "Customer Saved",
        actual: "Customer Saved",
        enabled: true
    }
];

let passed = 0;
let failed = 0;
let skipped = 0;

console.log("MetaFlow Execution Engine");
console.log("Screen:", screenName);
console.log("-------------------------");

for (const step of steps) {

    if (!step.enabled) {
        console.log("SKIPPED:", step.field);
        skipped++;
        continue;
    }

    switch (step.action) {

        case "fill":
            console.log(
                "SIMULATED FILL:",
                step.field,
                step.value
            );
            passed++;
            break;

        case "dropdown":
            console.log(
                "SIMULATED SELECT:",
                step.field,
                step.value
            );
            passed++;
            break;

        case "click":
            console.log(
                "SIMULATED CLICK:",
                step.field
            );
            passed++;
            break;

        case "verify":
            if (step.expected === step.actual) {
                console.log("PASSED:", step.field);
                passed++;
            } else {
                console.log("FAILED:", step.field);
                failed++;
            }
            break;

        default:
            console.log(
                "UNSUPPORTED ACTION:",
                step.action
            );
            failed++;
    }
}

console.log("-------------------------");
console.log("Total Steps:", steps.length);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("Skipped:", skipped);

if (failed > 0) {
    console.log("Overall Status: Failed");
} else if (passed === 0) {
    console.log("Overall Status: Skipped");
} else {
    console.log("Overall Status: Passed");
}
