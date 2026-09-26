# RailRadar API Bible — SmartRail / Lalru Crossing POC

**Snapshot date:** 2026-09-06  
**Purpose:** Living reference for the RailRadar API while building the Lalru railway-crossing proof of concept.

> This document records what the current RailRadar documentation says, plus observations from our own successful API response. It deliberately separates **documented capability** from **our interpretation/experiment**.

---

## 1. What RailRadar is

RailRadar currently documents an integration-oriented REST API for Indian Railway data. Its docs describe real-time live train tracking, timetables, train-route GIS/geometry, station live boards, and lookup datasets. The provider says its data is crowdsourced and validated by 200,000+ active monthly users.

For our project, RailRadar is currently being treated as a **data provider**, not as the crossing-intelligence system itself.

---

## 2. Base URL + authentication

### Base URL

```text
https://api.railradar.in/v1
```

### Authentication

Every documented endpoint uses a Bearer API key:

```http
Authorization: Bearer YOUR_API_KEY
```

Our project stores the key in `.env`:

```env
RAILRADAR_API_KEY=your_key_here
```

and reads it with:

```js
require("dotenv").config();
const API_KEY = process.env.RAILRADAR_API_KEY;
```

Never commit `.env` to Git.

---

## 3. Standard response envelope

RailRadar documents a common wrapper for both success and error responses:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "traceId": "...",
    "timestamp": "2026-06-22T10:30:00+05:30",
    "executionTime": 38,
    "source": "database"
  }
}
```

Meaning:

- `success` — boolean; false on errors.
- `data` — endpoint-specific payload.
- `meta.traceId` — request/support identifier.
- `meta.timestamp` — provider timestamp.
- `meta.executionTime` — server-side execution time in milliseconds.
- `meta.source` — documented examples include `database`, `hybrid`, and `external`.

### Error envelope

Typical shape:

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Resource not found ..."
  },
  "meta": {
    "traceId": "...",
    "timestamp": "...",
    "executionTime": 5,
    "source": "database"
  }
}
```

Common documented HTTP errors:

```text
400 Bad Request
401 Unauthorized
404 Not Found
429 Too Many Requests / rate limited
503 Service Unavailable
```

---

## 4. RATE LIMIT NOTE — DO NOT FORGET THIS

The current docs are internally inconsistent about the free-tier quota:

- The main docs homepage says **50 requests/day** with a **10 requests/minute burst**.
- Individual endpoint error-reference sections say **1,000 requests/month** on the free sandbox tier.

Do **not** assume these are equivalent. Treat the actual account/response headers/dashboard as the authority when we measure our usable quota.

For the POC, we should minimize unnecessary polling anyway.

---

# 5. COMPLETE DOCUMENTED ENDPOINT CATALOG

The current docs navigation exposes these major groups.

## Trains

### Core/current endpoints

```text
GET /v1/trains/{number}
GET /v1/trains/{number}/live
GET /v1/trains/{number}/route
GET /v1/trains/between/{from}/{to}
GET /v1/trains/{number}/coaches/{station}
GET /v1/trains/{number}/seats
GET /v1/trains/{number}/fare
```

### Lookup/search endpoints

```text
GET /v1/lookup/trains
GET /v1/lookup/search/trains
GET /v1/lookup/trains/prs
GET /v1/lookup/trains/filter
GET /v1/lookup/trains/ntes
GET /v1/lookup/trains/compressed
GET /v1/lookup/trains/prs/compressed
GET /v1/lookup/trains/local
```

## Stations

```text
GET /v1/stations/{code}/trains
GET /v1/stations/{code}/live
GET /v1/lookup/stations
GET /v1/lookup/search/stations
GET /v1/lookup/stations/ntes
```

## PNR

```text
GET /v1/pnr/{pnr}
GET /v1/pnr/{pnr}/prediction
GET /v1/pnr/{pnr}/refund
```

## Additional / lookup / utility endpoints exposed in the docs navigation

```text
Train Categories
Train Speed Types
Suburban Local Train Cities
Compressed Station Lookup Stream
```

Some of these are visible in the docs navigation but were not individually inspected in this snapshot. We will only rely on an endpoint after verifying its own current documentation.

## Legacy

