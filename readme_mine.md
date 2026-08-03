# 🎬 AudioDub (NaturalDub-AI Cinematic Studio)

Welcome to **AudioDub** (also known as *NaturalDub-AI Cinematic Studio*), an advanced, enterprise-grade autonomous video localization and voice cloning studio. This system takes an English video, extracts and separates its audio, transcribes and translates the speech, clones the original speaker's voice in a zero-shot manner, aligns the synthetic speech temporally to the video timeline, and mixes it back with cinematic background scores using professional digital signal processing (DSP) filters.

---

## 📖 Table of Contents
1. [Project Overview & Key Solved Problems](#1-project-overview)
2. [Dual-Virtual-Environment Architecture](#2-dual-virtual-environment-architecture)
3. [End-to-End Pipeline Stages](#3-end-to-end-pipeline-stages)
4. [Double UI Ecosystem (Node.js & Streamlit)](#4-double-ui-ecosystem)
5. [Codebase & File Structure](#5-codebase--file-structure)
6. [Step-by-Step Installation & Setup](#6-step-by-step-installation--setup)
7. [Running the Project](#7-running-the-project)
8. [Pipeline Deep-Dive & Algorithms](#8-pipeline-deep-dive)

---

## 1. Project Overview

Manual video dubbing in studios is expensive, slow, and non-scalable. Naive automated systems fail due to:
* **Acoustic Disconnect:** Standard Text-to-Speech (TTS) voices sound robotic and strip the original speaker's vocal timbre.
* **Temporal Desynchronization:** Hindi translations typically take 15–30% more time to speak than English sentences. Naive translation causes dialogue to collide or overflow into unrelated scenes.
* **Dynamic Range Destruction:** Replacing the original audio track completely deletes the background music, atmospheric effects, and ambient sounds.

**AudioDub solves this** by orchestrating deep learning models (Faster-Whisper, Demucs, Coqui XTTSv2) and FFmpeg filtergraphs into a fully automated, state-managed pipeline.

---

## 2. Dual-Virtual-Environment Architecture

To prevent dependency hell, Python version mismatches, and GPU/memory leaks, this project leverages a decoupled **Dual-Virtual-Environment** design:

1. **Main Environment (`.venv` - Python 3.12)**
   * Manages the Streamlit UI, Express/FastAPI gateway orchestration, and general DSP utilities.
   * Runs the master [DubbingPipeline](file:///d:/10/proj/AudioDub/pipeline/dubbing_pipeline.py) orchestrator.
2. **XTTS Environment (`.venv-xtts` - Python 3.11)**
   * Runs the [xtts_worker.py](file:///d:/10/proj/AudioDub/pipeline/stages/xtts_worker.py) subprocess.
   * Isolates PyTorch, CUDA, and Coqui TTS dependencies.
   * Prevents GPU Out-Of-Memory (OOM) crashes by executing speech synthesis inside a separate process lifecycle that frees resources immediately upon exit.

---

## 3. End-to-End Pipeline Stages

The video dubbing process runs through the following sequential stages, orchestrated by [dubbing_pipeline.py](file:///d:/10/proj/AudioDub/pipeline/dubbing_pipeline.py):

```mermaid
graph TD
    A[Input Video] -->|Extract Audio| B(Original WAV)
    B -->|Demucs Source Separation| C[Vocals.wav]
    B -->|Demucs Source Separation| D[Background.wav]
    C -->|Faster-Whisper Transcription| E[English Transcript JSON]
    E -->|GoogleTranslator| F[Hindi Translation JSON]
    F -->|Reference Extractor| G[Voice Reference Snippets]
    G -->|Subprocess Coqui XTTSv2| H[Synthetic Hindi WAVs]
    H -->|Timing Optimizer: FFmpeg atempo| I[Speed-Scaled Hindi WAVs]
    I -->|Audio Aligner: FFmpeg adelay| J[Full Dialogue Track]
    J -->|Mastering Mixer: Sidechain Ducking| K[Final Mixed WAV]
    K -->|Video Multiplexer: Stream Copy| L[Output Dubbed Video]
```

1. **Audio Extraction:** [FFmpegService.extract_audio](file:///d:/10/proj/AudioDub/services/ffmpeg_service.py) separates the audio stream from the container.
2. **Source Separation:** [SourceSeparator](file:///d:/10/proj/AudioDub/pipeline/stages/source_separator.py) uses Demucs to isolate vocals (`vocals.wav`) and cinematic background tracks (`no_vocals.wav`).
3. **Speech Transcription:** [Transcriber](file:///d:/10/proj/AudioDub/pipeline/stages/transcriber.py) utilizes Faster-Whisper to transcribe vocal audio and groups timestamps using a custom semantic segment merging algorithm.
4. **Text Translation:** [TranslatorService](file:///d:/10/proj/AudioDub/pipeline/stages/translator.py) uses the Google Translate API via deep-translator to convert dialogue.
5. **Reference Extraction:** [ReferenceExtractor](file:///d:/10/proj/AudioDub/pipeline/stages/reference_extractor.py) clips vocal snippets matching the speaker's segments to feed XTTSv2.
6. **XTTS Voice Cloning:** [TTSGenerator](file:///d:/10/proj/AudioDub/pipeline/stages/tts_generator.py) spawns an isolated subprocess invoking [xtts_worker.py](file:///d:/10/proj/AudioDub/pipeline/stages/xtts_worker.py) in the Python 3.11 environment to clone the voices.
7. **Timing Optimization:** [TimingOptimizer](file:///d:/10/proj/AudioDub/pipeline/stages/timing_optimizer.py) measures synthetic speech duration and applies an FFmpeg `atempo` speed-filter (clamped at `1.15x` speedup) if speech overflows the scene duration.
8. **Audio Timeline Alignment:** [AudioAligner](file:///d:/10/proj/AudioDub/pipeline/stages/audio_aligner.py) structures a complex FFmpeg filtergraph utilizing `adelay` and `amix` to position synthetic speech clips perfectly on top of a silent baseline audio track.
9. **Cinematic Mix & Sidechain Ducking:** [FFmpegService.mix_audio](file:///d:/10/proj/AudioDub/services/ffmpeg_service.py) automatically matches target voice loudness and applies sidechain compression to duck the background music by 65% when dialogue is spoken.
10. **Video Multiplexing:** [FFmpegService.render_video](file:///d:/10/proj/AudioDub/services/ffmpeg_service.py) merges the final mastered mix back with the original video stream without re-encoding video frames (`-c:v copy`), maintaining lossless visual quality.

---

## 4. Double UI Ecosystem

The studio offers two advanced frontends depending on the deployment use-case:

### A. The Cinematic Filmmaker Studio (Express / Node.js Backend)
* **Location:** [app/node_app/](file:///d:/10/proj/AudioDub/app/node_app)
* **Frontend:** Responsive vanilla HTML/CSS/JS dashboard under [app/node_app/public/](file:///d:/10/proj/AudioDub/app/node_app/public). Features a custom glassmorphism style UI, particle background effects, real-time logging, and interactive charts.
* **Communication:** SSE (Server-Sent Events) live updates. The server spawns [run_cli.py](file:///d:/10/proj/AudioDub/pipeline/run_cli.py) as a child process and pipes standard output to feed client logs and progress bars.

### B. The AI Research Dashboard (Streamlit Frontend)
* **Location:** [app/frontend/](file:///d:/10/proj/AudioDub/app/frontend)
* **Frontend:** A Streamlit page ([streamlit_app.py](file:///d:/10/proj/AudioDub/app/frontend/streamlit_app.py)) injected with custom GSAP animations, Lenis smooth scrolling, and LiquidGL canvas overlays. Great for immediate python testing and ML pipeline research.

---

## 5. Codebase & File Structure

Here is the master layout of the workspace:

```text
AudioDub/
├── .venv/                         # Python 3.12 Main Environment
├── .venv-xtts/                    # Python 3.11 XTTS Worker Environment
├── node_dist/                     # Local Node.js Engine distribution
├── config.py                      # Core directories setup (Pydantic / path config)
├── run.py                         # Startup script (Starts Express app and launches browser)
├── requirements.txt               # Main python packages (fastapi, streamlit, etc.)
├── app/
│   ├── frontend/
│   │   ├── streamlit_app.py       # Streamlit UI
│   │   └── assets/                # Custom animations, javascript and css files
│   └── node_app/
│       ├── server.js              # Express API Server and process manager
│       └── public/
│           ├── index.html         # Filmmaker UI template
│           ├── app.js             # SSE state management and UI interactivity
│           └── style.css          # Glassmorphism studio stylesheet
├── pipeline/
│   ├── run_cli.py                 # CLI wrapper to trigger the pipeline
│   ├── dubbing_pipeline.py        # Master pipeline coordinator
│   └── stages/
│       ├── source_separator.py    # Vocal and BGM separator (Demucs wrapper)
│       ├── transcriber.py         # Faster-Whisper + Semantic Segment Merging
│       ├── translator.py          # Google Translator interface
│       ├── reference_extractor.py # Voice cloning snippet generator
│       ├── tts_generator.py       # XTTS subprocess manager / Edge-TTS / ElevenLabs client
│       ├── xtts_worker.py         # Subprocess loader for PyTorch + XTTSv2 voice cloning
│       ├── timing_optimizer.py    # FFmpeg speech-rate duration normalizer
│       └── audio_aligner.py       # Timeline layout compiler (FFmpeg adelay/amix)
├── services/
│   ├── ffmpeg_service.py          # Audio and Video FFmpeg operations wrapper
│   └── file_service.py            # Project directories scaffolding generator
└── data/                          # Workspace store
    ├── uploads/                   # Ephemeral upload folder
    └── projects/                  # Workspace folders containing intermediates per UUID job
```

---

## 6. Step-by-Step Installation & Setup

Ensure you have **FFmpeg** and **Python** installed on your system PATH.

### 1. Initialize the Main Python 3.12 Environment
```bash
# Navigate to the project root directory
cd d:\10\proj\AudioDub

# Create the virtual environment
python -m venv .venv

# Activate the virtual environment
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# Linux / macOS:
source .venv/bin/activate

# Install main requirements
pip install -r requirements.txt
```

### 2. Initialize the Python 3.11 XTTS Environment
```bash
# Create the isolated environment for the TTS models (requires Python 3.11)
# Note: You must run this using a Python 3.11 executable path
C:\Path\To\Python311\python.exe -m venv .venv-xtts

# Activate it
.venv-xtts\Scripts\Activate.ps1

# Install Torch and Coqui TTS library
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118  # For GPU CUDA
# Or for CPU-only execution:
pip install torch torchvision torchaudio
pip install tts
```

### 3. Setup Configuration Variables
Create a `.env` file in the project root:
```env
DATA_DIR=data
ELEVENLABS_API_KEY=your_optional_elevenlabs_api_key
```

---

## 7. Running the Project

### Launch the Filmmaker Studio App (Recommended)
This fires up the Express server on port `3000` and automatically opens a browser dashboard:
```bash
# Deactivate any active venv, then execute the runner:
python run.py
```

### Launch the Streamlit Research UI
```bash
# Activate main .venv
.venv\Scripts\Activate.ps1

# Run the frontend server
streamlit run app/frontend/streamlit_app.py
```

### Run the Pipeline directly from the CLI
```bash
# Activate main .venv
.venv\Scripts\Activate.ps1

# Trigger full dubbing pipeline
python pipeline/run_cli.py --video "C:\path\to\video.mp4" --tts "local_clone"
```

---

## 8. Pipeline Deep-Dive & Algorithms

### Semantic Segment Merging ([transcriber.py](file:///d:/10/proj/AudioDub/pipeline/stages/transcriber.py))
Whisper transcribes speech in arbitrary snippets (sometimes only a few words). To make translation flow naturally and prevent the voice synthesizer from dropping words or hallucinating, segments are accumulated and merged if:
1. Trimmed text ends with a punctuation mark (`.`, `!`, `?`).
2. The duration of silence before the next word starts is greater than `0.5 seconds`.
3. The accumulated segment duration exceeds `8.0 seconds`.

### Time-Domain Speed Optimizer ([timing_optimizer.py](file:///d:/10/proj/AudioDub/pipeline/stages/timing_optimizer.py))
If the translated sentence duration exceeds the original speech slot by more than `15%`, it adjusts the playback speed:
$$\text{speed\_ratio} = \min\left(\frac{T_{tts}}{T_{original}}, 1.15\right)$$
It generates a new audio file using FFmpeg's `-filter:a atempo=speed_ratio`. By clamping at a maximum speed of `1.15x`, the audio avoids sounding unnatural or "chipmunk-like".

### Sidechain Ducking Mastering ([ffmpeg_service.py](file:///d:/10/proj/AudioDub/services/ffmpeg_service.py))
Dialogue should stand out from music. The system programmatically measures the volume of the dialogue track and adjusts it to match the vocal volume of the source track. Background tracks are compressed whenever speech is active:
```text
sidechaincompress=threshold=0.03:ratio=4.0:attack=5:release=200
```
This reduces the volume of background track streams instantly by 65% when a speaker speaks, then restores it smoothly over `200ms` when they finish.
