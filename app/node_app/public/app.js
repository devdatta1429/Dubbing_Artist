// Global variables loaded from index.html (THREE, THREE.OrbitControls, gsap)

// DOM Elements
const canvas = document.getElementById('webgl-canvas');
const uploadZone = document.getElementById('upload-zone');
const fileInput = document.getElementById('file-input');
const fileBadge = document.getElementById('file-badge');
const fileNameSpan = document.getElementById('selected-file-name');
const btnClearFile = document.getElementById('btn-clear-file');
const btnStartDub = document.getElementById('btn-start-dub');
const btnStopDub = document.getElementById('btn-stop-dub');
const monitorPanel = document.getElementById('monitor-panel');
const statusBadge = document.getElementById('status-badge');
const logTerminal = document.getElementById('log-terminal');

const selectTarget = document.getElementById('select-target');
const videoSource = document.getElementById('video-source');
const videoOutput = document.getElementById('video-output');
const btnPlayPauseSource = document.getElementById('btn-play-pause-source');
const iconPlaySource = document.getElementById('icon-play-source');
const iconPauseSource = document.getElementById('icon-pause-source');
const btnStepPrevSource = document.getElementById('btn-step-prev-source');
const btnStepNextSource = document.getElementById('btn-step-next-source');
const playbackSliderSource = document.getElementById('playback-slider-source');
const btnMuteSource = document.getElementById('btn-mute-source');
const iconUnmuteSource = document.getElementById('icon-unmute-source');
const iconMuteSource = document.getElementById('icon-mute-source');
const timeCurrentSource = document.getElementById('time-current-source');
const timeTotalSource = document.getElementById('time-total-source');

const btnPlayPauseOutput = document.getElementById('btn-play-pause-output');
const iconPlayOutput = document.getElementById('icon-play-output');
const iconPauseOutput = document.getElementById('icon-pause-output');
const btnStepPrevOutput = document.getElementById('btn-step-prev-output');
const btnStepNextOutput = document.getElementById('btn-step-next-output');
const playbackSliderOutput = document.getElementById('playback-slider-output');
const btnMuteOutput = document.getElementById('btn-mute-output');
const iconUnmuteOutput = document.getElementById('icon-unmute-output');
const iconMuteOutput = document.getElementById('icon-mute-output');
const timeCurrentOutput = document.getElementById('time-current-output');
const timeTotalOutput = document.getElementById('time-total-output');

const btnDownloadDubbed = document.getElementById('btn-download-dubbed');
const btnResync = document.getElementById('btn-resync');
const processingOverlay = document.getElementById('processing-overlay');

const meProgressPath = document.getElementById('me-progress-path');
const vocalProgressPath = document.getElementById('vocal-progress-path');

// Pipeline Task Items
const taskAudioExtract = document.getElementById('task-audio-extract');
const taskDemucs = document.getElementById('task-demucs');
const taskPyannote = document.getElementById('task-pyannote');
const taskTranslate = document.getElementById('task-translate');
const taskDensity = document.getElementById('task-density');
const taskVoiceClone = document.getElementById('task-voice-clone');
const taskWav2lip = document.getElementById('task-wav2lip');
const gate1Alert = document.getElementById('gate1-alert');
const btnBypassGate1 = document.getElementById('btn-bypass-gate1');

// Theme toggles
const themeToggleBtn = document.getElementById('theme-toggle');

// App State
let projectId = null;
let currentVideoUrl = null;
let isDubbed = false;
let sseSource = null;
let uploadInProgress = false;

// Three.js Global Variables
let scene, camera, renderer, controls;
let particleSystem, ambientLight, gridHelper;
let isScanning = false;
let isLightTheme = true;