The docs also expose legacy routes, including:

```text
GET /v1/legacy/stations/all-kvs
GET /v1/legacy/trains/all-kvs
GET /v1/legacy/trains/between/...
GET /v1/legacy/modules/shipping/find-trains
GET /v1/legacy/live-map
GET /v1/legacy/trains/{number}
```

Legacy endpoints are kept for reference; the POC should prefer current `/v1/...` endpoints where possible.

---

# 6. CORE ENDPOINT #1 — GET TRAIN DETAILS

## Endpoint

```text
GET /v1/trains/{number}
```

Example:

```text
https://api.railradar.in/v1/trains/12919
```

## Purpose

Static train information + full schedule/route.

## Parameter

```text
number   PATH   required   5-digit train number
haltsOnly QUERY optional   true/false, default false
```

`haltsOnly=true` excludes pass-through points.

## Documented response shape

```json
{
  "success": true,
  "data": {
    "train": {
      "number": "12919",
      "name": "Malwa SF Express",
      "type": "Superfast Express",
      "category": "Superfast",
      "source": {
        "code": "INDB",
        "name": "Indore Junction"
      },
      "destination": {
        "code": "SVDK",
        "name": "Shri Mata Vaishno Devi Katra"
      },
      "runDays": ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
      "distance": 1640,
      "duration": 1720,
      "avgSpeed": 57.2,
      "maxSpeed": 110,
      "totalHalts": 45,
      "returnTrain": "12920",
      "coachPosition": "..."
    },
    "route": [
      {
        "sequence": 1,
        "station": {
          "code": "INDB",
          "name": "Indore Junction"
        },
        "arrival": null,
        "departure": "23:55",
        "arrivalDay": 1,
        "departureDay": 1,
        "distance": 0,
        "isHalt": true,
        "platform": "4",
        "speedToNextStationKmph": 55
      }
    ]
  },
  "meta": { ... }
}
```

### Project use

Useful for building a **static train/route reference table**. No reason to call it repeatedly in a live polling loop.

---

# 7. CORE ENDPOINT #2 — LIVE TRAIN STATUS

## Endpoint

```text
GET /v1/trains/{number}/live
```

Example:

```text
https://api.railradar.in/v1/trains/12919/live
```

## Purpose

Real-time train position/status, delay, and per-stop status.

## Parameters

```text
number              PATH   required
 date                QUERY  optional YYYY-MM-DD
haltsOnly            QUERY  optional true/false
geometry             QUERY  optional true/false
format               QUERY  optional polyline | geojson | coordinates
includeCoordinates   QUERY  optional true/false
authoritative        QUERY  optional true/false
```

`authoritative=true` is documented as bypassing local caches and forcing an upstream live telemetry fetch.

## Status values documented

```text
running
not-started
completed
cancelled
```

## Documented important response fields

At the top level:

```text
trainNumber
trainName
startDate
lastUpdatedAt
status
delayMinutes
train
currentLocation
previousHalt
nextHalt
exceptions
route
isLive
```

### `train`

Contains static-ish identity and characteristics:

```text
number
name
type
category
source
  code
  name
destination
  code
  name
runDays
distance
duration
avgSpeed
maxSpeed
totalHalts
returnTrain
coachPosition (when present)
```

### `currentLocation`

This is one of the most important structures for SmartRail.

Documented fields include:

```text
stationCode
sequence
status
isHalt
isDiverted
isActualPosition
segmentProgress
speedKmh
bearingDegrees
```

Our real API response also contained:

```text
stationName
positionSource
coordinates
  lat
  lng
distanceFromOriginKm
distanceFromLastStationKm
delayMinutes
```

The actual response we obtained reported `isLive=true`, `trackingMode=real-time`, `isActualPosition=true`, `positionSource=gps-refined`, coordinates, segment progress, and delay.

### `segmentProgress`

Documented range:

```text
0.0 → 1.0
```

Interpretation: completion percentage between the previous and next station/route points.

### `previousHalt`

Typical fields:

```text
stationCode
stationName
sequence
distance
```

### `nextHalt`

Typical fields:

```text
stationCode
stationName
sequence
distance
```

