function createExecutionTracker() {

    let passed = 0;
    let failed = 0;
    let skipped = 0;

    return {
        recordPass: function() {
            passed++;
        },

        recordFailure: function() {
            failed++;
        },

        recordSkip: function() {
            skipped++;
        },

        getSummary: function() {
            return {
                passed,
                failed,
                skipped
            };
        }
    };
}

const tracker = createExecutionTracker();

tracker.recordPass();
tracker.recordPass();
tracker.recordFailure();
tracker.recordSkip();

console.log(tracker.getSummary());
