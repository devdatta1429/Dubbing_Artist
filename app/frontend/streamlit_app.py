import streamlit as st
import streamlit.components.v1 as components
import tempfile
from pathlib import Path
import os
import sys
import json

# Add root directory to path to allow absolute imports
root_path = Path(__file__).resolve().parent.parent.parent
sys.path.append(str(root_path))

from pipeline.dubbing_pipeline import DubbingPipeline

# ---------------------------------------------------------------------------
# Asset paths — everything the effects layer needs lives in ./assets next to
# this file. Keep that folder alongside streamlit_app.py wherever it's run.
# ---------------------------------------------------------------------------
ASSETS = Path(__file__).resolve().parent / "assets"
VENDOR = ASSETS / "vendor"

st.set_page_config(page_title="AI Video Dubbing", page_icon="🎬", layout="wide")


# ---------------------------------------------------------------------------
# Effects layer — CSS + JS injection
#
# Streamlit's st.markdown(unsafe_allow_html=True) inserts raw HTML into the
# real page DOM (not an iframe), which is exactly what we want for a <style>
# tag — but browsers never execute <script> tags inserted that way (it's a
# standard DOM security behaviour, nothing to do with Streamlit). To run real,
# persistent JavaScript against the actual page — global cursor glow, Lenis
# smooth-scrolling the real scroll container, liquidGL refracting the real
# DOM — we instead render a tiny, zero-height st.components.v1.html() iframe
# whose only job is to reach into window.parent.document and create genuine
# <script> elements there via createElement/appendChild, which DO execute.
#
# That injector script is guarded by a flag on window.parent, so even though
# Streamlit re-runs this function on every rerun, the heavy work (loading
# GSAP/Lenis/liquidGL/etc. and wiring up all the effects) only happens once
# per browser session.
# ---------------------------------------------------------------------------

def inject_css():
    css = (ASSETS / "effects.css").read_text(encoding="utf-8")
    # Called every rerun on purpose: Streamlit only keeps markdown elements
    # that are actually re-emitted each run, so re-issuing this cheap <style>
    # block keeps the theme alive across interactions.
    st.markdown(f"<style>{css}</style>", unsafe_allow_html=True)


def _no_close_script(js: str) -> str:
    """Defensively break up any literal '</script' inside embedded JS so it
    can't prematurely terminate the outer <script> tag it's embedded in."""
    return js.replace("</script", "<\\/script")


def inject_js():
    if st.session_state.get("awd_js_injected"):
        return
    st.session_state["awd_js_injected"] = True

    liquidgl_js = _no_close_script((VENDOR / "liquidGL.js").read_text(encoding="utf-8"))
    html2canvas_js = _no_close_script((VENDOR / "html2canvas.min.js").read_text(encoding="utf-8"))
    waveform_json = (ASSETS / "waveform.json").read_text(encoding="utf-8")
    effects_js = (ASSETS / "effects.js").read_text(encoding="utf-8")
    effects_js = _no_close_script(effects_js.replace("__WAVEFORM_JSON__", waveform_json))
    hero3d_js = _no_close_script((ASSETS / "hero3d.js").read_text(encoding="utf-8"))
    motion_js = _no_close_script((ASSETS / "motion-interactions.js").read_text(encoding="utf-8"))

    bootstrap = f"""
    <script>
    (function() {{
      var P = window.parent;
      if (!P || P.__AWD_BOOTSTRAPPED__) return;
      P.__AWD_BOOTSTRAPPED__ = true;
      var doc = P.document;

      function addScript(opts, cb) {{
        var s = doc.createElement('script');
        if (opts.type) s.type = opts.type;
        if (opts.src) {{
          s.src = opts.src;
          s.onload = cb;
          s.onerror = function() {{ console.warn('AI Dubbing FX: failed to load', opts.src); cb(); }};
          doc.head.appendChild(s);
        }} else {{
          s.text = opts.text;
          doc.head.appendChild(s);
          cb();
        }}
      }}

      // Strict dependency order: html2canvas -> liquidGL -> gsap -> ScrollTrigger
      // -> Lenis -> lottie -> our effects.js -> the two ES module scripts.
      addScript({{ text: {json.dumps(html2canvas_js)} }}, function() {{
      addScript({{ text: {json.dumps(liquidgl_js)} }}, function() {{
      addScript({{ src: "https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js" }}, function() {{
      addScript({{ src: "https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js" }}, function() {{
      addScript({{ src: "https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js" }}, function() {{
      addScript({{ src: "https://cdn.jsdelivr.net/npm/lottie-web@5/build/player/lottie.min.js" }}, function() {{
      addScript({{ text: {json.dumps(effects_js)} }}, function() {{
      addScript({{ type: "module", text: {json.dumps(hero3d_js)} }}, function() {{
      addScript({{ type: "module", text: {json.dumps(motion_js)} }}, function() {{
      }}); }}); }}); }}); }}); }}); }}); }}); }});
    }})();
    </script>
    """
    # st.iframe (>=1.56) is the current API; components.v1.html is deprecated
    # and slated for removal, so we prefer st.iframe and only fall back for
    # older Streamlit installs.
    if hasattr(st, "iframe"):
        st.iframe(bootstrap, height=1)  # st.iframe requires a positive height
    else:
        components.html(bootstrap, height=0, width=0)


