console.log("1. Script Started");

setTimeout(() => {
    console.log("2. Timer Completed");
}, 0);

Promise.resolve().then(() => {
    console.log("3. Promise Completed");
});

async function execute() {

    console.log("4. Async Started");

    await Promise.resolve();

    console.log("5. Async Resumed");
}

execute();

console.log("6. Script Completed");
