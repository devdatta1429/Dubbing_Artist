const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Paths
const BASE_DIR = path.resolve(__dirname, '../..');
const DATA_DIR = path.resolve(BASE_DIR, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const PROJECTS_DIR = path.resolve(DATA_DIR, 'projects');

// Ensure directories exist
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(PROJECTS_DIR)) {
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });
}

// Serve public static files (frontend)
app.use(express.static(path.join(__dirname, 'public')));

// Serve processed project output files
app.use('/projects', express.static(PROJECTS_DIR));

// Configure Multer storage for uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const fileExt = path.extname(file.originalname);
    const uniqueName = `${uuidv4()}${fileExt}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 150 * 1024 * 1024 } // 150MB limit
});

// In-memory job state store
const jobs = {};

// Active client SSE connections
const sseClients = {};

// Active Python subprocesses
const activeProcesses = {};

// Helper to broadcast job updates to subscribed SSE clients
function broadcastUpdate(projectId) {
  const job = jobs[projectId];
  if (!job || !sseClients[projectId]) return;

  sseClients[projectId].forEach(res => {
    res.write(`data: ${JSON.stringify(job)}\n\n`);
  });
}

// 1. Upload Video Endpoint
app.post('/api/upload', upload.single('video'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No video file provided' });
  }

  const projectId = uuidv4();
  const videoPath = req.file.path;
  const originalName = req.file.originalname;

  // Initialize job status
  jobs[projectId] = {
    id: projectId,
    status: 'idle',
    progress: 0,
    currentStage: 'Ready to dub',
    logs: ['File uploaded successfully.'],
    inputVideo: `/uploads/${path.basename(videoPath)}`, // We can also serve uploads
    outputVideo: null,
    error: null
  };

  // Keep a reference to the uploaded file name
  jobs[projectId].originalName = originalName;
  jobs[projectId].tempVideoPath = videoPath;

  return res.json({
    projectId,
    videoPath,
    originalName
  });
});

// Allow serving raw uploaded videos if needed for visualization before dubbing
app.use('/uploads', express.static(UPLOADS_DIR));

// 2. Start Dubbing Endpoint
app.post('/api/dub', (req, res) => {
  const { projectId, ttsProvider } = req.body;

  if (!projectId || !jobs[projectId]) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const job = jobs[projectId];
  if (job.status === 'processing') {
    return res.status(400).json({ error: 'Dubbing is already in progress' });
  }

  const tts = ttsProvider || 'elevenlabs';
  job.status = 'processing';
  job.progress = 5;
  job.currentStage = 'Initializing pipeline...';
  job.logs.push(`Starting dubbing using TTS provider: ${tts}`);
  broadcastUpdate(projectId);

  // Spawn Python CLI Subprocess (dynamically resolve virtualenv interpreter)
  let pythonPath = 'python';
  const windowsVenv = path.join(BASE_DIR, '.venv', 'Scripts', 'python.exe');
  const nixVenv = path.join(BASE_DIR, '.venv', 'bin', 'python');
  
  if (fs.existsSync(windowsVenv)) {
    pythonPath = windowsVenv;
  } else if (fs.existsSync(nixVenv)) {
    pythonPath = nixVenv;
  }

  const runCliScript = path.resolve(BASE_DIR, 'pipeline/run_cli.py');
  const args = [
    runCliScript,
    '--video', job.tempVideoPath,
    '--tts', tts,
    '--project_id', projectId
  ];

  console.log(`Spawning: ${pythonPath} ${args.join(' ')}`);
  
  const pyProcess = spawn(pythonPath, args, {
    cwd: BASE_DIR,
    env: { ...process.env, PYTHONUNBUFFERED: '1' }
  });

  // Track active process instance
  activeProcesses[projectId] = pyProcess;

  pyProcess.stdout.on('data', (data) => {
    const lines = data.toString().split('\n');
    lines.forEach(line => {
      const cleanLine = line.trim();
      if (!cleanLine) return;
      
      console.log(`[Python stdout] ${cleanLine}`);
      job.logs.push(cleanLine);

      // Parse status updates from stdout
      if (cleanLine.includes('Audio extracted.')) {
        job.progress = 15;
        job.currentStage = 'Extracting original dialogue...';
      } else if (cleanLine.includes('Running Source Separation')) {
        job.progress = 20;
        job.currentStage = 'Separating music and vocals (Demucs)...';
      } else if (cleanLine.includes('Source Separation complete.')) {
        job.progress = 40;
        job.currentStage = 'Separating vocals complete.';
      } else if (cleanLine.includes('Transcription complete.')) {
        job.progress = 55;
        job.currentStage = 'Transcribing English speech (Whisper)...';
      } else if (cleanLine.includes('Translation complete.')) {
        job.progress = 70;
        job.currentStage = 'Translating dialogs to Hindi...';
      } else if (cleanLine.includes('TTS Generation complete.')) {
        job.progress = 80;
        job.currentStage = 'Generating natural Hindi voice (TTS)...';
      } else if (cleanLine.includes('Timing optimization complete.')) {
        job.progress = 85;
        job.currentStage = 'Syncing speech duration and speeds...';
      } else if (cleanLine.includes('Audio alignment complete.')) {
        job.progress = 90;
        job.currentStage = 'Re-aligning dubbed dialog tracks...';
      } else if (cleanLine.includes('Audio Mixing complete.')) {
        job.progress = 95;
        job.currentStage = 'Mixing vocals with cinematic background tracks...';
      } else if (cleanLine.includes('STATUS_SUCCESS:')) {
        const parts = cleanLine.split('STATUS_SUCCESS:');
        if (parts.length > 1) {
          const finalPath = parts[1].trim();
          // Map physical output file to static route
          job.outputVideo = `/projects/${projectId}/output/final_hindi_dubbed_video.mp4`;
          job.progress = 100;
          job.status = 'completed';
          job.currentStage = 'Completed';
          job.logs.push('Dubbing completed successfully!');
        }
      }
      
      broadcastUpdate(projectId);
    });
  });

  pyProcess.stderr.on('data', (data) => {
    const errorStr = data.toString().trim();
    console.error(`[Python stderr] ${errorStr}`);
    job.logs.push(`[SYSTEM WARN] ${errorStr}`);
    broadcastUpdate(projectId);
  });

  pyProcess.on('close', (code) => {
    console.log(`Python process exited with code ${code}`);
    delete activeProcesses[projectId]; // Remove process track
    
    if (code !== 0 && job.status !== 'completed') {
      job.status = 'failed';
      job.currentStage = 'Error';
      job.error = `Pipeline execution failed with exit code ${code}`;
      job.logs.push(`[SYSTEM ERROR] Pipeline crashed. Exit code: ${code}`);
      broadcastUpdate(projectId);
    }
    
    // Clean up temporary upload file
    if (fs.existsSync(job.tempVideoPath)) {
      try {
        fs.unlinkSync(job.tempVideoPath);
      } catch (err) {
        console.error('Failed to delete temp upload file:', err);
      }
    }
  });

  return res.json({ message: 'Dubbing started', projectId });
});

// 4. Cancel/Stop Dubbing Endpoint
app.post('/api/stop', (req, res) => {
  const { projectId } = req.body;
  if (!projectId || !jobs[projectId]) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const job = jobs[projectId];
  const pyProcess = activeProcesses[projectId];

  if (pyProcess) {
    console.log(`Stopping python execution process for project ${projectId}...`);
    pyProcess.kill('SIGTERM');
    delete activeProcesses[projectId];
  }

  job.status = 'failed';
  job.currentStage = 'Stopped';
  job.logs.push('[SYSTEM] Dubbing pipeline stopped by user.');
  broadcastUpdate(projectId);

  return res.json({ message: 'Pipeline stopped successfully' });
});

// 3. SSE Job Status Endpoint
app.get('/api/status/:projectId', (req, res) => {
  const { projectId } = req.params;

  if (!jobs[projectId]) {
    return res.status(404).json({ error: 'Project not found' });
  }

  // Set headers for Server-Sent Events
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });

  // Register client connection
  if (!sseClients[projectId]) {
    sseClients[projectId] = [];
  }
  sseClients[projectId].push(res);

  // Send initial state immediately
  res.write(`data: ${JSON.stringify(jobs[projectId])}\n\n`);

  // Handle client disconnect
  req.on('close', () => {
    sseClients[projectId] = sseClients[projectId].filter(client => client !== res);
    if (sseClients[projectId].length === 0) {
      delete sseClients[projectId];
    }
  });
});

app.listen(PORT, () => {
  console.log(`Node Server is running on http://localhost:${PORT}`);
});