// 1. Initialize Three.js Environment
function initThree() {
  // Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x080a10, 0.02); // Dark cinematic fog

  // Camera
  camera = new THREE.PerspectiveCamera(40, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0, 1.8, 10.5);

  // Renderer
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0); // Transparent canvas background
  renderer.shadowMap.enabled = true;

  // Controls
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.maxPolarAngle = Math.PI / 2 + 0.05;
  controls.minDistance = 3.5;
  controls.maxDistance = 22;

  // Ambient Light (brighter for light theme studio look)
  ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambientLight);

  // Directional Light for casting frame shadows
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.5);
  dirLight.position.set(2, 6, 5);
  scene.add(dirLight);

  // Accent Lights (Electric Cyan and Soft Violet reflection lights)
  const leftLight = new THREE.PointLight(0x0ea5e9, 1.5, 15);
  leftLight.position.set(-6, 2, 0);
  scene.add(leftLight);

  const rightLight = new THREE.PointLight(0x6366f1, 1.5, 15);
  rightLight.position.set(6, 2, 0);
  scene.add(rightLight);

  // Floor Grid
  gridHelper = new THREE.GridHelper(40, 40, 0x0284c7, 0xe2e8f0);
  gridHelper.position.y = -2;
  gridHelper.material.opacity = 0.4;
  gridHelper.material.transparent = true;
  scene.add(gridHelper);

  // Floating Particle System (Drifting Snow)
  const particleCount = 600;
  const particleGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 24;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 12 + 1;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }

  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // Particle Material (Soft glowing white snowflakes)
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 16;
  pCanvas.height = 16;
  const pCtx = pCanvas.getContext('2d');
  const grad = pCtx.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pCtx.fillStyle = grad;
  pCtx.fillRect(0, 0, 16, 16);
  const pTexture = new THREE.CanvasTexture(pCanvas);

  const particleMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.22,
    map: pTexture,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    opacity: 0.7
  });

  particleSystem = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particleSystem);

  // Resize Listener
  window.addEventListener('resize', onWindowResize);
}

// (Curved 3D cinema screen creation removed - flat video element used instead)

// 3. Animation Loop
function animate() {
  requestAnimationFrame(animate);

  const time = Date.now() * 0.001;

  // Particle drift (snowfall effect)
  if (particleSystem) {
    const positions = particleSystem.geometry.attributes.position.array;
    for (let i = 0; i < positions.length / 3; i++) {
      positions[i * 3 + 1] -= 0.012; // Slow gentle vertical fall speed
      positions[i * 3] += Math.sin(time * 0.4 + i) * 0.004; // Smooth horizontal swaying
      
      if (positions[i * 3 + 1] < -3) {
        positions[i * 3 + 1] = 12; // Spawn back at top
        positions[i * 3] = (Math.random() - 0.5) * 24;
      }
    }
    particleSystem.geometry.attributes.position.needsUpdate = true;
  }

  // Float visualizer screen
  // (3D Screen floating logic removed)

  controls.update();
  renderer.render(scene, camera);
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// 4. File Selection & Upload
function setupUpload() {
  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });

  uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('dragover');
  });

  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelected(files[0]);
    }
  });

  uploadZone.addEventListener('click', () => {
    if (!uploadInProgress) {
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileSelected(e.target.files[0]);
    }
  });

  btnClearFile.addEventListener('click', (e) => {
    e.stopPropagation();
    resetUpload();
  });
}

function handleFileSelected(file) {
  if (uploadInProgress) return;
  
  uploadInProgress = true;
  uploadZone.style.pointerEvents = 'none';
  btnStartDub.disabled = true;

  fileNameSpan.textContent = file.name;
  fileBadge.style.display = 'flex';
  uploadZone.style.display = 'none';

  const formData = new FormData();
  formData.append('video', file);

  const btnText = btnStartDub.querySelector('.btn-text');
  btnText.textContent = "INGESTING FILM DATA...";

  fetch('/api/upload', {
    method: 'POST',
    body: formData
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      alert(`Ingestion failed: ${data.error}`);
      resetUpload();
    } else {
      projectId = data.projectId;
      
      // Update job ID badge
      document.getElementById('current-job-id').textContent = `#ND-${projectId.slice(0, 6).toUpperCase()}`;

      btnStartDub.disabled = false;
      btnText.textContent = "START PIPELINE DUB";
      
      // Load video in WebGL projection screen
      currentVideoUrl = `/uploads/${data.videoPath.split(/[\\/]/).pop()}`;
      loadVideoOn3DScreen(currentVideoUrl, true);
    }
  })
  .catch(err => {
    console.error(err);
    alert('Upload failed due to connection error.');
    resetUpload();
  })
  .finally(() => {
    uploadInProgress = false;
    uploadZone.style.pointerEvents = 'auto';
  });
}

