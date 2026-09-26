// ---------------------------------------------------------------------------------------------------------

require("dotenv").config();

const axios = require("axios");

const API_KEY = process.env.RAILRADAR_API_KEY;

if (!API_KEY) {
    console.error("❌ RAILRADAR_API_KEY is missing from .env");
    process.exit(1);
}

const STATION = "LLU";
const HOURS_AHEAD = 2;

// Temporary assumptions for Gate 110
const CLOSURE_BUFFER_BEFORE = 10;
const CLEARANCE_BUFFER_AFTER = 2;


/* =====================================================
   CREATE A GATE CLOSURE WINDOW
   ===================================================== */

function createClosureWindow(arrivalTime) {

    const start = new Date(
        arrivalTime.getTime() -
        CLOSURE_BUFFER_BEFORE * 60 * 1000
    );

    const end = new Date(
        arrivalTime.getTime() +
        CLEARANCE_BUFFER_AFTER * 60 * 1000
    );

    return {
        start,
        end
    };
}


/* =====================================================
   MERGE OVERLAPPING CLOSURE WINDOWS
   ===================================================== */

function mergeClosureWindows(windows) {

    if (windows.length === 0) {
        return [];
    }

    // Earliest closure first
    windows.sort(
        (a, b) =>
            a.start.getTime() -
            b.start.getTime()
    );

    const merged = [];

    for (const current of windows) {

        // First window
        if (merged.length === 0) {

            merged.push({
                start: current.start,
                end: current.end,
                trains: [...current.trains]
            });

            continue;
        }

        const previous =
            merged[merged.length - 1];

        /*
         * OVERLAP CONDITION
         *
         * Previous: 12:35 -> 12:47
         * Current:  12:42 -> 12:54
         *
         * 12:42 <= 12:47
         *
         * Therefore the gate does not reopen
         * between the two trains.
         */

        if (
            current.start.getTime() <=
            previous.end.getTime()
        ) {

            // Keep the later closing time
            if (
                current.end.getTime() >
                previous.end.getTime()
            ) {

                previous.end =
                    current.end;
            }

            // Both trains belong to same
            // continuous closure block
            previous.trains.push(
                ...current.trains
            );

        } else {

            // Separate closure block
            merged.push({
                start: current.start,
                end: current.end,
                trains: [...current.trains]
            });
        }
    }

    return merged;
}


/* =====================================================
   PRINT CROSSING TIMELINE
   ===================================================== */

function printCrossingTimeline(windows) {

    console.log("\n================================");
    console.log("CROSSING CLOSURE TIMELINE");
    console.log("================================");

    console.log(
        `Assumption: Gate closes ${CLOSURE_BUFFER_BEFORE} min before train arrival`
    );

    console.log(
        `Assumption: Gate opens ${CLEARANCE_BUFFER_AFTER} min after train arrival`
    );


    if (windows.length === 0) {

        console.log(
            "\nNo upcoming trains affecting LLU."
        );

        return;
    }


    const merged =
        mergeClosureWindows(windows);


    console.log(
        `\nFound ${merged.length} closure block(s):\n`
    );


    for (let i = 0; i < merged.length; i++) {

        const block = merged[i];


        console.log(
            `BLOCK ${i + 1}`
        );


        console.log(
            `🔴 Gate closed: ${block.start.toLocaleTimeString(
                "en-IN",
                {
                    hour: "2-digit",
                    minute: "2-digit"
                }
            )} → ${block.end.toLocaleTimeString(
                "en-IN",
                {
                    hour: "2-digit",
                    minute: "2-digit"
                }
            )}`
        );


        console.log(
            `   Trains: ${block.trains.length}`
        );


        for (const train of block.trains) {

            console.log(
                `   → ${train.number} - ${train.name}`
            );

            console.log(
                `      Expected LLU arrival: ${train.arrival.toLocaleTimeString(
                    "en-IN",
                    {
                        hour: "2-digit",
                        minute: "2-digit"
                    }
                )}`
            );
        }


        const durationMinutes =
            Math.round(
                (
                    block.end.getTime() -
                    block.start.getTime()
                ) / 60000
            );


        console.log(
            `   Total closure: ${durationMinutes} min`
        );


        if (block.trains.length > 1) {

            console.log(
                `   🔴 Continuous closure: ${block.trains.length} trains overlap`
            );

        } else {

            console.log(
                `   🟡 Single-train closure`
            );
        }


        console.log();
    }
}


