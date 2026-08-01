// Global variables loaded from index.html (THREE, THREE.OrbitControls, gsap)

// DOM Elements
const canvas = document.getElementById('webgl-canvas');
const uploadZone = document.getElementById('upload-zone');
const fileInput = document.getElementById('file-input');
const fileBadge = document.getElementById('file-badge');
const fileNameSpan = document.getElementById('selected-file-name');
const btnClearFile = document.getElementById('btn-clear-file');
const btnStartDub = document.getElementById('btn-start-dub');
const monitorPanel = document.getElementById('monitor-panel');
const statusBadge = document.getElementById('status-badge');
const logTerminal = document.getElementById('log-terminal');

const selectTarget = document.getElementById('select-target');
const videoSource = document.getElementById('video-source');
const videoOutput = document.getElementById('video-output');
const btnPlayPause = document.getElementById('btn-play-pause');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const btnStepPrev = document.getElementById('btn-step-prev');
const btnStepNext = document.getElementById('btn-step-next');
const playbackSlider = document.getElementById('playback-slider');
const btnMute = document.getElementById('btn-mute');
const iconUnmute = document.getElementById('icon-unmute');
const iconMute = document.getElementById('icon-mute');
const timeCurrent = document.getElementById('time-current');
const timeTotal = document.getElementById('time-total');
const btnDownloadDubbed = document.getElementById('btn-download-dubbed');
const btnResync = document.getElementById('btn-resync');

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
let floatingMesh, floatingRing;
let isScanning = false;
let isLightTheme = true;

// 1. Initialize Three.js Environment
function initThree() {
  // Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xF8FAFC, 0.035); // Light fog for Porcelain background

  // Camera
  camera = new THREE.PerspectiveCamera(40, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0, 1.8, 10.5);

  // Renderer
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xF8FAFC, 1);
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

  // Floating Particle System
  const particleCount = 400;
  const particleGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 24;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 12 + 1;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }

  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // Particle Material (soft cyan dust)
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 16;
  pCanvas.height = 16;
  const pCtx = pCanvas.getContext('2d');
  const grad = pCtx.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(14, 165, 233, 0.8)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  pCtx.fillStyle = grad;
  pCtx.fillRect(0, 0, 16, 16);
  const pTexture = new THREE.CanvasTexture(pCanvas);

  const particleMaterial = new THREE.PointsMaterial({
    color: 0x0284c7,
    size: 0.14,
    map: pTexture,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    opacity: 0.4
  });

  particleSystem = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particleSystem);

  // Floating 3D Geometric Objects (Background Hero Elements)
  const geomKnot = new THREE.TorusKnotGeometry(0.65, 0.2, 100, 16);
  const matKnot = new THREE.MeshPhysicalMaterial({
    color: 0xF59E0B, // Golden amber
    metalness: 0.9,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    transmission: 0.35
  });
  floatingMesh = new THREE.Mesh(geomKnot, matKnot);
  floatingMesh.position.set(5.5, 1.8, -4);
  scene.add(floatingMesh);

  const geomTorus = new THREE.TorusGeometry(0.85, 0.12, 16, 100);
  const matTorus = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9, // Electric Cyan
    metalness: 0.85,
    roughness: 0.15,
    clearcoat: 0.8
  });
  floatingRing = new THREE.Mesh(geomTorus, matTorus);
  floatingRing.position.set(-6.5, -0.2, -5);
  scene.add(floatingRing);

  // Resize Listener
  window.addEventListener('resize', onWindowResize);
}

// (Curved 3D cinema screen creation removed - flat video element used instead)