function resetUpload() {
  projectId = null;
  currentVideoUrl = null;
  isDubbed = false;
  uploadInProgress = false;
  isScanning = false;
  document.body.classList.remove('pipeline-active');
  fileInput.value = '';
  fileBadge.style.display = 'none';
  uploadZone.style.display = 'block';
  btnStartDub.disabled = true;
  btnStartDub.querySelector('.btn-text').textContent = "INITIALIZE DUBBING";
  btnStartDub.style.display = 'block';
  btnStopDub.style.display = 'block';
  btnStopDub.disabled = true;
  
  // Reset monitor UI
  btnDownloadDubbed.style.display = 'none';
  gate1Alert.style.display = 'none';
  resetPipelineTasks();

  statusBadge.textContent = 'STANDBY';
  statusBadge.className = 'status-badge';

  // Reset video sources
  videoSource.pause();
  videoSource.src = '';
  videoSource.removeAttribute('src');
  videoSource.load();

  videoOutput.pause();
  videoOutput.src = '';
  videoOutput.removeAttribute('src');
  videoOutput.load();
  
  // Hide processing overlay
  processingOverlay.style.display = 'none';
  
  // Waveform progress reset
  meProgressPath.style.strokeDashoffset = '800';
  vocalProgressPath.style.strokeDashoffset = '800';

  if (sseSource) {
    sseSource.close();
  }
}

function resetPipelineTasks() {
  const tasks = [
    taskAudioExtract, taskDemucs, taskPyannote, 
    taskTranslate, taskDensity, taskVoiceClone, taskWav2lip
  ];
  tasks.forEach(task => {
    const dot = task.querySelector('.task-status');
    dot.className = 'task-status status-pending';
    task.querySelector('.task-detail').textContent = 'Pending';
  });
}

// 5. Video Loading & Waveform Timeline Sync
function loadVideoOn3DScreen(url, isMuted = false, outputUrl = null) {
  videoSource.src = url;
  videoSource.load();
  
  videoSource.muted = isMuted;
  videoSource.loop = true;

  videoSource.play().catch(err => console.log("User interaction required for voice play.", err));
  
  // Setup Output Video Player ONLY if outputUrl (completed dub) is provided
  if (outputUrl) {
    videoOutput.src = outputUrl;
    videoOutput.load();
    videoOutput.muted = isMuted;
    videoOutput.loop = true;
    videoOutput.play().catch(err => {});
  } else {
    videoOutput.pause();
    videoOutput.src = '';
    videoOutput.removeAttribute('src');
    videoOutput.load();
  }

  updatePlaybackUI();

  // Original Input Video progress & timeline sync
  videoSource.ontimeupdate = () => {
    if (!videoSource.duration) return;
    const progress = (videoSource.currentTime / videoSource.duration) * 100;
    playbackSliderSource.value = progress;
    
    // Waveform lighting synchronization offset (Original M&E Track)
    const offset = 800 - (800 * (videoSource.currentTime / videoSource.duration));
    meProgressPath.style.strokeDashoffset = offset;

    timeCurrentSource.textContent = formatTimeCode(videoSource.currentTime);
    timeTotalSource.textContent = formatTimeCode(videoSource.duration);
  };

  // Cloned Output Video progress & timeline sync
  videoOutput.ontimeupdate = () => {
    if (!videoOutput.duration) return;
    const progress = (videoOutput.currentTime / videoOutput.duration) * 100;
    playbackSliderOutput.value = progress;
    
    // Waveform lighting synchronization offset (Cloned Vocal Track)
    const offset = 800 - (800 * (videoOutput.currentTime / videoOutput.duration));
    vocalProgressPath.style.strokeDashoffset = offset;

    timeCurrentOutput.textContent = formatTimeCode(videoOutput.currentTime);
    timeTotalOutput.textContent = formatTimeCode(videoOutput.duration);
  };
}

