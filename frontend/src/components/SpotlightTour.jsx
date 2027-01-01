import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
  const [cardHeight, setCardHeight] = useState(210);
  const cardRef = useRef(null);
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
    const rawTop = r.top - pad;
    const rawLeft = r.left - pad;
    const rawRight = r.right + pad;
    const rawBottom = r.bottom + pad;
    setHighlightRect({
      top: Math.max(4, rawTop),
      left: Math.max(4, rawLeft),
      width: Math.max(0, Math.min(window.innerWidth - 8, rawRight - Math.max(4, rawLeft))),
      height: Math.max(0, Math.min(window.innerHeight - 8, rawBottom - Math.max(4, rawTop))),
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

  // Measure actual rendered card height so positioning never clips the top or bottom edge.
  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const measured = cardRef.current.getBoundingClientRect().height;
    if (measured > 0 && Math.abs(measured - cardHeight) > 2) {
      setCardHeight(measured);
    }
  }, [open, stepIndex, lang, highlightRect, cardHeight]);

  if (!open || !currentStep) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === activeSteps.length - 1;

  function finishTour() {
    markTourCompleted();
    onClose();
  }

  // Compute safe floating tooltip position fully clamped inside the visible viewport.
  const margin = 12;
  const gap = 14;
  const cardWidth = Math.min(340, viewport.width - margin * 2);
  let top = Math.max(margin, viewport.height - cardHeight - margin);
  let left = Math.round((viewport.width - cardWidth) / 2);

  if (highlightRect) {
    const targetBottom = highlightRect.top + highlightRect.height;
    const targetRight = highlightRect.left + highlightRect.width;
    const spaceBelow = viewport.height - targetBottom - margin;
    const spaceAbove = highlightRect.top - margin;
    const spaceLeft = highlightRect.left - margin;
    const spaceRight = viewport.width - targetRight - margin;

    const idealLeft = highlightRect.left + highlightRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(margin, Math.min(viewport.width - cardWidth - margin, idealLeft));

    if (spaceBelow >= cardHeight + gap) {
      // Enough room cleanly below the highlighted element.
      top = targetBottom + gap;
      left = clampedLeft;
    } else if (spaceAbove >= cardHeight + gap) {
      // Enough room cleanly above the highlighted element.
      top = highlightRect.top - gap - cardHeight;
      left = clampedLeft;
    } else if (spaceLeft >= cardWidth + gap) {
      // Tall element on wide screen (e.g. ChronoStream on desktop): place beside it on the left.
      left = highlightRect.left - gap - cardWidth;
      top = Math.max(margin, Math.min(viewport.height - cardHeight - margin, highlightRect.top + 40));
    } else if (spaceRight >= cardWidth + gap) {
      // Tall element on wide screen (e.g. Status Hero on desktop): place beside it on the right.
      left = targetRight + gap;
      top = Math.max(margin, Math.min(viewport.height - cardHeight - margin, highlightRect.top + 40));
    } else {
      // Small mobile viewport & tall target: dock cleanly near the bottom inside viewport.
      left = Math.round((viewport.width - cardWidth) / 2);
      top = viewport.height - cardHeight - margin - 8;
    }
  }

  // Final hard clamp so the card can never clip off any edge on desktop or mobile.
  top = Math.round(Math.max(margin, Math.min(viewport.height - cardHeight - margin, top)));
  left = Math.round(Math.max(margin, Math.min(viewport.width - cardWidth - margin, left)));

  const cardStyle = {
    width: `${cardWidth}px`,
    left: `${left}px`,
    top: `${top}px`,
  };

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

      <div ref={cardRef} className="tour-card" style={cardStyle}>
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
