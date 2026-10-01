const cache = new Map();
const pendingRequests = new Map();


function getCache(key) {
    const item = cache.get(key);

    if (!item) {
        return null;
    }

    if (Date.now() > item.expiresAt) {
        cache.delete(key);
        return null;
    }

    return item.value;
}


function setCache(key, value, ttlMs) {
    cache.set(key, {
        value,
        expiresAt: Date.now() + ttlMs
    });
}


function deleteCache(key) {
    cache.delete(key);
}


async function getOrFetch(key, fetchFunction, ttlMs) {

    // 1. Check normal cache
    const cached = getCache(key);

    if (cached) {
        console.log(`CACHE HIT: ${key}`);
        return cached;
    }


    // 2. Check whether another request
    // is already fetching this data
    if (pendingRequests.has(key)) {

        console.log(`REQUEST DEDUP: ${key}`);

        return pendingRequests.get(key);
    }


    // 3. Nobody is fetching it.
    // This request becomes responsible
    // for fetching fresh data.

    console.log(`CACHE MISS: ${key}`);

    const request = fetchFunction()
        .then((data) => {

            // Save successful response
            setCache(key, data, ttlMs);

            return data;
        })
        .finally(() => {

            // Remove the pending request
            // whether it succeeded or failed.
            pendingRequests.delete(key);
        });


    // Store the Promise immediately.
    pendingRequests.set(key, request);

    return request;
}


module.exports = {
    getCache,
    setCache,
    deleteCache,
    getOrFetch
};