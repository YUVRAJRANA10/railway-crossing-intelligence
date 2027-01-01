/**
 * Reusable, resumable OpenStreetMap railway crossing importer for CrossSense.
 *
 * Defaults to DRY RUN (writes a JSON preview, touches ZERO database records).
 *
 * Examples:
 *   node scripts/importCrossingsOsm.js --state=IN-PB --near=30.49,76.79,25 --limit=15
 *   node scripts/importCrossingsOsm.js --state=IN-PB --near=30.49,76.79,25 --limit=15 --apply
 *   node scripts/importCrossingsOsm.js --state=IN-PB --apply
 *
 * Requires MONGODB_URI only when --apply is passed.
 */
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const Crossing = require("../src/models/Crossing");

const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/reverse";
const USER_AGENT = "CrossSense-Importer/1.0 (https://ashy-rock-0cb2fae00.4.azurestaticapps.net)";
const DEDUP_RADIUS_METERS = 60;
const MAX_STATION_DIST_KM = 15;
const STATE_NAMES = {
  "IN-PB": "Punjab",
  "IN-HR": "Haryana",
  "IN-CH": "Chandigarh",
  "IN-HP": "Himachal Pradesh",
  "IN-DL": "Delhi",
  "IN-JK": "Jammu and Kashmir",
  "IN-RJ": "Rajasthan",
  "IN-UP": "Uttar Pradesh",
  "IN-UK": "Uttarakhand",
  "IN-BR": "Bihar",
  "IN-JH": "Jharkhand",
  "IN-WB": "West Bengal",
  "IN-GJ": "Gujarat",
  "IN-MP": "Madhya Pradesh",
  "IN-CT": "Chhattisgarh",
  "IN-CG": "Chhattisgarh",
  "IN-OR": "Odisha",
  "IN-OD": "Odisha",
  "IN-MH": "Maharashtra",
  "IN-GA": "Goa",
  "IN-TG": "Telangana",
  "IN-TS": "Telangana",
  "IN-AP": "Andhra Pradesh",
  "IN-KA": "Karnataka",
  "IN-TN": "Tamil Nadu",
  "IN-KL": "Kerala",
  "IN-PY": "Puducherry",
  "IN-AS": "Assam",
  "IN-TR": "Tripura",
  "IN-NL": "Nagaland",
  "IN-ML": "Meghalaya",
  "IN-MN": "Manipur",
  "IN-MZ": "Mizoram",
  "IN-AR": "Arunachal Pradesh",
  "IN-SK": "Sikkim",
};

