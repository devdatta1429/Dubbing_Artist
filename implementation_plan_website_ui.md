# Implementation Plan: Premium Hollywood Cinematic Redesign

We will transform the NaturalDub-AI Filmmaker Studio Dashboard into a premium Apple-inspired / luxury IMAX SaaS dashboard. 

> [!IMPORTANT]
> All existing HTML selectors, JavaScript logic, media controls, and EventSource pipeline hooks will remain 100% untouched to preserve dashboard functionality.

---

## User Review Required
- **Background Video Source**: We will use the recently uploaded video `/uploads/976c838e-a72e-42cf-8175-e925db28308c.mp4` as the fixed looping background.
- **Glassmorphism Contrast**: To ensure the text remains legible over the moving video, we will apply a dark overlay:
  `linear-gradient(rgba(5,8,15,0.72), rgba(8,10,18,0.80))`
  along with a `backdrop-filter: blur(22px) saturate(180%)` on all panels.

---

## Proposed Changes

### 1. HTML Layer (`index.html`)
- **[MODIFY]** [index.html](file:///d:/10/proj/AudioDub/app/node_app/public/index.html)
  - Insert a background `<video>` element with `autoplay`, `muted`, `loop`, `playsinline` attributes right inside the `<body>` tag.
  - Insert a `.video-overlay` element to apply the dark cinematic gradient.
  - Hide the original WebGL `<canvas>` element visually (using CSS) to let the video shine through while keeping Three.js from throwing console errors.

### 2. Styling System (`style.css`)
- **[MODIFY]** [style.css](file:///d:/10/proj/AudioDub/app/node_app/public/style.css)
  - **Background & Film Borders**: Style the looping video, overlay, and replace the solid poster border with a thin glass border.
  - **Glassmorphism Panels**: Redesign `.config-card`, `.action-card`, `.workspace-card`, and the bottom grid workstation cards with:
    - `background: rgba(18, 20, 28, 0.35)`
    - `backdrop-filter: blur(22px) saturate(180%)`
    - `border: 1px solid rgba(255, 255, 255, 0.12)`
    - `box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45)`
    - `border-radius: 24px`
  - **Hover Animations**: Add smooth card lift transitions (`transform: translateY(-4px)`) and border-illumination highlights.
  - **Typography**: Apply heavy-weight headers in `Inter`, customize tracking/letter-spacing, and map font opacity colors (`rgba(255,255,255,.75)` for secondary text and `rgba(255,255,255,.45)` for muted labels).
  - **Premium Buttons**:
    - Style `.btn-primary` with a glass orange/gold gradient, hover lift, and glow.
    - Style control elements (radio controls, checkboxes, sliders) with active/focus glowing rings.
  - **Pipeline timeline nodes**: Style progress markers into connected nodes with glowing indicators (`#34D399` on complete, pulsing amber on review gate, pulsing blue/indigo on model running).
  - **Streaming Video Players**: Apply rounded corners, inner shadow, and clean styling to original and cloned playback boxes.

---

## Verification Plan

### Manual Verification
- We will deploy the dashboard to port `3000` and use the browser subagent to verify the layout, card dimensions, button styles, and theme toggling.
- Check the console logs of the browser to ensure Three.js background variables do not throw any exceptions.