inject_css()
inject_js()

# ---------------------------------------------------------------------------
# Hero section — fully custom markup (gradient mesh, particles, floating 3D
# object, cursor spotlight, Lottie waveform badge, liquidGL stat panel).
# Static content only, so it's present from the very first paint.
# ---------------------------------------------------------------------------
st.markdown(
    """
    <div class="awd-hero">
      <div class="awd-mesh"></div>
      <div class="awd-noise"></div>
      <div class="awd-spotlight"></div>
      <canvas class="awd-particles"></canvas>
      <div class="awd-three"></div>

      <div class="awd-hero-inner">
        <span class="awd-eyebrow"><span id="awd-lottie"></span>&nbsp;A DEVDATTA THORAT PRODUCTION</span>
        <h1 class="hero-title">AudioDub Studio</h1>
        <p class="hero-sub">Cinematic Zero-Shot AI Dubbing & Voice Cloning.<br/>Upload an English film or video and generate a broadcast-quality Hindi mix with original emotional cadence.</p>
        <div class="awd-hero-cta liquidGL">
          <div class="awd-glass-content awd-hero-panel">
            <span class="stat">EN → HI</span>
            <div class="stat-label">Studio Pipeline</div>
          </div>
        </div>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

# ---------------------------------------------------------------------------
# Upload & configure — real Streamlit widgets, wrapped in a liquidGL glass
# card. The invisible anchor div lets the effects layer find this exact
# Streamlit block and promote it to a glass target (see wireGlassAnchors in
# assets/effects.js) — Python can't add a CSS class to a container directly.
# ---------------------------------------------------------------------------
with st.container():
    st.markdown('<div class="awd-anchor" data-anchor="upload"></div>', unsafe_allow_html=True)
    st.markdown('<div class="awd-section-heading"><span class="dot"></span>Configure &amp; Upload</div>', unsafe_allow_html=True)

    uploaded_file = st.file_uploader("Upload English Video (MP4, MKV, MOV)", type=["mp4", "mkv", "mov"])

    if uploaded_file is not None:
        st.video(uploaded_file)

        col1, col2 = st.columns(2)
        with col1:
            st.selectbox("Source Language", ["English"])
            st.selectbox("Target Language", ["Hindi"])
        with col2:
            st.selectbox("Text Source", ["Auto (Whisper)"])
            tts_option = st.selectbox(
                "TTS Provider",
                ["ElevenLabs (Premium)", "Local Voice Clone (XTTS)", "Edge-TTS (Local)"],
            )

            if "ElevenLabs" in tts_option:
                tts_provider = "elevenlabs"
            elif "Local Voice Clone" in tts_option:
                tts_provider = "local_clone"
            else:
                tts_provider = "edge-tts"

        if st.button("Start Dubbing", type="primary"):
            with st.spinner("Processing video... This may take a few minutes depending on the video length."):
                with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as tmp_file:
                    tmp_file.write(uploaded_file.getvalue())
                    tmp_video_path = Path(tmp_file.name)

                try:
                    pipeline = DubbingPipeline()
                    output_video_path = pipeline.run_phase_1(tmp_video_path, tts_provider=tts_provider)
                    st.session_state["awd_result_path"] = str(output_video_path)
                    st.session_state["awd_result_error"] = None
                except Exception as e:
                    st.session_state["awd_result_path"] = None
                    st.session_state["awd_result_error"] = str(e)
                finally:
                    if tmp_video_path.exists():
                        os.remove(tmp_video_path)

# ---------------------------------------------------------------------------
# Result — plain CSS glass (backdrop-filter), not a WebGL liquidGL target.
# This card's contents legitimately change shape (placeholder -> video ->
# download button -> error), and liquidGL takes a single DOM snapshot per
# session; re-snapshotting on every state change added real complexity for
# a card that already looks great with a soft blur. The download button
# still gets its own little Motion pop-in when it first appears.
# ---------------------------------------------------------------------------
with st.container():
    st.markdown('<div class="awd-anchor" data-anchor="results"></div>', unsafe_allow_html=True)
    st.markdown('<div class="awd-section-heading"><span class="dot"></span>Result</div>', unsafe_allow_html=True)

    result_path = st.session_state.get("awd_result_path")
    result_error = st.session_state.get("awd_result_error")

    if result_error:
        st.error(f"An error occurred during dubbing: {result_error}")
    elif result_path and Path(result_path).exists():
        st.success("Dubbing Complete!")
        st.video(result_path)
        with open(result_path, "rb") as file:
            st.download_button(
                label="Download Dubbed Video",
                data=file,
                file_name="hindi_dubbed_video.mp4",
                mime="video/mp4",
            )
    else:
        st.markdown(
            '<p style="color:#9a9ab3;margin:0;">Your Hindi-dubbed video will appear here once processing finishes.</p>',
            unsafe_allow_html=True,
        )

st.markdown('<div class="awd-footer">Directed & Engineered by <strong>Devdatta Thorat</strong> &middot; Built with liquidGL &middot; GSAP &middot; Lenis &middot; Three.js</div>', unsafe_allow_html=True)
