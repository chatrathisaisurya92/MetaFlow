const totalTests = 100;
const passedTests = 85;
const failedTests = 15;

const passPercentage =
    totalTests > 0
        ? (passedTests / totalTests) * 100
        : 0;

console.log("Automation Execution Report");
console.log("---------------------------");

console.log("Total Tests:", totalTests);
console.log("Passed Tests:", passedTests);
console.log("Failed Tests:", failedTests);

console.log("Pass Percentage:",
    passPercentage.toFixed(2) + "%");

if (passedTests + failedTests !== totalTests) {
    console.log("Invalid test counts");
} else if (failedTests === 0) {
    console.log("Overall Status: Passed");
} else {
    console.log("Overall Status: Failed");
}
