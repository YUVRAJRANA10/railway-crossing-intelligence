const STATION = "LLU";

function isTrainCancelled(trainData) {
    return trainData.status === "cancelled";
}

function getCrossingFromRoute(trainData) {
    return trainData.route?.find(
        station => station.stationCode === STATION
    );
}

function getCrossingRelation(trainData, crossing) {

    const currentSequence =
        trainData.currentLocation?.sequence;

    const crossingSequence =
        crossing?.sequence;

    if (
        currentSequence == null ||
        crossingSequence == null
    ) {
        return "unknown";
    }

    if (currentSequence < crossingSequence) {
        return "upcoming";
    }

    if (currentSequence === crossingSequence) {
        return "at_crossing";
    }

    return "passed";
}

function analyzeTrainForCrossing(trainData) {

    if (isTrainCancelled(trainData)) {
        return {
            affectsCrossing: false,
            reason: "cancelled"
        };
    }

    const crossing = getCrossingFromRoute(trainData);

    if (!crossing) {
        return {
            affectsCrossing: false,
            reason: "crossing_not_in_route"
        };
    }

    const relation =
        getCrossingRelation(
            trainData,
            crossing
        );

 if (relation !== "upcoming") {
    return {
        affectsCrossing: false,
        reason: relation,
        relation,
        crossing
    };
}

    if (crossing.status !== "upcoming") {
        return {
            affectsCrossing: false,
            reason: "crossing_not_upcoming",
            crossing
        };
    }

    return {
        affectsCrossing: true,
        reason: "upcoming_train",
        crossing,
        relation
    };
}

module.exports = {
    analyzeTrainForCrossing
};