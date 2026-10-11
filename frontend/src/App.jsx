import { useEffect, useState } from "react";
import CommuterFlash from "./components/CommuterFlash.jsx";
import { getCrossingStatus } from "./services/crossingApi.js";

import CrossSenseHeader from "./components/CrossSenseHeader.jsx";
import CrossingStatusHero from "./components/CrossingStatusHero.jsx";
import ChronoStream from "./components/ChronoStream.jsx";

import "./App.css";

function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await getCrossingStatus();

        setData(response);
      } catch (error) {
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <main className="app-shell">
        <div className="loading-screen">
          <div className="loading-dot"></div>
          CONNECTING TO CROS﻿SSENSE...
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="app-shell">
        <div className="error-screen">
          <div className="error-icon">!</div>

          <h1>RAILRADAR OFFLINE</h1>

          <p>{error}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <div className="dashboard">

        <CrossSenseHeader />

        <div className="location-label">
          <span>LALRU</span>
          <span>•</span>
          <span>GATE 110 SPL</span>
          <span>•</span>
          <span>LLU</span>
        </div>

        <CrossingStatusHero
          trains={data.trains}
        />

        <ChronoStream
          trains={data.trains}
        />
        <CommuterFlash />

      </div>
    </main>
  );
}

export default App;