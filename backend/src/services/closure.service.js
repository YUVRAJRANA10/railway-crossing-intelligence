const CLOSURE_BUFFER_BEFORE = 10;
const CLEARANCE_BUFFER_AFTER = 2;

function calculateClosureWindow(crossing) {
  const expectedArrival =
    crossing?.scheduledArrival;

    if (!expectedArrival) {
        return null;
    }

    const arrivalTime =
        new Date(expectedArrival);

    if (isNaN(arrivalTime.getTime())) {
        return null;
    }

    const closureStart =
        new Date(
            arrivalTime.getTime() -
            CLOSURE_BUFFER_BEFORE * 60 * 1000
        );

    const closureEnd =
        new Date(
            arrivalTime.getTime() +
            CLEARANCE_BUFFER_AFTER * 60 * 1000
        );

    return {
        start: closureStart,
        end: closureEnd
    };
}

function mergeClosureWindows(windows) {
    if (!windows.length) {
        return [];
    }

    const sorted =
        [...windows].sort(
            (a, b) =>
                a.start.getTime() -
                b.start.getTime()
        );

    const merged = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {

        const current =
            merged[merged.length - 1];

        const next =
            sorted[i];

        if (
            next.start.getTime() <=
            current.end.getTime()
        ) {

            if (
                next.end.getTime() >
                current.end.getTime()
            ) {
                current.end = next.end;
            }

        } else {

            merged.push(next);
        }
    }

    return merged;
}

module.exports = {
    calculateClosureWindow,
    mergeClosureWindows
};