import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";

export const TOUR_STORAGE_KEY = "crosssense_tour_v1_done";

export function hasCompletedTour() {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTourCompleted() {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
  } catch {
    // Ignore storage errors.
  }
}

function getTargetRect(targetName) {
  const el = document.querySelector(`[data-tour="${targetName}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return { el, rect };
}

function SpotlightTour({ open, onClose }) {
  const { lang, setLang, t } = useLanguage();
  const [stepIndex, setStepIndex] = useState(0);
  const [highlightRect, setHighlightRect] = useState(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== "undefined" ? window.innerWidth : 390,
    height: typeof window !== "undefined" ? window.innerHeight : 844,
  }));

  // Only include steps whose target element currently exists in the DOM.
  const activeSteps = useMemo(() => {
    if (!open) return [];
    return t.tourSteps.filter((step) => Boolean(getTargetRect(step.target)));
  }, [open, t.tourSteps]);

  const currentStep = activeSteps[stepIndex] || null;

  const updateRect = useCallback((shouldScroll = false) => {
    if (!open || !currentStep) return;
    const found = getTargetRect(currentStep.target);
    if (!found) {
      setHighlightRect(null);
      return;
    }

    if (shouldScroll) {
      const { rect } = found;
      const isOffscreen = rect.top < 60 || rect.bottom > window.innerHeight - 60;
      if (isOffscreen) {
        found.el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    const r = found.el.getBoundingClientRect();
    const pad = 8;
    setHighlightRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: r.height + pad * 2,
    });
    setViewport({ width: window.innerWidth, height: window.innerHeight });
  }, [open, currentStep]);

  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      setHighlightRect(null);
      return;
    }
    updateRect(true);
    // Recalculate after smooth scroll settles.
    const t1 = window.setTimeout(() => updateRect(false), 320);
    const t2 = window.setTimeout(() => updateRect(false), 600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [open, stepIndex, updateRect]);

  useEffect(() => {
    if (!open) return;
    const handleReflow = () => updateRect(false);
    const handleKey = (event) => {
      if (event.key === "Escape") {
        markTourCompleted();
        onClose();
      }
    };
    window.addEventListener("resize", handleReflow);
    window.addEventListener("scroll", handleReflow, true);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("resize", handleReflow);
      window.removeEventListener("scroll", handleReflow, true);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, updateRect, onClose]);

  if (!open || !currentStep) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === activeSteps.length - 1;

  function finishTour() {
    markTourCompleted();
    onClose();
  }

  // Compute safe floating tooltip position above or below the spotlight.
  const cardWidth = Math.min(340, viewport.width - 24);
  let cardStyle = {
    width: `${cardWidth}px`,
    left: `${Math.round((viewport.width - cardWidth) / 2)}px`,
    bottom: "20px",
  };

  if (highlightRect) {
    const spaceBelow = viewport.height - (highlightRect.top + highlightRect.height);
    const spaceAbove = highlightRect.top;
    const idealLeft = highlightRect.left + highlightRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(viewport.width - cardWidth - 12, idealLeft));

    if (spaceBelow >= 210 || spaceBelow >= spaceAbove) {
      cardStyle = {
        width: `${cardWidth}px`,
        left: `${Math.round(clampedLeft)}px`,
        top: `${Math.min(viewport.height - 200, Math.round(highlightRect.top + highlightRect.height + 14))}px`,
      };
    } else {
      cardStyle = {
        width: `${cardWidth}px`,
        left: `${Math.round(clampedLeft)}px`,
        bottom: `${Math.max(12, Math.round(viewport.height - highlightRect.top + 14))}px`,
      };
    }
  }

  return (
    <div className="tour-overlay" role="dialog" aria-modal="true" aria-label={currentStep.title}>
      {highlightRect ? (
        <div
          className="tour-spotlight"
          style={{
            top: `${highlightRect.top}px`,
            left: `${highlightRect.left}px`,
            width: `${highlightRect.width}px`,
            height: `${highlightRect.height}px`,
          }}
        />
      ) : (
        <div className="tour-backdrop-plain" />
      )}

      <div className="tour-card" style={cardStyle}>
        <div className="tour-card-top">
          <span className="tour-counter">
            {t.tourStepCounter(stepIndex + 1, activeSteps.length)}
          </span>
          <button type="button" className="tour-skip-btn" onClick={finishTour}>
            {t.tourSkip}
          </button>
        </div>

        <h3 className="tour-title">{currentStep.title}</h3>
        <p className="tour-body">{currentStep.body}</p>

        {currentStep.showLangPicker && (
          <div className="tour-lang-picker">
            <button
              type="button"
              className={`tour-lang-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => setLang("en")}
            >
              English
            </button>
            <button
              type="button"
              className={`tour-lang-btn ${lang === "hi" ? "active" : ""}`}
              onClick={() => setLang("hi")}
            >
              हिंदी
            </button>
          </div>
        )}

        <div className="tour-actions">
          {!isFirst ? (
            <button
              type="button"
              className="tour-nav-btn secondary"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            >
              {t.tourBack}
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            className="tour-nav-btn primary"
            onClick={() => (isLast ? finishTour() : setStepIndex((i) => i + 1))}
          >
            {isLast ? t.tourDone : t.tourNext}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SpotlightTour;
