function CrossSenseHeader() {
  return (
    <header className="crosssense-header">
      <div className="brand-block">

        <img
          src="/CrossSense Nexus v2 — Favicon.png"
          alt="CrossSense"
          className="crosssense-icon"
        />

        <div className="brand-text">
          <div className="brand-title">
            CrossSense
            <span className="live-dot"></span>
          </div>

          <div className="brand-subtitle">
            RAILWAY CROSSING INTELLIGENCE
          </div>
        </div>

      </div>

      <div className="sync-status">
        <span className="sync-dot"></span>
        RAILRADAR SYNCED
      </div>
    </header>
  );
}

export default CrossSenseHeader;