const NEIGHBOR_STATES = {
  "IN-PB": ["IN-CH", "IN-HR", "IN-HP", "IN-RJ", "IN-JK"],
  "IN-HR": ["IN-PB", "IN-CH", "IN-DL", "IN-UP", "IN-RJ", "IN-HP", "IN-UK"],
  "IN-CH": ["IN-PB", "IN-HR", "IN-HP"],
  "IN-HP": ["IN-PB", "IN-HR", "IN-JK", "IN-UK", "IN-CH"],
  "IN-DL": ["IN-HR", "IN-UP"],
  "IN-JK": ["IN-PB", "IN-HP"],
  "IN-RJ": ["IN-PB", "IN-HR", "IN-UP", "IN-MP", "IN-GJ"],
  "IN-UP": ["IN-HR", "IN-DL", "IN-UK", "IN-RJ", "IN-MP", "IN-CT", "IN-JH", "IN-BR"],
  "IN-UK": ["IN-HP", "IN-HR", "IN-UP"],
  "IN-BR": ["IN-UP", "IN-JH", "IN-WB"],
  "IN-JH": ["IN-BR", "IN-UP", "IN-CT", "IN-OR", "IN-WB"],
  "IN-WB": ["IN-BR", "IN-JH", "IN-OR", "IN-AS", "IN-SK"],
  "IN-GJ": ["IN-RJ", "IN-MP", "IN-MH"],
  "IN-MP": ["IN-RJ", "IN-UP", "IN-CT", "IN-MH", "IN-GJ"],
  "IN-CT": ["IN-UP", "IN-JH", "IN-OD", "IN-AP", "IN-TS", "IN-MH", "IN-MP"],
  "IN-CG": ["IN-UP", "IN-JH", "IN-OD", "IN-AP", "IN-TS", "IN-MH", "IN-MP"],
  "IN-OR": ["IN-WB", "IN-JH", "IN-CG", "IN-AP"],
  "IN-OD": ["IN-WB", "IN-JH", "IN-CG", "IN-AP"],
  "IN-MH": ["IN-GJ", "IN-MP", "IN-CG", "IN-TS", "IN-KA", "IN-GA"],
  "IN-GA": ["IN-MH", "IN-KA"],
  "IN-TG": ["IN-MH", "IN-CG", "IN-AP", "IN-KA"],
  "IN-TS": ["IN-MH", "IN-CG", "IN-AP", "IN-KA"],
  "IN-AP": ["IN-OR", "IN-CT", "IN-TG", "IN-KA", "IN-TN"],
  "IN-KA": ["IN-MH", "IN-GA", "IN-TG", "IN-AP", "IN-TN", "IN-KL"],
  "IN-TN": ["IN-AP", "IN-KA", "IN-KL", "IN-PY"],
  "IN-KL": ["IN-KA", "IN-TN", "IN-PY"],
  "IN-PY": ["IN-TN", "IN-KL", "IN-AP"],
  "IN-AS": ["IN-WB", "IN-AR", "IN-NL", "IN-ML", "IN-TR", "IN-MN", "IN-MZ"],
  "IN-TR": ["IN-AS", "IN-MZ"],
  "IN-NL": ["IN-AS", "IN-MN", "IN-AR"],
  "IN-ML": ["IN-AS"],
  "IN-MN": ["IN-AS", "IN-NL", "IN-MZ"],
  "IN-MZ": ["IN-AS", "IN-TR", "IN-MN"],
  "IN-AR": ["IN-AS", "IN-NL"],
  "IN-SK": ["IN-WB"],
};

const GEO_CACHE_PATH = path.resolve(__dirname, ".osm_geocode_cache.json");

function parseArgs(argv) {
  const args = { state: "IN-PB", apply: false, limit: 20, near: null, skipGeocode: false };
  for (const raw of argv.slice(2)) {
    if (raw === "--apply") args.apply = true;
    else if (raw === "--skip-geocode") args.skipGeocode = true;
    else if (raw.startsWith("--state=")) args.state = raw.slice(8).trim().toUpperCase();
    else if (raw.startsWith("--limit=")) args.limit = Math.max(1, Number(raw.slice(8)) || 20);
    else if (raw.startsWith("--near=")) {
      const [lat, lon, radiusKm] = raw.slice(7).split(",").map(Number);
      if ([lat, lon, radiusKm].every(Number.isFinite)) {
        args.near = { lat, lon, radiusKm };
      }
    }
  }
  return args;
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function compassDirection(fromLat, fromLon, toLat, toLon) {
  const dLat = toLat - fromLat;
  const dLon = toLon - fromLon;
  const angle = (Math.atan2(dLon, dLat) * 180) / Math.PI; // 0 = N, 90 = E, -90 = W
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round(((angle + 360) % 360) / 45) % 8;
  return dirs[idx];
}

function cleanCityLabel(raw) {
  if (!raw) return null;
  return String(raw).replace(/\s+Junction$/i, "").trim();
}

function isNearDuplicateName(a, b) {
  if (!a || !b) return false;
  const x = a.toLowerCase().replace(/[^a-z]/g, "");
  const y = b.toLowerCase().replace(/[^a-z]/g, "");
  if (x === y) return true;
  // Catch Dappar vs Dapper, etc.
  if (Math.abs(x.length - y.length) <= 1 && x.slice(0, 4) === y.slice(0, 4)) {
    return true;
  }
  return false;
}

function slugify(input) {
  return String(input || "crossing")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

async function queryOverpass(ql, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const mirror = OVERPASS_MIRRORS[(attempt - 1) % OVERPASS_MIRRORS.length];
    console.log(`Overpass (${new URL(mirror).hostname}, try ${attempt}) → ${label}...`);
    try {
      const res = await fetch(mirror, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        body: new URLSearchParams({ data: ql }).toString(),
      });
      if (!res.ok) {
        const text = (await res.text()).slice(0, 200);
        lastError = new Error(`${label} failed (${res.status}): ${text}`);
        if ([429, 502, 503, 504].includes(res.status) && attempt < 4) {
          await new Promise((r) => setTimeout(r, 8000 * attempt));
          continue;
        }
        throw lastError;
      }
      return res.json();
    } catch (err) {
      lastError = err;
      if (attempt < 4) {
        await new Promise((r) => setTimeout(r, 6000 * attempt));
      }
    }
  }
  throw lastError;
}

