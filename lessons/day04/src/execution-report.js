const results = [
    { screen: "Login", status: "Passed", duration: 5 },
    { screen: "Customer", status: "Failed", duration: 8 },
    { screen: "Product", status: "Passed", duration: 4 },
    { screen: "Order", status: "Failed", duration: 10 },
    { screen: "Inventory", status: "Skipped", duration: 0 }
];

function generateReport(results) {

    const summary = results.reduce(
        (report, result) => {

            report.total++;
            report.duration += result.duration;

            switch (result.status) {

                case "Passed":
                    report.passed++;
                    break;

                case "Failed":
                    report.failed++;
                    break;

                case "Skipped":
                    report.skipped++;
                    break;

                default:
                    throw new Error(
                        "Invalid status: " + result.status
                    );
            }

            return report;
        },
        {
            total: 0,
            passed: 0,
            failed: 0,
            skipped: 0,
            duration: 0
        }
    );

    const executed = summary.passed + summary.failed;

    const passRate = executed > 0
        ? (summary.passed / executed) * 100
        : 0;

    const rerunScreens = [
        ...new Set(
            results
                .filter(result => result.status === "Failed")
                .map(result => result.screen)
        )
    ];

    return {
        ...summary,
        executed,
        passRate: passRate.toFixed(2) + "%",
        rerunScreens
    };
}

const report = generateReport(results);

console.log("MetaFlow Execution Report");
console.log("-------------------------");

console.log(
    JSON.stringify(report, null, 2)
);
