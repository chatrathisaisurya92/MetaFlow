const screenName = "Production Order";
const screenId = 101;
const browser = "Chromium";
const environment = "QA";

let executionStatus = "Pending";

console.log("Screen Name:", screenName);
console.log("Screen ID:", screenId);
console.log("Browser:", browser);
console.log("Environment:", environment);

console.log("Status:", executionStatus);

executionStatus = "Running";
console.log("Status:", executionStatus);

executionStatus = "Passed";
console.log("Status:", executionStatus);
