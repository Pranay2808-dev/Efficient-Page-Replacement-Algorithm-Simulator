/* script.js */
/* ================= SYSTEM STATE ================= */
const state = {
  refString: [],
  frameCount: 3,
  steps: [] // Stores the history of the simulation
};

// DOM Elements
const refInput = document.getElementById('refString');
const frameInput = document.getElementById('frameCount');
const algoSelect = document.getElementById('algoSelect');
const simContainer = document.getElementById('simContainer');
const randomBtn = document.getElementById('randomBtn');
const runBtn = document.getElementById('runBtn');
const resetBtn = document.getElementById('resetBtn');
const themeBtn = document.getElementById('themeToggle');
const exportBtn = document.getElementById('exportBtn');

// Metrics Elements
const elTotalFaults = document.getElementById('totalFaults');
const elTotalHits = document.getElementById('totalHits');
const elHitRatio = document.getElementById('hitRatio');
const elFaultRatio = document.getElementById('faultRatio');

/* ================= THEME TOGGLE ================= */
themeBtn.addEventListener('click', () => {
  const body = document.body;
  const next = body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  body.setAttribute('data-theme', next);
  document.getElementById('themeIcon').textContent = next === 'light' ? '🌙' : '☀️';
});

/* ================= UTILITIES ================= */
randomBtn.addEventListener('click', () => {
  const len = 12 + Math.floor(Math.random() * 8); // 12-20 numbers
  let arr = [];
  for(let i=0; i<len; i++) {
    arr.push(Math.floor(Math.random() * 8)); // pages 0-7
  }
  refInput.value = arr.join(' ');
});

resetBtn.addEventListener('click', () => {
  simContainer.innerHTML = '<div class="placeholder-text">Run the simulation to see the frame visualization.</div>';
  updateMetrics(0, 0, 0);
  refInput.value = '';
});

/* ================= CORE LOGIC ================= */
document.getElementById('configForm').addEventListener('submit', (e) => {
  e.preventDefault();

  // Parse Inputs
  const rawRef = refInput.value.trim().split(/\s+/).map(Number);
  if(rawRef.some(isNaN)) { alert("Invalid Reference String"); return; }

  state.refString = rawRef;
  state.frameCount = parseInt(frameInput.value);
  const algo = algoSelect.value;

  // Run Algorithm
  if(algo === 'FIFO') runFIFO();
  else if(algo === 'LRU') runLRU();
  else if(algo === 'OPT') runOPT();

  // Visualize
  renderSimulation();
});

function runFIFO() {
  let frames = new Array(state.frameCount).fill(null);
  let queue = []; // To track arrival order
  state.steps = [];

  state.refString.forEach(page => {
    let status = 'MISS';
    let victim = null;

    if(frames.includes(page)) {
      status = 'HIT';
    } else {
      // FAULT
      if(frames.includes(null)) {
        // Empty slot available
        const emptyIdx = frames.indexOf(null);
        frames[emptyIdx] = page;
        queue.push(page);
      } else {
        // Replacement needed
        victim = queue.shift();
        const victimIdx = frames.indexOf(victim);
        frames[victimIdx] = page;
        queue.push(page);
      }
    }

    saveStep(page, frames, status, victim);
  });
}

function runLRU() {
  let frames = new Array(state.frameCount).fill(null);
  let lastUsed = new Map(); // Map page -> timestamp (index)
  state.steps = [];

  state.refString.forEach((page, timeIdx) => {
    let status = 'MISS';
    let victim = null;

    if(frames.includes(page)) {
      status = 'HIT';
    } else {
      // FAULT
      if(frames.includes(null)) {
        const emptyIdx = frames.indexOf(null);
        frames[emptyIdx] = page;
      } else {
        // Find LRU
        let lruPage = -1;
        let minTime = Infinity;

        frames.forEach(f => {
          const t = lastUsed.has(f) ? lastUsed.get(f) : -1;
          if(t < minTime) { minTime = t; lruPage = f; }
        });

        victim = lruPage;
        const victimIdx = frames.indexOf(victim);
        frames[victimIdx] = page;
      }
    }

    lastUsed.set(page, timeIdx);
    saveStep(page, frames, status, victim);
  });
}