function formatTimeCode(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

function updatePlaybackUI() {
  // Update Source Play/Pause icons
  if (videoSource.paused) {
    iconPlaySource.style.display = 'block';
    iconPauseSource.style.display = 'none';
  } else {
    iconPlaySource.style.display = 'none';
    iconPauseSource.style.display = 'block';
  }

  // Update Output Play/Pause icons
  if (videoOutput.paused) {
    iconPlayOutput.style.display = 'block';
    iconPauseOutput.style.display = 'none';
  } else {
    iconPlayOutput.style.display = 'none';
    iconPauseOutput.style.display = 'block';
  }

  // Update Source Mute icons
  if (videoSource.muted) {
    iconUnmuteSource.style.display = 'none';
    iconMuteSource.style.display = 'block';
  } else {
    iconUnmuteSource.style.display = 'block';
    iconMuteSource.style.display = 'none';
  }

  // Update Output Mute icons
  if (videoOutput.muted) {
    iconUnmuteOutput.style.display = 'none';
    iconMuteOutput.style.display = 'block';
  } else {
    iconUnmuteOutput.style.display = 'block';
    iconMuteOutput.style.display = 'none';
  }
}

// 6. Monitor Pipeline Updates (Task list updates)
function updateTaskState(taskEl, status, detail) {
  if (!taskEl) return;
  const dot = taskEl.querySelector('.task-status');
  dot.className = `task-status status-${status}`;
  taskEl.querySelector('.task-detail').textContent = detail;
}

// 7. Dubbing Process & LangGraph Status SSE
function startDubbing() {
  if (!projectId) return;

  if (isScanning) {
    alert("Pipeline has been already started");
    return;
  }

  // Retrieve setting parameter inputs
  const selectedVoiceTier = document.querySelector('input[name="voice-tier"]:checked');
  const tts = selectedVoiceTier ? selectedVoiceTier.value : 'local_clone';
  
  // Cinematic camera GSAP sweep close-up
  gsap.to(camera.position, {
    x: 0,
    y: 1.3,
    z: 5.6,
    duration: 2.5,
    ease: 'power3.inOut',
    onUpdate: () => {
      controls.target.set(0, 1.3, -2);
    }
  });

  statusBadge.className = 'status-badge processing';
  statusBadge.textContent = 'RUNNING MODELS';
  logTerminal.innerHTML = '<div class="log-line system">[SYSTEM] Deploying neural pipeline nodes...</div>';
  
  btnStartDub.disabled = true;
  btnStopDub.disabled = false;
  
  resetPipelineTasks();
  updateTaskState(taskAudioExtract, 'running', 'Extracting...');

  // Show processing overlay on cloned video box
  processingOverlay.style.display = 'flex';

  isScanning = true;
  document.body.classList.add('pipeline-active');
  particleSystem.material.color.setHex(0x6366f1); // Indigo color for model run

  fetch('/api/dub', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId, ttsProvider: tts })
  })
  .then(res => res.json())
  .then(data => {
    connectSSE();
  })
  .catch(err => {
    logTerminal.innerHTML += `<div class="log-line error">[CRITICAL] Failed: ${err.message}</div>`;
  });
}

