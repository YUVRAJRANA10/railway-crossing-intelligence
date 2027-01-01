import { useEffect, useState } from "react";
import { getCrossingInsights } from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function PeakHoursCard({ crossingId }) {
  const { t } = useLanguage();
  const [insights, setInsights] = useState(null);

  useEffect(() => {
    if (!crossingId) return;
    let cancelled = false;

    async function load() {
      try {
        const result = await getCrossingInsights(crossingId);
        if (!cancelled) {
          setInsights(result);
        }
      } catch {
        if (!cancelled) setInsights(null);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [crossingId]);

  // Stay completely hidden until the crossing has strong recorded history (>= 7 days & >= 20 closures).
  if (!insights || !insights.ready || !Array.isArray(insights.buckets)) {
    return null;
  }

  const peakLabels = (insights.peakWindows || [])
    .slice(0, 2)
    .map((w) => w.label)
    .join(" • ");

  return (
    <section className="peak-hours-card" aria-label={t.peakHoursTitle}>
      <div className="section-header" style={{ marginBottom: 4 }}>
        <h2 className="section-title">{t.peakHoursTitle}</h2>
        <span className="peak-badge">{t.peakHoursBadge}</span>
      </div>

      {peakLabels && (
        <p className="peak-hours-summary">
          {t.peakHoursSummary(peakLabels)}
          {insights.avgDurationMinutes != null && (
            <> • {t.avgClosureLabel(insights.avgDurationMinutes)}</>
          )}
        </p>
      )}

      <div className="peak-bars" role="list">
        {insights.buckets.map((bucket) => {
          const barClass =
            bucket.intensity >= 0.75
              ? "hot"
              : bucket.intensity >= 0.5
              ? "mid"
              : bucket.count === 0
              ? "low"
              : "";

          return (
            <div
              className="peak-bar-col"
              key={bucket.index}
              role="listitem"
              title={`${bucket.label}: ${bucket.count}`}
            >
              <div className="peak-bar-track">
                <div
                  className={`peak-bar-fill ${barClass}`}
                  style={{
                    height: `${Math.max(
                      bucket.count > 0 ? 14 : 8,
                      Math.round(bucket.intensity * 100)
                    )}%`,
                  }}
                />
              </div>
              <span className="peak-bar-label">
                {bucket.index % 2 === 0
                  ? bucket.startHour === 0
                    ? "12A"
                    : bucket.startHour === 12
                    ? "12P"
                    : bucket.startHour > 12
                    ? `${bucket.startHour - 12}P`
                    : `${bucket.startHour}A`
                  : ""}
              </span>
            </div>
          );
        })}
      </div>

      <div className="peak-hours-footnote">
        {t.peakHoursFootnote(insights.totalDays, insights.totalCycles)}
      </div>
    </section>
  );
}

export default PeakHoursCard;