function runOPT() {
  let frames = new Array(state.frameCount).fill(null);
  state.steps = [];

  state.refString.forEach((page, currentIdx) => {
    let status = 'MISS';
    let victim = null;

    if(frames.includes(page)) {
      status = 'HIT';
    } else {
      // FAULT
      if(frames.includes(null)) {
        const emptyIdx = frames.indexOf(null);
        frames[emptyIdx] = page;
      } else {
        // Find Optimal Victim (furthest in future)
        let furthest = -1;
        let victimIdx = -1;

        frames.forEach((f, fIdx) => {
          // Find next occurrence of f starting from currentIdx + 1
          let nextUse = state.refString.slice(currentIdx + 1).indexOf(f);
          // If not found, it's infinity (best candidate)
          if(nextUse === -1) nextUse = Infinity;

          if(nextUse > furthest) {
            furthest = nextUse;
            victimIdx = fIdx;
          }
        });

        victim = frames[victimIdx];
        frames[victimIdx] = page;
      }
    }

    saveStep(page, frames, status, victim);
  });
}

// Helper to deep copy state for history
function saveStep(input, currentFrames, status, victim) {
  state.steps.push({
    input: input,
    frames: [...currentFrames], // Copy array
    status: status,
    victim: victim
  });
}

/* ================= RENDERING ================= */
function renderSimulation() {
  simContainer.innerHTML = '';
  let hits = 0;
  let faults = 0;

  state.steps.forEach((step, index) => {
    if(step.status === 'HIT') hits++; else faults++;

    // Create Column
    const col = document.createElement('div');
    col.className = 'step-col';
    col.style.animationDelay = `${index * 0.1}s`; // Staggered animation

    // 1. Input Bubble
    const inputDiv = document.createElement('div');
    inputDiv.className = `step-input ${step.status === 'HIT' ? 'hit' : 'fault'}`;
    inputDiv.textContent = step.input;
    col.appendChild(inputDiv);

    // 2. Frame Stack
    const stackDiv = document.createElement('div');
    stackDiv.className = 'frame-stack';

    // Fill empty slots visually if needed (though logic handles nulls)
    for(let i=0; i<state.frameCount; i++) {
      const val = step.frames[i];
      const frameDiv = document.createElement('div');
      frameDiv.className = 'frame-box';

      if(val !== null) {
        frameDiv.classList.add('active');
        frameDiv.textContent = val;
        // Optional: Highlight the one that just changed?
        // For simplicity, we just show state.
      } else {
        frameDiv.textContent = '-';
      }
      stackDiv.appendChild(frameDiv);
    }
    col.appendChild(stackDiv);

    // 3. Status Label
    const statusDiv = document.createElement('div');
    statusDiv.className = `status-label ${step.status}`;
    statusDiv.textContent = step.status;
    col.appendChild(statusDiv);

    simContainer.appendChild(col);
  });

  updateMetrics(hits, faults, state.steps.length);
}

function updateMetrics(hits, faults, total) {
  elTotalHits.textContent = hits;
  elTotalFaults.textContent = faults;

  if(total > 0) {
    elHitRatio.textContent = ((hits / total) * 100).toFixed(1) + '%';
    elFaultRatio.textContent = ((faults / total) * 100).toFixed(1) + '%';
  } else {
    elHitRatio.textContent = '-';
    elFaultRatio.textContent = '-';
  }
}

/* ================= EXPORT CSV ================= */
exportBtn.addEventListener('click', () => {
  if(!state.steps.length) { alert("Run simulation first."); return; }

  let csv = "Step,Input Page,Frames State,Status\n";
  state.steps.forEach((s, i) => {
    const frameStr = s.frames.map(f => f === null ? '-' : f).join(' | ');
    csv += `${i+1},${s.input},"${frameStr}",${s.status}\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `page_replacement_${algoSelect.value}.csv`;
  a.click();
});
