const action = "dropdown";
const field = "Country";
const value = "India";

switch (action) {
    case "fill":
        console.log("Filling:", field, value);
        break;

    case "click":
        console.log("Clicking:", field);
        break;

    case "dropdown":
        console.log("Selecting:", field, value);
        break;

    case "verify":
        console.log("Verifying:", field);
        break;

    default:
        console.log("Unsupported action:", action);
}
