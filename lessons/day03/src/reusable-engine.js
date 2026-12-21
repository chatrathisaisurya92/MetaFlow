// Reusable action handlers

function fillField(field, value) {

    if (typeof value !== "string" ||
        value.trim() === "") {
        console.log("Invalid value:", field);
        return "Failed";
    }

    console.log("SIMULATED FILL:", field, value);

    return "Passed";
}

function clickField(field) {
    console.log("SIMULATED CLICK:", field);
    return "Passed";
}

function selectField(field, value) {

    if (typeof value !== "string" ||
        value.trim() === "") {
        console.log("Missing selection:", field);
        return "Failed";
    }

    console.log("SIMULATED SELECT:", field, value);

    return "Passed";
}

function verifyField(field, expected, actual) {

    if (expected === undefined ||
        actual === undefined) {
        console.log("Missing verification data:", field);
        return "Failed";
    }

    const status = expected === actual
        ? "Passed"
        : "Failed";

    console.log("VERIFY:", field, status);

    return status;
}

// Execution tracker

function createExecutionTracker() {

    let passed = 0;
    let failed = 0;
    let skipped = 0;

    return {
        record: function(status) {

            if (status === "Passed") {
                passed++;
            } else if (status === "Skipped") {
                skipped++;
            } else {
                failed++;
            }
        },

        getSummary: function() {
            return {
                passed,
                failed,
                skipped
            };
        }
    };
}

// Action dispatcher

function executeAction(step) {

    if (!step.enabled) {
        console.log("SKIPPED:", step.field);
        return "Skipped";
    }

    switch (step.action) {

        case "fill":
            return fillField(
                step.field,
                step.value
            );

        case "click":
            return clickField(step.field);

        case "dropdown":
            return selectField(
                step.field,
                step.value
            );

        case "verify":
            return verifyField(
                step.field,
                step.expected,
                step.actual
            );

        default:
            console.log(
                "Unsupported action:",
                step.action
            );

            return "Failed";
    }
}

// Main execution function

function executeScreen(screenName, steps) {

    const tracker = createExecutionTracker();

    console.log("\nExecuting Screen:", screenName);

    for (const step of steps) {

        const status = executeAction(step);

        tracker.record(status);
    }

    const summary = tracker.getSummary();

    console.log("Execution Summary:", summary);

    if (summary.failed > 0) {
        console.log("Overall Status: Failed");
    } else if (summary.passed === 0) {
        console.log("Overall Status: Skipped");
    } else {
        console.log("Overall Status: Passed");
    }

    return summary;
}

// Independent demo metadata

const customerSteps = [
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
        field: "Phone",
        value: "",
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

const loginSteps = [
    {
        action: "fill",
        field: "Username",
        value: "demo_user",
        enabled: true
    },
    {
        action: "click",
        field: "Login",
        enabled: true
    },
    {
        action: "verify",
        field: "Page Title",
        expected: "Dashboard",
        actual: "Error Page",
        enabled: true
    }
];

// Start execution

executeScreen(
    "Customer Registration",
    customerSteps
);

executeScreen(
    "Login",
    loginSteps
);
