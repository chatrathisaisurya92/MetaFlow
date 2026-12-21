const screens = [
    "Login",
    "Customer",
    "Product",
    "Purchase Order",
    "Production Order"
];

let executedCount = 0;

for (const screen of screens) {

    console.log("Executing Screen:", screen);

    executedCount++;
}

console.log("-------------------------");
console.log("Total Screens:", screens.length);
console.log("Executed Screens:", executedCount);