/* =====================================================
   GET LIVE STATION BOARD
   ===================================================== */

async function getLiveStationBoard() {

    try {

        const response = await axios.get(
            `https://api.railradar.in/v1/stations/${STATION}/live`,
            {
                params: {
                    hours: HOURS_AHEAD,
                    includeIntermediate: true
                },

                headers: {
                    Authorization: `Bearer ${API_KEY}`
                }
            }
        );


        const data = response.data.data;


        console.log("\n================================");
        console.log("LIVE TRAINS AT LALRU");
        console.log("================================");


        console.log(
            `Station: ${data.station.name} (${data.station.code})`
        );


        console.log(
            `Window: ${data.window.from} → ${data.window.to}`
        );


        console.log(
            `Found ${data.trains.length} live trains`
        );


        for (const item of data.trains) {

            const train =
                item.train;

            const stop =
                item.stop;

            const live =
                item.live;


            console.log(
                `\n${train.number} - ${train.name}`
            );


            console.log(
                `Type: ${train.type}`
            );


            console.log(
                `Stop sequence: ${stop.sequence}`
            );


            console.log(
                `Arrival: ${stop.arrival ?? "N/A"}`
            );


            console.log(
                `Departure: ${stop.departure ?? "N/A"}`
            );


            console.log(
                `Stop type: ${stop.stopType ?? "N/A"}`
            );


            console.log(
                `Live status: ${live?.type ?? "N/A"}`
            );


            console.log(
                `Expected arrival/departure: ${
                    live?.expectedArrivalTime ??
                    live?.expectedDepartureTime ??
                    "N/A"
                }`
            );


            console.log(
                `Delay: ${live?.delayMinutes ?? "N/A"} min`
            );
        }


        await getDetailedLiveData(data.trains);


    } catch (error) {

        if (error.response) {

            console.error(
                "❌ API Error:",
                error.response.status
            );

            console.error(
                error.response.data
            );

        } else {

            console.error(
                "❌ Request Error:",
                error.message
            );
        }
    }
}


/* =====================================================
   GET DETAILED LIVE DATA
   ===================================================== */