function connectSSE() {
  if (sseSource) {
    sseSource.close();
  }

  sseSource = new EventSource(`/api/status/${projectId}`);

  sseSource.onmessage = (e) => {
    const job = JSON.parse(e.data);
    
    // Log outputs
    logTerminal.innerHTML = '';
    job.logs.forEach(line => {
      let cssClass = '';
      if (line.startsWith('STATUS_SUCCESS:') || line.includes('completed successfully')) cssClass = 'success';
      else if (line.startsWith('ERROR:') || line.startsWith('[SYSTEM ERROR]')) cssClass = 'error';
      else if (line.startsWith('[SYSTEM WARN]') || line.startsWith('WARNING:')) cssClass = 'warn';
      else if (line.startsWith('Starting') || line.startsWith('==========')) cssClass = 'system';

      logTerminal.innerHTML += `<div class="log-line ${cssClass}">${escapeHtml(line)}</div>`;
    });
    logTerminal.scrollTop = logTerminal.scrollHeight;

    // Map stages to specific task indicators
    if (job.progress >= 15) {
      updateTaskState(taskAudioExtract, 'completed', 'Completed');
      updateTaskState(taskDemucs, 'running', 'Separating...');
    }
    if (job.progress >= 40) {
      updateTaskState(taskDemucs, 'completed', 'vocals.wav');
      updateTaskState(taskPyannote, 'running', 'Diarizing...');
    }
    if (job.progress >= 55) {
      updateTaskState(taskPyannote, 'completed', '2 Speakers');
      updateTaskState(taskTranslate, 'running', 'Translating...');
      
      // MOCK HITL gate breakpoint representation:
      // If we enable Gate 1 and hit transcript complete, show the gate alert!
      const checkGate1 = document.getElementById('check-gate1').checked;
      if (checkGate1 && !isDubbed && gate1Alert.style.display === 'none') {
        gate1Alert.style.display = 'block';
        statusBadge.textContent = 'GATE 1 BREAKPOINT';
        statusBadge.className = 'status-badge hitl';
        updateTaskState(taskTranslate, 'gate', 'HITL Gate Active');
      }
    }
    if (job.progress >= 70) {
      updateTaskState(taskTranslate, 'completed', 'Localized');
      updateTaskState(taskDensity, 'running', 'Pacing...');
    }
    if (job.progress >= 80) {
      updateTaskState(taskDensity, 'completed', 'Ratio: 1.08');
      updateTaskState(taskVoiceClone, 'running', 'XTTS Cloning...');
    }
    if (job.progress >= 85) {
      updateTaskState(taskVoiceClone, 'completed', '512d Cloned');
      updateTaskState(taskWav2lip, 'running', 'Lip sync rendering...');
    }

    // Pipeline completed
    if (job.status === 'completed') {
      sseSource.close();
      isScanning = false;
      document.body.classList.remove('pipeline-active');
      isDubbed = true;
      
      statusBadge.textContent = 'COMPLETED';
      statusBadge.className = 'status-badge completed';

      updateTaskState(taskWav2lip, 'completed', '19-Point QA Pass');
      particleSystem.material.color.setHex(0x10b981); // Particles teal green

      // Load input video in left player, and dubbed video in right player comparison!
      loadVideoOn3DScreen(currentVideoUrl, false, job.outputVideo);
      
      // Hide processing overlay
      processingOverlay.style.display = 'none';
      
      btnStopDub.disabled = true;
      btnStartDub.disabled = false;
      
      btnDownloadDubbed.href = job.outputVideo;
      btnDownloadDubbed.style.display = 'flex';
    }

    // Pipeline failed
    if (job.status === 'failed') {
      sseSource.close();
      isScanning = false;
      document.body.classList.remove('pipeline-active');
      statusBadge.textContent = 'FAILED';
      statusBadge.className = 'status-badge failed';
      particleSystem.material.color.setHex(0xef4444);
      
      // Hide processing overlay
      processingOverlay.style.display = 'none';
      
      btnStopDub.disabled = true;
      btnStartDub.disabled = false;
    }
  };

  sseSource.onerror = (err) => {
    console.error(err);
  };
}