IMPORTANT: Do not assume `nextHalt.distance` means remaining distance to the next station. In our actual 12919 response, the value was `600` while the train was ~5 km from Datia; `currentLocation.distanceFromLastStationKm` was `4.99`. We confirmed this by comparing the response against a live RailYatri display showing about 4 km to Datia. This is an **observed behavior/interpretation from our experiment**, not a general claim that the provider's field documentation explicitly defines this ambiguity.

### `exceptions`

The docs show an exception model capable of representing disruptions such as:

```text
DIVERTED
partiallyCancelled
rescheduled
```

For diversions the documented data may include:

```text
from
  code/name/sequence
to
  code/name/sequence
divertedStations
skippedStations
hasReversal
geometry
distanceKm
```

This matters because route-based calculations must not blindly use the normal schedule when a train is diverted.

### `route[]`

The live endpoint returns per-route-point / per-stop operational information. Depending on options and provider data, entries include:

```text
sequence
stationCode
stationName
lat
lng
scheduledArrival
scheduledDeparture
actualArrival
actualDeparture
delayArrival
delayDeparture
status
isHalt
distance
speedToNextStationKmph
platform
```

`geometry=true` adds route geometry.

---

# 8. OUR REAL 12919 RESPONSE — WHAT WE ACTUALLY SAW

We successfully called the live endpoint from Postman and then from Node.js.

Observed response characteristics:

```text
HTTP: 200 OK
Train: 12919 Malwa SF Express
Status: running
isLive: true
trackingMode: real-time
positionSource: gps-refined
isActualPosition: true
```

At one Node run we saw a live current position near Veerangana Lakshmibai Jhansi:

```text
Latitude:  25.519224
Longitude: 78.51755
Delay:     80 minutes
```

At another captured response the position was near Chirula:

```text
Latitude:  25.624964
Longitude: 78.465614
Segment progress: 0.71
Delay: 154 minutes
```

This demonstrates an important property of the API: the returned live state can change between calls, so the request timestamp and provider `lastUpdatedAt` must be treated as first-class data.

The response also exposed a large route array; one run reported:

```text
Number of route stations: 245
```

and the geometry portion contained a GeoJSON `LineString` with many `[longitude, latitude]` coordinate pairs.

---

# 9. CORE ENDPOINT #3 — TRAIN ROUTE GEOMETRY (GIS)

## Endpoint

```text
GET /v1/trains/{number}/route
```

## Purpose

Returns geographic track geometry for the train route.

## Parameters

```text
number   PATH   required
format   QUERY  optional geojson | polyline | coordinates
stops    QUERY  optional true/false
```

## Formats

### GeoJSON

```json
{
  "type": "Feature",
  "properties": {
    "trainNumber": "12919"
  },
  "geometry": {
    "type": "LineString",
    "coordinates": [
      [75.86, 22.72],
      [75.78, 23.17],
      [76.71, 23.18]
    ]
  }
}
```

### Polyline

Google encoded polyline, precision 5. Provider docs call this the smallest payload and give ~8 KB average as an example.

### Coordinates

Raw coordinate array.

### `stops=true`

Adds station stops alongside the geometry:

```text
sequence
code
name
lat
lng
```

## PROJECT IMPORTANCE: EXTREMELY HIGH

This is the bridge between:

```text
train identity + live position
```

and:

```text
physical railway geometry
```

Our crossing engine will probably use this endpoint/data as a static or slowly changing route reference, not poll it on every live update.

---

# 10. CORE ENDPOINT #4 — TRAINS BETWEEN STATIONS

## Endpoint

```text
GET /v1/trains/between/{from}/{to}
```

## Purpose

Find trains running between two station codes.

## Parameters

```text
from       PATH   required
 to         PATH   required
date       QUERY  optional YYYY-MM-DD
live       QUERY  optional true/false
byCity     QUERY  optional true/false
type       QUERY  optional
category   QUERY  optional
```

`date` refers to the date the train is at the `from` station, not necessarily the origin departure date.

`live=true` enriches train entries with a live object at the `from` station.

Typical result contains:

```text
from
  code/name
to
  code/name
count
trains[]
  train
    number/name/type/runDays
  from
    departure/day/sequence
  to
    arrival/day/sequence
  distance
  duration
  totalHaltsBetween
  live (when requested)
```