function loadGeoCache() {
  try {
    return JSON.parse(fs.readFileSync(GEO_CACHE_PATH, "utf8"));
  } catch {
    return {};
  }
}

function saveGeoCache(cache) {
  fs.writeFileSync(GEO_CACHE_PATH, JSON.stringify(cache, null, 2));
}

async function reverseGeocodeCached(lat, lon, cache) {
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  if (cache[key]) return cache[key];

  const url = `${NOMINATIM_URL}?format=jsonv2&lat=${lat}&lon=${lon}&zoom=17&addressdetails=1`;
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!res.ok) {
    return null;
  }
  const data = await res.json();
  const addr = data.address || {};
  const result = {
    road: addr.road || null,
    area: addr.suburb || addr.neighbourhood || addr.village || addr.hamlet || null,
    city: addr.town || addr.city || addr.municipality || null,
    district: (addr.state_district || addr.county || "").replace(/\s+Tahsil$/i, "") || null,
    state: addr.state || null,
  };
  cache[key] = result;
  saveGeoCache(cache);
  return result;
}

function isExcludedStation(tags = {}) {
  const name = String(tags.name || "");
  if (/\(ng\)|\bnarrow gauge\b|\bworkshop\b|\bdmw\b|\byard\b|\bdepot\b/i.test(name)) {
    return true;
  }
  if (tags.gauge && tags.gauge !== "1676") return true;
  return false;
}

function isExcludedCrossing(parentRails, parentRoads) {
  // Skip crossings purely on narrow gauge or workshop/yard/siding tracks.
  if (parentRails.length > 0) {
    const hasMainBroadGauge = parentRails.some((w) => {
      const tags = w.tags || {};
      const gaugeOk = !tags.gauge || tags.gauge === "1676";
      const serviceOk = !tags.service || !["yard", "siding", "spur"].includes(tags.service);
      return gaugeOk && serviceOk;
    });
    if (!hasMainBroadGauge) return true;
  }

  // Skip roads marked solely under construction (often being replaced by ROB/flyover).
  if (
    parentRoads.length > 0 &&
    parentRoads.every((w) => w.tags?.highway === "construction")
  ) {
    return true;
  }

  return false;
}