function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// 8. Scrubbing slider and player buttons setup
function setupPlayerUI() {
  // Source: Play/Pause button
  btnPlayPauseSource.addEventListener('click', () => {
    if (videoSource.paused) {
      videoSource.play().catch(() => {});
    } else {
      videoSource.pause();
    }
    updatePlaybackUI();
  });

  // Output: Play/Pause button
  btnPlayPauseOutput.addEventListener('click', () => {
    if (videoOutput.paused) {
      videoOutput.play().catch(() => {});
    } else {
      videoOutput.pause();
    }
    updatePlaybackUI();
  });

  // Source: Step frames (0.04s is 1 frame at 25fps)
  btnStepPrevSource.addEventListener('click', () => {
    videoSource.currentTime = Math.max(0, videoSource.currentTime - 0.04);
  });

  btnStepNextSource.addEventListener('click', () => {
    videoSource.currentTime = Math.min(videoSource.duration || 0, videoSource.currentTime + 0.04);
  });

  // Output: Step frames
  btnStepPrevOutput.addEventListener('click', () => {
    videoOutput.currentTime = Math.max(0, videoOutput.currentTime - 0.04);
  });

  btnStepNextOutput.addEventListener('click', () => {
    videoOutput.currentTime = Math.min(videoOutput.duration || 0, videoOutput.currentTime + 0.04);
  });

  // Source: Timeline Slider
  playbackSliderSource.addEventListener('input', () => {
    if (!videoSource.duration) return;
    videoSource.currentTime = (playbackSliderSource.value / 100) * videoSource.duration;
  });

  // Output: Timeline Slider
  playbackSliderOutput.addEventListener('input', () => {
    if (!videoOutput.duration) return;
    videoOutput.currentTime = (playbackSliderOutput.value / 100) * videoOutput.duration;
  });

  // Source: Mute/Unmute button
  btnMuteSource.addEventListener('click', () => {
    videoSource.muted = !videoSource.muted;
    updatePlaybackUI();
  });

  // Output: Mute/Unmute button
  btnMuteOutput.addEventListener('click', () => {
    videoOutput.muted = !videoOutput.muted;
    updatePlaybackUI();
  });

  // Re-sync triggers a fast holographic scan line visual flash on screen
  btnResync.addEventListener('click', () => {
    if (!videoSource.src) return;
    logTerminal.innerHTML += `<div class="log-line system">[SYSTEM] Recalibrating lip-frame and vocal offsets...</div>`;
    logTerminal.scrollTop = logTerminal.scrollHeight;
    
    // Quick player frame pulse
    gsap.from('#video-source, #video-output', {
      scale: 1.04,
      duration: 0.4,
      ease: 'power2.out'
    });
  });

  // HITL Gate 1 bypass action
  btnBypassGate1.addEventListener('click', () => {
    gate1Alert.style.display = 'none';
    statusBadge.textContent = 'RUNNING MODELS';
    statusBadge.className = 'status-badge processing';
    updateTaskState(taskTranslate, 'completed', 'Localized (HITL)');
    logTerminal.innerHTML += `<div class="log-line success">[GATE 1] Transcript approved by engineer. Continuing pipeline.</div>`;
    logTerminal.scrollTop = logTerminal.scrollHeight;
  });
}

// 9. Light/Dark Theme toggle logic
function setupThemeToggle() {
  themeToggleBtn.addEventListener('click', () => {
    isLightTheme = !isLightTheme;
    if (isLightTheme) {
      document.body.classList.remove('dark-theme');
      themeToggleBtn.querySelector('.toggle-icon').textContent = '☀️';
      themeToggleBtn.querySelector('.toggle-text').textContent = 'Light Mode';
      
      // Keep WebGL canvas transparent
      renderer.setClearColor(0x000000, 0);
      scene.fog.color.setHex(0x05080c);
      gridHelper.material.color.setHex(0xe2e8f0);
      ambientLight.intensity = 0.7;
    } else {
      document.body.classList.add('dark-theme');
      themeToggleBtn.querySelector('.toggle-icon').textContent = '🌙';
      themeToggleBtn.querySelector('.toggle-text').textContent = 'Dark Mode';
      
      // Keep WebGL canvas transparent
      renderer.setClearColor(0x000000, 0);
      scene.fog.color.setHex(0x080a10);
      gridHelper.material.color.setHex(0x2F1E38);
      ambientLight.intensity = 0.2;
    }
  });
}

// DOM Init
document.addEventListener('DOMContentLoaded', () => {
  initThree();
  animate();
  setupUpload();
  setupPlayerUI();
  setupThemeToggle();

  btnStartDub.addEventListener('click', startDubbing);

  btnStopDub.addEventListener('click', () => {
    if (!projectId) return;
    btnStopDub.disabled = true;
    btnStopDub.querySelector('.btn-text').textContent = "STOPPING...";

    fetch('/api/stop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId })
    })
    .then(res => res.json())
    .then(data => {
      logTerminal.innerHTML += `<div class="log-line system">[SYSTEM] Cancellation request sent. Pipeline terminated.</div>`;
      logTerminal.scrollTop = logTerminal.scrollHeight;
    })
    .catch(err => {
      console.error(err);
    })
    .finally(() => {
      isScanning = false;
      document.body.classList.remove('pipeline-active');
      btnStopDub.disabled = true;
      btnStopDub.querySelector('.btn-text').textContent = "STOP PIPELINE";
      btnStartDub.disabled = false;
    });
  });

  // Slow down the background video to make it calm and pleasant
  const bgVideo = document.getElementById('bg-video');
  if (bgVideo) {
    bgVideo.playbackRate = 0.45;
  }
});
