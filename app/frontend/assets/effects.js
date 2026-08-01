/* =====================================================================
   AI Video Dubbing — effects orchestration
   Executes in the REAL Streamlit document (injected via createElement,
   not inside an iframe), so `document`/`window` here are the real page.
   ===================================================================== */
(function () {
  "use strict";

  if (window.__AWD_EFFECTS_RUNNING__) return;
  window.__AWD_EFFECTS_RUNNING__ = true;

  var doc = document;
  var WAVEFORM_JSON = __WAVEFORM_JSON__;

  /* ---------------- helpers ---------------- */
  function waitFor(check, cb, timeoutMs) {
    var start = Date.now();
    (function poll() {
      var el = check();
      if (el) return cb(el);
      if (Date.now() - start > (timeoutMs || 8000)) return; // give up quietly
      requestAnimationFrame(poll);
    })();
  }

  function findScrollContainer() {
    return (
      doc.querySelector('[data-testid="stMain"]') ||
      doc.querySelector('section.main') ||
      doc.querySelector('[data-testid="stAppViewContainer"]') ||
      doc.scrollingElement
    );
  }

  /* ---------------- cursor glow + dot ---------------- */
  function initCursor() {
    var glow = doc.createElement("div");
    glow.id = "awd-cursor-glow";
    glow.setAttribute("data-liquid-ignore", "");
    var dot = doc.createElement("div");
    dot.id = "awd-cursor-dot";
    dot.setAttribute("data-liquid-ignore", "");
    doc.body.appendChild(glow);
    doc.body.appendChild(dot);

    var tx = 0, ty = 0, gx = 0, gy = 0;
    doc.addEventListener(
      "mousemove",
      function (e) {
        tx = e.clientX;
        ty = e.clientY;
        doc.body.classList.add("awd-ready");
        dot.style.transform = "translate(" + tx + "px," + ty + "px) translate(-50%,-50%)";
      },
      { passive: true }
    );
    (function raf() {
      gx += (tx - gx) * 0.12;
      gy += (ty - gy) * 0.12;
      glow.style.transform = "translate(" + gx + "px," + gy + "px) translate(-50%,-50%)";
      requestAnimationFrame(raf);
    })();
  }

  /* ---------------- hero spotlight ---------------- */
  function initSpotlight(hero) {
    hero.addEventListener(
      "mousemove",
      function (e) {
        var r = hero.getBoundingClientRect();
        var x = ((e.clientX - r.left) / r.width) * 100;
        var y = ((e.clientY - r.top) / r.height) * 100;
        hero.style.setProperty("--mx", x + "%");
        hero.style.setProperty("--my", y + "%");
      },
      { passive: true }
    );
  }

  /* ---------------- particle network ---------------- */
  function initParticles(canvas, hero) {
    var ctx = canvas.getContext("2d");
    var particles = [];
    var raf = null;
    var running = false;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      var r = hero.getBoundingClientRect();
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
      canvas.style.width = r.width + "px";
      canvas.style.height = r.height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.max(28, Math.min(70, Math.round((r.width * r.height) / 18000)));
      particles = [];
      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * r.width,
          y: Math.random() * r.height,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          r: Math.random() * 1.6 + 0.6,
        });
      }
    }

    function tick() {
      var r = hero.getBoundingClientRect();
      ctx.clearRect(0, 0, r.width, r.height);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > r.width) p.vx *= -1;
        if (p.y < 0 || p.y > r.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(167,139,250,0.65)";
        ctx.fill();
      }
      for (var a = 0; a < particles.length; a++) {
        for (var b = a + 1; b < particles.length; b++) {
          var dx = particles[a].x - particles[b].x;
          var dy = particles[a].y - particles[b].y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(particles[a].x, particles[a].y);
            ctx.lineTo(particles[b].x, particles[b].y);
            ctx.strokeStyle = "rgba(34,211,238," + (0.16 * (1 - dist / 120)) + ")";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      if (running) raf = requestAnimationFrame(tick);
    }

    resize();
    window.addEventListener("resize", resize);
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && !running) {
            running = true;
            tick();
          } else if (!en.isIntersecting && running) {
            running = false;
            if (raf) cancelAnimationFrame(raf);
          }
        });
      },
      { threshold: 0.05 }
    );
    io.observe(hero);
  }

  /* ---------------- glass anchor wiring ---------------- */
  // Finds an invisible marker element inside a Streamlit block and promotes
  // that block's own container to a liquidGL glass target + reveal-on-scroll.
  function wireGlassAnchors() {
    var anchors = doc.querySelectorAll(".awd-anchor");
    anchors.forEach(function (anchor) {
      var block = anchor.closest('[data-testid="stVerticalBlock"]');
      if (!block || block.hasAttribute("data-awd-wired")) return;
      block.setAttribute("data-awd-wired", "1");
      var kind = anchor.getAttribute("data-anchor");
      if (kind === "results") {
        block.classList.add("awd-result-glass", "awd-reveal");
      } else {
        block.classList.add("awd-section-glass", "awd-reveal", "awd-float");
      }
    });
  }

  /* ---------------- scroll reveals + Lenis + liquidGL ---------------- */
  // Runs once, after we know every glass target/reveal element is in the DOM
  // (both Streamlit anchors have hydrated). liquidGL only scans matching
  // elements at call time, so this must run after — not before — that.
  function setupRevealsAndLens(hero) {
    var scroller = findScrollContainer();

    if (window.gsap && window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);

      doc.querySelectorAll(".awd-reveal").forEach(function (el) {
        window.gsap.to(el, {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            scroller: scroller,
            start: "top 88%",
            toggleActions: "play none none reverse",
          },
        });
      });

      // hero "morph": corners flatten as the user scrolls past it
      if (hero) {
        window.gsap.to(hero, {
          borderRadius: "0px",
          scrollTrigger: {
            trigger: hero,
            scroller: scroller,
            start: "top top",
            end: "bottom top",
            scrub: 0.6,
          },
        });
      }

      // gentle floating parallax on glass cards
      doc.querySelectorAll(".awd-float").forEach(function (el) {
        window.gsap.to(el, {
          y: -14,
          scrollTrigger: {
            trigger: el,
            scroller: scroller,
            start: "top bottom",
            end: "bottom top",
            scrub: 1.2,
          },
        });
      });

      window.ScrollTrigger.refresh();
    }

    /* Lenis smooth scroll, wired to the real Streamlit scroll container,
       then handed to liquidGL so the WebGL lens stays in sync while scrolling. */
    var lenisInstance = null;
    if (window.Lenis) {
      try {
        lenisInstance = new window.Lenis({
          wrapper: scroller,
          content: scroller && scroller.firstElementChild ? scroller.firstElementChild : scroller,
          smoothWheel: true,
          lerp: 0.11,
        });
        if (window.gsap && window.gsap.ticker) {
          window.gsap.ticker.add(function (time) {
            lenisInstance.raf(time * 1000);
          });
          window.gsap.ticker.lagSmoothing(0);
        } else {
          requestAnimationFrame(function raf(t) {
            lenisInstance.raf(t);
            requestAnimationFrame(raf);
          });
        }
      } catch (err) {
        console.warn("liquidGL demo: Lenis init skipped —", err);
      }
    }

    if (window.liquidGL && doc.querySelector(".liquidGL")) {
      try {
        window.liquidGL({
          target: ".liquidGL",
          snapshot: "body",
          resolution: 1.6,
          refraction: 0.015,
          bevelDepth: 0.07,
          bevelWidth: 0.16,
          frost: 1.2,
          shadow: true,
          specular: true,
          reveal: "fade",
          tilt: true,
          tiltFactor: 4,
          on: {
            init: function () {
              if (window.liquidGL.syncWith) {
                window.liquidGL.syncWith({ lenis: lenisInstance || undefined });
              }
            },
          },
        });
      } catch (err) {
        console.warn("liquidGL demo: lens init skipped —", err);
      }
    }
  }

  /* ---------------- boot sequence ---------------- */
  function boot() {
    initCursor();

    var hero = doc.querySelector(".awd-hero");
    if (hero) {
      initSpotlight(hero);
      var canvas = hero.querySelector(".awd-particles");
      if (canvas) initParticles(canvas, hero);
    }

    /* Lottie waveform */
    if (window.lottie) {
      var lottieEl = doc.getElementById("awd-lottie");
      if (lottieEl) {
        window.lottie.loadAnimation({
          container: lottieEl,
          renderer: "svg",
          loop: true,
          autoplay: true,
          animationData: WAVEFORM_JSON,
        });
      }
    }

    /* GSAP hero entrance (hero markup is present immediately, no wait needed) */
    if (window.gsap) {
      var tl = window.gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.to(".awd-eyebrow", { opacity: 1, y: 0, duration: 0.7 })
        .to(".hero-title", { opacity: 1, y: 0, duration: 0.9 }, "-=0.45")
        .to(".hero-sub", { opacity: 1, y: 0, duration: 0.8 }, "-=0.55")
        .to(".awd-hero-cta", { opacity: 1, y: 0, duration: 0.7 }, "-=0.5");
    }

    /* Streamlit hydrates widgets asynchronously after the initial script
       runs, so wait until both anchor markers exist before wiring anything
       that depends on them (glass classes, reveal animations, liquidGL). */
    waitFor(
      function () {
        return doc.querySelectorAll(".awd-anchor").length >= 2 ? true : null;
      },
      function () {
        wireGlassAnchors();
        setupRevealsAndLens(hero);
      },
      10000
    );

    /* Watch for late-appearing content (e.g. the download button after a
       successful dub) and animate it in with Motion. */
    var mo = new MutationObserver(function () {
      if (window.__AWD_ANIMATE_RESULT__) window.__AWD_ANIMATE_RESULT__();
    });
    mo.observe(doc.body, { childList: true, subtree: true });
  }

  if (doc.readyState === "complete" || doc.readyState === "interactive") {
    setTimeout(boot, 30);
  } else {
    doc.addEventListener("DOMContentLoaded", boot);
  }
})();
