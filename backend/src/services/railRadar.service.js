const axios = require("axios");

const API_KEY = process.env.RAILRADAR_API_KEY;

const BASE_URL = "https://api.railradar.in/v1";

const STATION = "LLU";

async function getLiveStationBoard() {
    const response = await axios.get(
        `${BASE_URL}/stations/${STATION}/live`,
        {
            params: {
                hours: 2,
                includeIntermediate: true
            },
            headers: {
                Authorization: `Bearer ${API_KEY}`
            }
        }
    );

    return response.data.data;
}

async function getLiveTrain(trainNumber) {
    const response = await axios.get(
        `${BASE_URL}/trains/${trainNumber}/live`,
        {
            params: {
                authoritative: true
            },
            headers: {
                Authorization: `Bearer ${API_KEY}`
            }
        }
    );

    return response.data.data;
}

module.exports = {
    getLiveStationBoard,
    getLiveTrain
};