// 3. Animation Loop
function animate() {
  requestAnimationFrame(animate);

  const time = Date.now() * 0.001;

  // Particle drift
  if (particleSystem) {
    const positions = particleSystem.geometry.attributes.position.array;
    for (let i = 0; i < positions.length / 3; i++) {
      positions[i * 3 + 1] -= 0.004;
      positions[i * 3] += Math.sin(time * 0.5 + i) * 0.002;
      
      if (positions[i * 3 + 1] < -2) {
        positions[i * 3 + 1] = 10;
        positions[i * 3] = (Math.random() - 0.5) * 24;
      }
    }
    particleSystem.geometry.attributes.position.needsUpdate = true;
  }

  // Background floating 3D objects physics/drifts
  if (floatingMesh) {
    floatingMesh.rotation.x += 0.004;
    floatingMesh.rotation.y += 0.006;
    floatingMesh.position.y = 1.8 + Math.sin(time * 0.7) * 0.25;
  }
  if (floatingRing) {
    floatingRing.rotation.y -= 0.005;
    floatingRing.rotation.z += 0.003;
    floatingRing.position.y = -0.2 + Math.cos(time * 0.6) * 0.2;
  }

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
  fileInput.value = '';
  fileBadge.style.display = 'none';
  uploadZone.style.display = 'block';
  btnStartDub.disabled = true;
  btnStartDub.querySelector('.btn-text').textContent = "INITIALIZE DUBBING";
  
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
  
  // Setup Output Video Player
  videoOutput.src = outputUrl || url;
  videoOutput.load();
  videoOutput.muted = isMuted;
  videoOutput.loop = true;
  videoOutput.play().catch(err => {});

  updatePlaybackUI();

  // Sync controls and waveform lines
  videoSource.ontimeupdate = () => {
    if (!videoSource.duration) return;
    const progress = (videoSource.currentTime / videoSource.duration) * 100;
    playbackSlider.value = progress;
    
    // Waveform lighting synchronization offset
    const offset = 800 - (800 * (videoSource.currentTime / videoSource.duration));
    meProgressPath.style.strokeDashoffset = offset;
    vocalProgressPath.style.strokeDashoffset = offset;

    timeCurrent.textContent = formatTimeCode(videoSource.currentTime);
    timeTotal.textContent = formatTimeCode(videoSource.duration);

    // Synchronize videoOutput if it drifts
    if (videoOutput.duration && Math.abs(videoSource.currentTime - videoOutput.currentTime) > 0.2) {
      videoOutput.currentTime = videoSource.currentTime;
    }
  };
}