async function main() {
  const args = parseArgs(process.argv);
  console.log("Import config:", args);

  const areaFilter = args.near
    ? `(around:${Math.round(args.near.radiusKm * 1000)},${args.near.lat},${args.near.lon})`
    : `(area.target)`;

  const headerArea = args.near
    ? ""
    : `area["ISO3166-2"="${args.state}"]["admin_level"="4"]->.target;`;

  const crossingsQL = `
    [out:json][timeout:120];
    ${headerArea}
    node["railway"="level_crossing"]${areaFilter}->.g;
    way(bn.g)->.w;
    (.g; .w;);
    out body;
  `;

  // Fetch stations from the target state + nearby border states (for edge crossings).
  const stationFilter = args.near
    ? `(around:${Math.round((args.near.radiusKm + 15) * 1000)},${args.near.lat},${args.near.lon})`
    : `(area.st_all)`;
  const neighborCodes = NEIGHBOR_STATES[args.state] || [];
  const stationAreas = [args.state, ...neighborCodes]
    .map((code) => `area["ISO3166-2"="${code}"]["admin_level"="4"];`)
    .join("\n        ");
  const stationHeader = args.near
    ? ""
    : `(
        ${stationAreas}
      )->.st_all;`;

  const stationsQL = `
    [out:json][timeout:180];
    ${stationHeader}
    (
      node["railway"="station"]${stationFilter};
      node["railway"="halt"]${stationFilter};
    );
    out body;
  `;

  const crossingsRes = await queryOverpass(crossingsQL, "level crossings & parent ways");
  await new Promise((r) => setTimeout(r, 1500));
  const stationsRes = await queryOverpass(stationsQL, "railway stations & halts");

  const nodes = (crossingsRes.elements || []).filter((e) => e.type === "node");
  const ways = (crossingsRes.elements || []).filter((e) => e.type === "way");

  const waysByNode = new Map();
  for (const w of ways) {
    if (!Array.isArray(w.nodes)) continue;
    for (const nid of w.nodes) {
      if (!waysByNode.has(nid)) waysByNode.set(nid, []);
      waysByNode.get(nid).push(w);
    }
  }

  const codedStations = (stationsRes.elements || [])
    .filter((s) => !isExcludedStation(s.tags))
    .map((s) => {
      const code = s.tags?.ref || s.tags?.["railway:ref"] || null;
      return code
        ? {
            code: String(code).trim().toUpperCase(),
            name: s.tags?.name || s.tags?.["name:en"] || null,
            lat: s.lat,
            lon: s.lon,
          }
        : null;
    })
    .filter(Boolean);

  console.log(`Fetched ${nodes.length} crossing nodes, ${codedStations.length} coded passenger stations.`);

  // 1. Deduplicate multi-track nodes within DEDUP_RADIUS_METERS (60m).
  const clusters = [];
  for (const node of nodes) {
    const parents = waysByNode.get(node.id) || [];
    const parentRails = parents.filter((w) => w.tags?.railway);
    const parentRoads = parents.filter((w) => w.tags?.highway);
    if (isExcludedCrossing(parentRails, parentRoads)) continue;

    let cluster = null;
    for (const cl of clusters) {
      if (haversineMeters(node.lat, node.lon, cl.lat, cl.lon) <= DEDUP_RADIUS_METERS) {
        cluster = cl;
        break;
      }
    }

    if (!cluster) {
      cluster = { lat: node.lat, lon: node.lon, nodes: [], rails: [], roads: [] };
      clusters.push(cluster);
    }
    cluster.nodes.push(node);
    cluster.rails.push(...parentRails);
    cluster.roads.push(...parentRoads);
    cluster.lat = cluster.nodes.reduce((s, n) => s + n.lat, 0) / cluster.nodes.length;
    cluster.lon = cluster.nodes.reduce((s, n) => s + n.lon, 0) / cluster.nodes.length;
  }

  console.log(`After ${DEDUP_RADIUS_METERS}m deduplication & filtering: ${clusters.length} unique physical gates.`);

  const selected = clusters.slice(0, args.limit);
  const geoCache = loadGeoCache();
  const candidates = [];

  for (const cl of selected) {
    const primaryOsmId = Math.min(...cl.nodes.map((n) => n.id));
    const osmName = cl.nodes.map((n) => n.tags?.name).find(Boolean) || null;
    const roadName =
      cl.roads.map((w) => w.tags?.name || w.tags?.["name:en"] || w.tags?.ref).find(Boolean) || null;
    const corridor = cl.rails.map((w) => w.tags?.name).find(Boolean) || null;

    let nearest = null;
    for (const s of codedStations) {
      const distKm = haversineMeters(cl.lat, cl.lon, s.lat, s.lon) / 1000;
      if (!nearest || distKm < nearest.distKm) {
        nearest = { ...s, distKm };
      }
    }

    if (!nearest || nearest.distKm > MAX_STATION_DIST_KM) continue;

    let geoInfo = null;
    if (!args.skipGeocode) {
      geoInfo = await reverseGeocodeCached(cl.lat, cl.lon, geoCache);
      await new Promise((r) => setTimeout(r, 1100)); // Polite Nominatim 1 req/s rate limit
    }

    const finalRoad = roadName || geoInfo?.road || null;
    const area = geoInfo?.area || null;
    const city = cleanCityLabel(geoInfo?.city || nearest.name || null);
    const district = geoInfo?.district || null;
    const state = geoInfo?.state || STATE_NAMES[args.state] || args.state;
    const dir = compassDirection(nearest.lat, nearest.lon, cl.lat, cl.lon);
    const distLabel = `${Number(nearest.distKm.toFixed(1))} km ${dir}`;
    const stationLabel = cleanCityLabel(nearest.name) || nearest.code;

    const displayName = osmName
      ? osmName
      : finalRoad
      ? `${finalRoad} Crossing`
      : area && city && !isNearDuplicateName(area, city)
      ? `${area} Crossing, ${city}`
      : area
      ? `${area} Crossing`
      : `${stationLabel} Crossing (${distLabel})`;

    const slug = `${slugify(displayName)}-${primaryOsmId.toString(36)}`;

    candidates.push({
      name: displayName,
      slug,
      gateNumber: null,
      state,
      district,
      city,
      area,
      roadName: finalRoad,
      corridor,
      trackCount: cl.nodes.length,
      location: {
        latitude: Number(cl.lat.toFixed(6)),
        longitude: Number(cl.lon.toFixed(6)),
      },
      geo: {
        type: "Point",
        coordinates: [Number(cl.lon.toFixed(6)), Number(cl.lat.toFixed(6))],
      },
      dataSource: {
        provider: "railradar",
        stationCode: nearest.code,
        stationName: nearest.name,
        distanceToStationKm: Number(nearest.distKm.toFixed(2)),
      },
      closureBufferBefore: 6,
      closureBufferAfter: 3,
      source: "osm_imported",
      osmId: primaryOsmId,
      isActive: true,
    });
  }

  const previewPath = path.resolve(__dirname, "import_preview.json");
  fs.writeFileSync(previewPath, JSON.stringify(candidates, null, 2));
  console.log(`Prepared ${candidates.length} crossings → ${previewPath}`);

  if (!args.apply) {
    console.log("DRY RUN complete. Re-run with --apply to upsert into MongoDB.");
    return;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required when using --apply.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  // Also skip candidates matching any existing verified crossing within ~150m.
  const verifiedDocs = await Crossing.find({ source: "verified" })
    .select("location osmId")
    .lean();

  const filteredCandidates = candidates.filter((doc) => {
    if (verifiedDocs.some((v) => v.osmId === doc.osmId)) return false;
    const tooCloseToVerified = verifiedDocs.some(
      (v) =>
        typeof v.location?.latitude === "number" &&
        typeof v.location?.longitude === "number" &&
        haversineMeters(
          v.location.latitude,
          v.location.longitude,
          doc.location.latitude,
          doc.location.longitude
        ) <= 150
    );
    return !tooCloseToVerified;
  });

  const ops = filteredCandidates.map((doc) => ({
    updateOne: {
      filter: { osmId: doc.osmId },
      update: { $setOnInsert: doc },
      upsert: true,
    },
  }));

  if (ops.length > 0) {
    const bulkRes = await Crossing.bulkWrite(ops, { ordered: false });
    console.log(
      `Bulk upsert complete: ${bulkRes.upsertedCount} inserted, ${bulkRes.matchedCount} already existed (untouched).`
    );
  } else {
    console.log("No candidates to upsert.");
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Import failed:", err.message);
  process.exit(1);
});