## PROJECT USE

Potentially useful for discovering trains along a railway section, but **do not assume a station-to-station query returns every train that physically crosses our road crossing** unless we validate the route.

---

# 11. CORE ENDPOINT #5 — STATION TIMETABLE BOARD

## Endpoint

```text
GET /v1/stations/{code}/trains
```

## Purpose

Static scheduled trains for a station.

## Parameters

```text
code                PATH   required
includeIntermediate QUERY  optional true/false
```

With `includeIntermediate=true`, pass-through trains can be included.

Typical structure:

```text
station
  code
  name
count
includeIntermediate
trains[]
  train
    number/name/type/source/destination/runDays
  stop
    sequence
    arrival
    departure
    arrivalDay
    departureDay
    distance
    stopType
```

## PROJECT USE

Very useful for building a **candidate train list** around Lalru/LLU/DHPR before asking for live telemetry.

---

# 12. CORE ENDPOINT #6 — LIVE STATION BOARD

## Endpoint

```text
GET /v1/stations/{code}/live
```

## Purpose

Live arrival/departure board for a station.

## Window

Documented time window:

```text
[now - 4 hours, now + hoursAhead]
```

`hoursAhead` allowed values:

```text
2, 4, 6, 8
```

Parameter:

```text
includeIntermediate=true
```

can include pass-through trains.

Each train's live object can use:

```text
at-station
upcoming
departed
scheduled
```

Typical live fields include:

```text
expectedDepartureTime / expectedArrivalTime
platform
delayMinutes
type
```

## PROJECT USE

Useful as another way to discover **what traffic is active around a nearby station**, but a station board is not a crossing board.

---

# 13. TRAIN LOOKUP / SEARCH ENDPOINTS

## A. All active train number → name

```text
GET /v1/lookup/trains
```

Returns a flat object:

```json
{
  "12919": "Malwa SF Express",
  "12952": "Mumbai Rajdhani"
}
```

It is documented as cached and restricted to active trains.

## B. Train autocomplete/search

The docs navigation exposes train autocomplete search. Current detailed schema was not independently captured in this snapshot. Verify before implementation.

## C. NTES tracked trains

```text
GET /v1/lookup/trains/ntes
```

Returns:

```json
{
  "12002": "BHOPAL SHATABDI",
  "12919": "MALWA EXPRESS"
}
```

Meaning: trains tracked on NTES, according to RailRadar.

## D. PRS reserved trains

```text
GET /v1/lookup/trains/prs
```

Returns a number → train-detail object/dictionary, including examples such as:

```text
name
type
classes
runsOn
```

## E. Filter trains

```text
GET /v1/lookup/trains/filter
```

Filters by documented `category` and `type`.

Categories include examples such as:

```text
Premium
Superfast
Express
Passenger
Suburban
Special
```

## F. Compressed active-train lookup

```text
GET /v1/lookup/trains/compressed
```

Returns a flat string like:

```text
NUMBER|Name|Source|Dest\n...
```

Useful when minimizing payload size.

## G. Compressed PRS train lookup

```text
GET /v1/lookup/trains/prs/compressed
```

Same newline-delimited idea for PRS reserved trains.

## H. Suburban/local trains

```text
GET /v1/lookup/trains/local?city=Mumbai
```

Documented cities:

```text
Mumbai
Kolkata
Chennai
Hyderabad
```

Not relevant to Lalru.

---

# 14. STATION LOOKUP / SEARCH

## A. All station codes → names

```text
GET /v1/lookup/stations
```

Returns a flat code/name map.

## B. Station autocomplete

```text
GET /v1/lookup/search/stations
```

Parameters:

```text
q       required
limit   optional: 5 | 10 | 20 | 50
```

Provider docs describe it as an in-memory prefix/substring search over station codes and English/Hindi names.

Example output objects:

```text
code
name
city
```

## C. NTES-tracked stations

```text
GET /v1/lookup/stations/ntes
```

Returns a stationCode → stationName map for NTES-tracked stations.

---

# 15. TRAIN COACH / PLATFORM ENDPOINTS

## Platform coach position

```text
GET /v1/trains/{number}/coaches/{station}
```

Parameters:

```text
number    train number
station   halting station code
```

