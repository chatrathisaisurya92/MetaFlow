const results = [
    { screen: "Login", status: "Passed", duration: 5 },
    { screen: "Customer", status: "Failed", duration: 8 },
    { screen: "Product", status: "Passed", duration: 4 },
    { screen: "Order", status: "Failed", duration: 10 }
];

const screenNames = results.map(
    result => result.screen
);

const passedTests = results.filter(
    result => result.status === "Passed"
);

const failedTests = results.filter(
    result => result.status === "Failed"
);

const totalDuration = results.reduce(
    (total, result) => total + result.duration,
    0
);

const hasFailure = results.some(
    result => result.status === "Failed"
);

console.log("Screens:", screenNames);
console.log("Passed:", passedTests.length);
console.log("Failed:", failedTests.length);
console.log("Duration:", totalDuration, "seconds");
console.log("Has Failure:", hasFailure);
