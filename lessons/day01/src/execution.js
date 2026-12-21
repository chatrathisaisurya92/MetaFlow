const screenName = "Login";

const expectedResult = "Dashboard";
const actualResult = "Dashboard";

let executionStatus;

console.log("Executing Screen:", screenName);

if (expectedResult === actualResult) {
    executionStatus = "Passed";
} else {
    executionStatus = "Failed";
}

console.log("Expected:", expectedResult);
console.log("Actual:", actualResult);
console.log("Result:", executionStatus);