Documented response can include:

```text
trainNumber
stationCode
stationName
direction
platform
formation
coaches[]
  position
  code
  category
  classType
  name
  totalBerths
  hasSeats
  color
```

Not relevant to SmartRail crossing logic.

## Coach/layout endpoint

The docs navigation also exposes train coach position/layout information. Treat coach endpoints as outside the crossing MVP.

---

# 16. SEAT AVAILABILITY

## Endpoint

```text
GET /v1/trains/{number}/seats
```

Required inputs include:

```text
source / from
destination / to
journeyDate / date / startDate
classCode / class
```

Optional quota:

```text
quotaCode / quota
```

Documented output includes:

```text
trainNumber
trainName
sourceStation
destinationStation
classCode
quotaCode
avlDayList[]
  availablityDate
  availablityStatus
```

Not relevant to crossing MVP.

---

# 17. FARE

## Endpoint

```text
GET /v1/trains/{number}/fare
```

Required:

```text
source
 destination
journeyDate
classCode
```

Optional:

```text
quotaCode
```

Documented output includes `totalFare` and an itemized breakdown:

```text
baseFare
reservationCharge
superfastCharge
otherCharge
tatkalFare
goodsServiceTax
cateringCharge
dynamicFare
```

Not relevant to crossing MVP.

---

# 18. PNR ENDPOINTS

## PNR confirmation prediction

```text
GET /v1/pnr/{pnr}/prediction
```

Returns a confirmation probability (0.0–1.0) and trend information.

## PNR refund

```text
GET /v1/pnr/{pnr}/refund
```

Returns cancellation/refund information such as:

```text
pnrNumber
refundAmount
clerkageCharge
cancellationStatus
```

These are completely outside our crossing problem.

---

# 19. LEGACY ENDPOINTS

Use only after checking whether the current endpoint equivalent exists.

Examples found in the current docs:

```text
/v1/legacy/stations/all-kvs
/v1/legacy/trains/all-kvs
/v1/legacy/trains/between/...
/v1/legacy/modules/shipping/find-trains
/v1/legacy/live-map
/v1/legacy/trains/{number}
```

A legacy train-details endpoint can expose a combined static/live structure, but it should not be our first choice for the MVP.

---

# 20. THE DATA WE CARE ABOUT FOR SMARTRAIL

We can now classify RailRadar fields into three groups.

## A. Static / slow-changing

```text
train number
train name
train type/category
source/destination
run days
route stations
station coordinates
route geometry
railway distances
scheduled times
```

These should eventually be cached/database-backed.

## B. Live / fast-changing

```text
status
lastUpdatedAt
delay
current coordinates
position source
actual-position flag
segment progress
speed
bearing
current route sequence
previous/next halt
live station statuses
exceptions/diversions
```

These are candidates for fast refresh/storage.

## C. Our own crossing data

RailRadar does NOT give us the final crossing truth we need.

We need our own structure such as:

```text
crossingId
name
latitude
longitude
railwayChainage
roadName
railwaySection
nearbyStations
trackCount
crossingType
verifiedAt
```

Later we may add observed closure records:

```text
closureStart
closureEnd
trainSequence
observedBy
observationSource
```

---

# 21. THE ACTUAL SMARTRAIL DATA PIPELINE WE ARE TESTING

```text
                RailRadar
                    |
          ----------------------
          |                    |
       live API            route geometry
          |                    |
          -----------+---------
                      |
                      v
             Train + railway path
                      |
                      v
              Lalru crossing
                      |
                      v
             distance / ETA test
                      |
                      v
           predicted crossing window
```

The key missing external dataset is:

```text
EXACT LEVEL-CROSSING LOCATION + RAILWAY ASSOCIATION
```

For our Lalru pilot, the railway reference we are investigating is **Gate No. 110 SPL**, on the Lalru–Dappar section. The exact GPS point still needs independent verification before we hard-code it.

---

# 22. IMPORTANT ENGINEERING RULES DISCOVERED

### Rule 1 — Never blindly trust a field name

`nextHalt.distance` was misleading for our first display. We must inspect the actual response semantics before building calculations.

### Rule 2 — Keep provider timestamp

