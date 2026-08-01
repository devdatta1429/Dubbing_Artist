/* =====================================================================
   AI Video Dubbing — Motion (motion.dev) micro-transitions, ES module
   ===================================================================== */
import { animate, hover, press } from "https://cdn.jsdelivr.net/npm/motion@11/+esm";

(function () {
  if (window.__AWD_MOTION_RUNNING__) return;
  window.__AWD_MOTION_RUNNING__ = true;

  // Entrance transition for the results/success glass panel — called from
  // effects.js's MutationObserver whenever the Streamlit DOM changes.
  window.__AWD_ANIMATE_RESULT__ = function () {
    document
      .querySelectorAll(".awd-result-glass .stDownloadButton:not([data-awd-animated]), .awd-result-glass video:not([data-awd-animated])")
      .forEach(function (el) {
        el.setAttribute("data-awd-animated", "1");
        animate(
          el,
          { opacity: [0, 1], transform: ["translateY(18px) scale(0.98)", "translateY(0px) scale(1)"] },
          { duration: 0.55, easing: [0.16, 1, 0.3, 1] }
        );
      });
  };

  function wireBadgeInteractions() {
    var badge = document.querySelector(".awd-eyebrow");
    if (badge && !badge.__awdWired) {
      badge.__awdWired = true;
      hover(badge, function () {
        animate(badge, { transform: "scale(1.045)" }, { duration: 0.25, easing: "ease-out" });
        return function () {
          animate(badge, { transform: "scale(1)" }, { duration: 0.25, easing: "ease-out" });
        };
      });
    }

    document.querySelectorAll(".stButton > button, .stDownloadButton > button").forEach(function (btn) {
      if (btn.__awdWired) return;
      btn.__awdWired = true;
      press(btn, function () {
        animate(btn, { transform: "scale(0.97)" }, { duration: 0.12 });
        return function () {
          animate(btn, { transform: "scale(1)" }, { duration: 0.18 });
        };
      });
    });
  }

  function boot() {
    wireBadgeInteractions();
    // Streamlit re-renders buttons on rerun — keep (re)wiring cheaply.
    var mo = new MutationObserver(wireBadgeInteractions);
    mo.observe(document.body, { childList: true, subtree: true });
    window.__AWD_ANIMATE_RESULT__();
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    setTimeout(boot, 60);
  } else {
    document.addEventListener("DOMContentLoaded", boot);
  }
})();
