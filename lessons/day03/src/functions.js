function executeScreen(screenName) {
    console.log("Executing:", screenName);
}

function validateResult(expected, actual) {
    return expected === actual
        ? "Passed"
        : "Failed";
}

function calculatePassPercentage(passed, total) {
    if (total === 0) {
        return 0;
    }

    return (passed / total) * 100;
}

executeScreen("Login");
executeScreen("Customer Registration");

const result = validateResult(
    "Success",
    "Success"
);

console.log("Result:", result);

const percentage = calculatePassPercentage(
    85,
    100
);

console.log("Pass Percentage:", percentage + "%");