A live response without `lastUpdatedAt` is not enough for time-sensitive decisions.

### Rule 3 — Current location ≠ station location

The train can be between stations, so the crossing engine needs route geometry/position, not only station names.

### Rule 4 — Timetable ≠ live train state

The live endpoint explicitly exposes delay and actual position. A schedule-only solution cannot handle major deviations.

### Rule 5 — Diversion changes everything

A normal route geometry may become invalid for a diverted train. Check `exceptions` before route-based ETA logic.

### Rule 6 — Do not poll expensive endpoints unnecessarily

Static route geometry should be cached. Live position should be refreshed according to the provider's limits and our product latency requirements.

### Rule 7 — Rate limits are a real system constraint

We need a polling strategy, caching, retries/backoff, and potentially provider fallback before production-scale coverage.

---

# 23. CURRENT POC MILESTONE

We are **NOT** building a full backend yet.

Our first proof must demonstrate:

```text
1. Obtain exact Lalru crossing coordinates.
2. Identify railway section/line around the crossing.
3. Identify candidate trains that actually use that section.
4. Get live train state from RailRadar.
5. Get/map the train route geometry.
6. Determine whether the train is on the railway path that reaches our crossing.
7. Calculate train-to-crossing distance.
8. Estimate a first-pass ETA.
9. Handle multiple approaching trains as separate events.
10. Compare the result against reality at the crossing.
```

Success looks like:

```text
Lalru Gate 110 SPL

Train A → crossing in ~7 min
Train B → crossing in ~13 min
Train C → crossing in ~18 min

Potential closure window:
~18:42 → ~19:01
```

The exact closure calculation is **not proven yet**. This is the next experiment.

---

# 24. NODE.JS POC STACK

Current minimal stack:

```text
Node.js
axios
@turf/turf
dotenv
```

No Express yet.

No PostgreSQL yet.

No Redis yet.

No frontend yet.

We first prove the data/geospatial chain.

---

# 25. VERIFIED SOURCES

RailRadar current docs:

- Main API docs: https://railradar.in/docs
- Live train status: https://railradar.in/docs/live-train-status
- Train route geometry: https://railradar.in/docs/train-route-geometry
- Train details: https://railradar.in/docs/get-train-details
- Trains between stations: https://railradar.in/docs/trains-between-stations
- Station timetable board: https://railradar.in/docs/station-board
- Station live board: https://railradar.in/docs/station-live-board
- Train lookup: https://railradar.in/docs/train-lookup
- Station lookup: https://railradar.in/docs/station-lookup
- Station search: https://railradar.in/docs/search-stations
- NTES trains lookup: https://railradar.in/docs/ntes-trains-lookup
- NTES stations lookup: https://railradar.in/docs/ntes-stations-lookup
- PRS trains lookup: https://railradar.in/docs/prs-train-lookup
- Filter trains: https://railradar.in/docs/filter-trains
- Compressed train lookup: https://railradar.in/docs/compressed-trains-lookup
- Compressed PRS lookup: https://railradar.in/docs/compressed-prs-trains-lookup
- Platform coach position: https://railradar.in/docs/station-coach-position
- Seat availability: https://railradar.in/docs/seat-availability
- Fare: https://railradar.in/docs/train-fare-calculator
- PNR prediction: https://railradar.in/docs/pnr-prediction
- PNR refund: https://railradar.in/docs/pnr-refund
- Suburban/local trains: https://railradar.in/docs/suburban-local-trains
- Legacy train details: https://railradar.in/docs/legacy-get-train-details
- Legacy all-trains KVs: https://railradar.in/docs/legacy-all-trains-kvs
- Legacy shipping/find-trains: https://railradar.in/docs/legacy-shipping-find-trains

---

## FINAL TAKEAWAY

For SmartRail, the important RailRadar pieces are not the commercial railway features like fares/PNR/seats.

The project-critical subset is:

```text
LIVE TRAIN STATUS
        +
TRAIN ROUTE GEOMETRY
        +
TRAIN DETAILS / SCHEDULE
        +
STATION/SECTION TRAIN DISCOVERY
        +
OUR CROSSING GEO-DATA
        ↓
CROSSING INTELLIGENCE
```

That is the foundation of the Lalru proof of concept.
