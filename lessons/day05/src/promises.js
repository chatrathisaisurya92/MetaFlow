function executeAction(action, success = true) {

    return new Promise((resolve, reject) => {

        console.log("Starting:", action);

        setTimeout(() => {

            if (success) {
                resolve(action + " Passed");
            } else {
                reject(new Error(action + " Failed"));
            }

        }, 1000);
    });
}

async function run() {

    try {

        const result1 = await executeAction(
            "Open Browser"
        );

        console.log(result1);

        const result2 = await executeAction(
            "Login",
            false
        );

        console.log(result2);

    } catch (error) {

        console.log("Error:", error.message);

    } finally {

        console.log("Execution Completed");
    }
}

run();