async function getDetailedLiveData(trains) {

    console.log("\n================================");
    console.log("DETAILED LIVE STATUS");
    console.log("================================");


    // Store closure windows for trains that
    // can actually affect the crossing.
    const closureWindows = [];


    for (const item of trains) {

        const trainNumber =
            item.train.number;


        try {

            const response = await axios.get(
                `https://api.railradar.in/v1/trains/${trainNumber}/live`,
                {
                    params: {
                        authoritative: true
                    },

                    headers: {
                        Authorization: `Bearer ${API_KEY}`
                    }
                }
            );


            const data =
                response.data.data;


            const expectedArrival =
                item.live?.expectedArrivalTime;


            console.log(
                `\n${data.trainNumber} - ${data.trainName}`
            );


            /* -----------------------------------------
               CANCELLATION
               ----------------------------------------- */

            if (data.status === "cancelled") {

                console.log(
                    "❌ CANCELLED — will not affect crossing"
                );

                continue;
            }


            console.log(
                `Status: ${data.status}`
            );


            console.log(
                `Live: ${data.isLive}`
            );


            console.log(
                `Last updated: ${data.lastUpdatedAt ?? "N/A"}`
            );


            /* -----------------------------------------
               CURRENT LOCATION
               ----------------------------------------- */

            if (data.currentLocation) {

                console.log(
                    `Current station: ${
                        data.currentLocation.stationName ??
                        data.currentLocation.stationCode ??
                        "N/A"
                    }`
                );


                console.log(
                    `Current sequence: ${
                        data.currentLocation.sequence ??
                        "N/A"
                    }`
                );


                const coordinates =
                    data.currentLocation.coordinates;


                if (coordinates) {

                    console.log(
                        `Latitude: ${coordinates.lat}`
                    );


                    console.log(
                        `Longitude: ${coordinates.lng}`
                    );

                } else {

                    console.log(
                        "Coordinates: Not available"
                    );
                }


                console.log(
                    `Delay: ${
                        data.currentLocation.delayMinutes ??
                        data.delayMinutes ??
                        "N/A"
                    } min`
                );


                console.log(
                    `Position source: ${
                        data.currentLocation.positionSource ??
                        "N/A"
                    }`
                );


                console.log(
                    `Actual position: ${
                        data.currentLocation.isActualPosition ??
                        "N/A"
                    }`
                );
            }


            /* -----------------------------------------
               FIND LLU IN ROUTE
               ----------------------------------------- */

            const llu =
                data.route?.find(
                    station =>
                        station.stationCode === STATION
                );


            if (!llu) {

                console.log(
                    "LLU not found in this train's route"
                );

                continue;
            }


            console.log("\n--- LLU INFORMATION ---");


            console.log(
                `LLU status: ${llu.status ?? "N/A"}`
            );


            console.log(
                `LLU scheduled arrival: ${
                    llu.scheduledArrival ??
                    "N/A"
                }`
            );


            console.log(
                `LLU actual arrival: ${
                    llu.actualArrival ??
                    "N/A"
                }`
            );


            console.log(
                `LLU arrival delay: ${
                    llu.delayArrival ??
                    "N/A"
                } min`
            );


            console.log(
                `LLU scheduled departure: ${
                    llu.scheduledDeparture ??
                    "N/A"
                }`
            );


            console.log(
                `LLU actual departure: ${
                    llu.actualDeparture ??
                    "N/A"
                }`
            );


            console.log(
                `LLU departure delay: ${
                    llu.delayDeparture ??
                    "N/A"
                } min`
            );


            console.log(
                `LLU sequence: ${llu.sequence}`
            );


            /* -----------------------------------------
               IS LLU AHEAD?
               ----------------------------------------- */

            const currentSequence =
                data.currentLocation?.sequence;


            let lluIsAhead = false;


            if (
                currentSequence != null &&
                llu.sequence != null
            ) {

                if (
                    currentSequence < llu.sequence
                ) {

                    lluIsAhead = true;

                    console.log(
                        "LLU relation: ✅ LLU is ahead"
                    );

                } else if (
                    currentSequence === llu.sequence
                ) {

                    console.log(
                        "LLU relation: 🚆 Train is at LLU"
                    );

                } else {

                    console.log(
                        "LLU relation: ❌ LLU already passed"
                    );
                }
            }


            /* -----------------------------------------
               CREATE CLOSURE WINDOW
               ----------------------------------------- */

            if (
                lluIsAhead &&
                llu.status === "upcoming" &&
                expectedArrival
            ) {

                const arrivalTime =
                    new Date(expectedArrival);


                const closure =
                    createClosureWindow(
                        arrivalTime
                    );


                closureWindows.push({

                    start:
                        closure.start,

                    end:
                        closure.end,

                    trains: [

                        {
                            number:
                                trainNumber,

                            name:
                                data.trainName,

                            arrival:
                                arrivalTime
                        }

                    ]
                });


                console.log(
                    `Estimated gate closure: ${
                        closure.start.toLocaleTimeString(
                            "en-IN",
                            {
                                hour: "2-digit",
                                minute: "2-digit"
                            }
                        )
                    } → ${
                        closure.end.toLocaleTimeString(
                            "en-IN",
                            {
                                hour: "2-digit",
                                minute: "2-digit"
                            }
                        )
                    }`
                );
            }
        }


        catch (error) {

            console.log(
                `\n❌ Could not get live data for ${trainNumber}`
            );


            if (error.response) {

                console.log(
                    "API status:",
                    error.response.status
                );

            } else {

                console.log(
                    `Error: ${error.message}`
                );
            }
        }
    }


    /* =================================================
       BUILD FINAL CROSSING TIMELINE
       ================================================= */

    printCrossingTimeline(closureWindows);
}


/* =====================================================
   START
   ===================================================== */

getLiveStationBoard();


