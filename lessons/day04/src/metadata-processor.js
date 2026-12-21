const metadata = [
    {
        field: "Customer Name",
        action: "fill",
        enabled: true
    },
    {
        field: "Country",
        action: "dropdown",
        enabled: true
    },
    {
        field: "Phone",
        action: "fill",
        enabled: false
    },
    {
        field: "Customer ID",
        action: "verify",
        enabled: true
    },
    {
        field: "Save",
        action: "click",
        enabled: true
    }
];

const testData = {
    "Customer Name": "Demo Customer",
    "Country": "India",
    "Phone": "0000000000",
    "Customer ID": "CUST101"
};

function prepareSteps(metadata, testData) {

    return metadata
        .filter(step => step.enabled)
        .map(step => {

            const { field, action } = step;

            if (action === "click") {
                return { ...step };
            }

            if (action === "verify") {
                return {
                    ...step,
                    expected: testData[field]
                };
            }

            return {
                ...step,
                value: testData[field]
            };
        });
}

const executionSteps = prepareSteps(
    metadata,
    testData
);

console.log("Total Metadata:", metadata.length);
console.log("Prepared Steps:", executionSteps.length);

console.log(
    JSON.stringify(executionSteps, null, 2)
);