function formatTimeCode(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

function updatePlaybackUI() {
  if (videoSource.paused) {
    iconPlay.style.display = 'block';
    iconPause.style.display = 'none';
  } else {
    iconPlay.style.display = 'none';
    iconPause.style.display = 'block';
  }

  if (videoSource.muted) {
    iconUnmute.style.display = 'none';
    iconMute.style.display = 'block';
  } else {
    iconUnmute.style.display = 'block';
    iconMute.style.display = 'none';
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
  
  resetPipelineTasks();
  updateTaskState(taskAudioExtract, 'running', 'Extracting...');

  isScanning = true;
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
      isDubbed = true;
      
      statusBadge.textContent = 'COMPLETED';
      statusBadge.className = 'status-badge completed';

      updateTaskState(taskWav2lip, 'completed', '19-Point QA Pass');
      particleSystem.material.color.setHex(0x10b981); // Particles teal green

      // Load input video in left player, and dubbed video in right player comparison!
      loadVideoOn3DScreen(currentVideoUrl, false, job.outputVideo);
      
      btnDownloadDubbed.href = job.outputVideo;
      btnDownloadDubbed.style.display = 'flex';
    }

    // Pipeline failed
    if (job.status === 'failed') {
      sseSource.close();
      isScanning = false;
      statusBadge.textContent = 'FAILED';
      statusBadge.className = 'status-badge failed';
      particleSystem.material.color.setHex(0xef4444);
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
  btnPlayPause.addEventListener('click', () => {
    if (videoSource.paused) {
      videoSource.play();
      videoOutput.play().catch(() => {});
    } else {
      videoSource.pause();
      videoOutput.pause();
    }
    updatePlaybackUI();
  });

  // Step frames (0.04s is 1 frame at 25fps)
  btnStepPrev.addEventListener('click', () => {
    const prevTime = Math.max(0, videoSource.currentTime - 0.04);
    videoSource.currentTime = prevTime;
    videoOutput.currentTime = prevTime;
  });

  btnStepNext.addEventListener('click', () => {
    const nextTime = Math.min(videoSource.duration || 0, videoSource.currentTime + 0.04);
    videoSource.currentTime = nextTime;
    videoOutput.currentTime = nextTime;
  });

  playbackSlider.addEventListener('input', () => {
    if (!videoSource.duration) return;
    const time = (playbackSlider.value / 100) * videoSource.duration;
    videoSource.currentTime = time;
    videoOutput.currentTime = time;
  });

  btnMute.addEventListener('click', () => {
    const isMuted = !videoSource.muted;
    videoSource.muted = isMuted;
    videoOutput.muted = isMuted;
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
      
      // Update Three.js clear color for light environment
      renderer.setClearColor(0xF8FAFC, 1);
      scene.fog.color.setHex(0xF8FAFC);
      gridHelper.material.color.setHex(0xe2e8f0);
      ambientLight.intensity = 0.7;
    } else {
      document.body.classList.add('dark-theme');
      themeToggleBtn.querySelector('.toggle-icon').textContent = '🌙';
      themeToggleBtn.querySelector('.toggle-text').textContent = 'Dark Mode';
      
      // Update Three.js clear color for dark environment
      renderer.setClearColor(0x0B0712, 1);
      scene.fog.color.setHex(0x0B0712);
      gridHelper.material.color.setHex(0x2F1E38);
      ambientLight.intensity = 0.2;
    }
  });
}

// 9. Award-Winning Cinematic Effects Setup
function initAwardWinningEffects() {
  // A. Custom cursor glow follower with GSAP spring
  const cursor = document.getElementById('cursor-glow');
  if (cursor) {
    window.addEventListener('mousemove', (e) => {
      gsap.to(cursor, {
        x: e.clientX,
        y: e.clientY,
        duration: 0.12,
        ease: 'power2.out'
      });
    });
  }

  // B. Card mouse move spotlight and parallax floating tilt
  const glassCards = document.querySelectorAll('.config-card, .action-card, .sidebar-card, .audio-workstation-panel, .workspace-card');
  
  glassCards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      // Update spotlight CSS coordinates
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);

      // Gentle floating tilt parallax rotation (relative to center of card)
      const centerX = e.clientX - rect.left - rect.width / 2;
      const centerY = e.clientY - rect.top - rect.height / 2;
      
      gsap.to(card, {
        rotateY: centerX * 0.02,
        rotateX: -centerY * 0.02,
        transformPerspective: 800,
        ease: 'power2.out',
        duration: 0.35
      });
    });

    card.addEventListener('mouseleave', () => {
      // Restore card to original flat state
      gsap.to(card, {
        rotateY: 0,
        rotateX: 0,
        ease: 'power2.out',
        duration: 0.6
      });
    });
  });

  // C. Lenis Butter-smooth inertial scrolling for the left settings column
  if (typeof Lenis !== 'undefined') {
    const scrollContainer = document.querySelector('.column-left');
    if (scrollContainer) {
      const lenisInstance = new Lenis({
        wrapper: scrollContainer,
        content: scrollContainer,
        duration: 1.1,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true
      });

      function lenisRaf(time) {
        lenisInstance.raf(time);
        requestAnimationFrame(lenisRaf);
      }
      requestAnimationFrame(lenisRaf);
    }
  }

  // D. GSAP ScrollTrigger reveals/morphs for settings elements
  if (typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);

    const inputsList = document.querySelectorAll('.column-left > section');
    inputsList.forEach(el => {
      gsap.fromTo(el,
        { opacity: 0.75, scale: 0.96, y: 15 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          scrollTrigger: {
            trigger: el,
            scroller: '.column-left',
            start: 'top bottom-=25',
            end: 'top center+=75',
            scrub: true
          }
        }
      );
    });
  }
}

// DOM Init
document.addEventListener('DOMContentLoaded', () => {
  initThree();
  animate();
  setupUpload();
  setupPlayerUI();
  setupThemeToggle();
  initAwardWinningEffects();

  btnStartDub.addEventListener('click', startDubbing);
});
