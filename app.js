const PHASES = {
  work:       { label: 'Work',        cssClass: 'work',        duration: 25 * 60 },
  shortBreak: { label: 'Short Break', cssClass: 'shortBreak',  duration:  5 * 60 },
  longBreak:  { label: 'Long Break',  cssClass: 'longBreak',   duration: 15 * 60 },
};

const KEY = 'pomodoro_v1';

function defaultState() {
  return { phase: 'work', remaining: 25 * 60, running: false,
           totalWork: 0, sessions: 0, alarmActive: false, lastTick: null };
}

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s) return defaultState();
    if (s.running && !s.alarmActive && s.lastTick) {
      const elapsed = Math.floor((Date.now() - s.lastTick) / 1000);
      if (elapsed > 0) {
        if (s.phase === 'work') s.totalWork += Math.min(elapsed, s.remaining);
        s.remaining = Math.max(0, s.remaining - elapsed);
        if (s.remaining === 0) { s.running = false; s.alarmActive = true; }
      }
    }
    return s;
  } catch { return defaultState(); }
}

function save() {
  state.lastTick = Date.now();
  localStorage.setItem(KEY, JSON.stringify(state));
}

let state = loadState();
let ticker = null;

// --- Audio ---
let audioCtx = null;
let alarmOn = false;

function ctx() {
  if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AudioContext();
  return audioCtx;
}

function scheduleBeep(when) {
  if (!alarmOn) return;
  const c = ctx();
  const osc  = c.createOscillator();
  const gain = c.createGain();
  osc.connect(gain);
  gain.connect(c.destination);
  osc.type = 'square';
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.28, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.45);
  osc.start(when);
  osc.stop(when + 0.45);
  osc.onended = () => { if (alarmOn) scheduleBeep(c.currentTime + 0.35); };
}

function startAlarm() {
  alarmOn = true;
  try { scheduleBeep(ctx().currentTime); } catch {}
}

function stopAlarm() {
  alarmOn = false;
  if (audioCtx) { audioCtx.close(); audioCtx = null; }
}

// --- Formatting ---
function fmt(s) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function fmtTotal(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
    : `${m}:${String(sec).padStart(2,'0')}`;
}

function sessionLine() {
  if (state.phase === 'work') return `Work session ${(state.sessions % 4) + 1} of 4`;
  const done = state.sessions % 4 || 4;
  return `${done} of 4 done`;
}

// --- UI ---
function render() {
  const p = PHASES[state.phase];

  const lbl = document.getElementById('phase-label');
  lbl.textContent = p.label;
  lbl.className = `phase-label ${p.cssClass}`;

  document.getElementById('timer').textContent = fmt(state.remaining);
  document.getElementById('meta-session').textContent = sessionLine();
  document.getElementById('meta-total').textContent = `Total work: ${fmtTotal(state.totalWork)}`;

  const startBtn = document.getElementById('btn-start');
  startBtn.textContent = state.running ? 'Pause'
    : state.remaining < p.duration ? 'Resume' : 'Start';
  startBtn.disabled = state.alarmActive;

  document.getElementById('alarm-section').hidden = !state.alarmActive;

  const isBreak = state.phase !== 'work';
  const icon = state.alarmActive ? '🔔' : state.running ? (isBreak ? '💤' : '💼') : '⏸';
  document.title = `${icon} ${fmt(state.remaining)}`;
}

// --- Tick ---
function tick() {
  if (state.phase === 'work') state.totalWork++;
  state.remaining--;
  if (state.remaining <= 0) {
    state.remaining = 0;
    if (state.phase === 'work') state.sessions++;
    state.running = false;
    state.alarmActive = true;
    stopTicker();
    startAlarm();
  }
  save();
  render();
}

function startTicker() { if (!ticker) ticker = setInterval(tick, 1000); }
function stopTicker()  { clearInterval(ticker); ticker = null; }

// --- Phase advance ---
function advancePhase() {
  if (state.phase === 'work') {
    state.phase = state.sessions % 4 === 0 ? 'longBreak' : 'shortBreak';
  } else {
    state.phase = 'work';
  }
  state.remaining = PHASES[state.phase].duration;
  state.alarmActive = false;
}

// --- Controls ---
document.getElementById('btn-start').addEventListener('click', () => {
  if (state.alarmActive) return;
  state.running = !state.running;
  state.running ? startTicker() : stopTicker();
  save();
  render();
});

document.getElementById('btn-reset').addEventListener('click', () => {
  stopTicker();
  stopAlarm();
  state = defaultState();
  localStorage.removeItem(KEY);
  render();
});

document.getElementById('btn-dismiss').addEventListener('click', () => {
  stopAlarm();
  advancePhase();
  state.running = true;
  save();
  render();
  startTicker();
});

// --- Keyboard ---
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    if (state.alarmActive) return;
    state.running = !state.running;
    state.running ? startTicker() : stopTicker();
    save();
    render();
  }
  // Arrow keys switch lofi station (but leave them alone on the volume slider).
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.tagName !== 'INPUT') {
    e.preventDefault();
    switchLofi(e.key === 'ArrowLeft' ? -1 : 1);
  }
});

// --- Lofi radio ---
// Lofi Girl's official 24/7 live stream, embedded with the YouTube IFrame
// Player API. The custom play/pause button + volume slider drive the player;
// auto-reconnect keeps it going through drops in long sessions.
// Lofi Girl restarts streams now and then, which changes the ID. If the player
// says "Video unavailable", grab the current ID from youtube.com/@LofiGirl/streams.
// Left/right arrow keys (or the ‹ › buttons) switch between stations.
const LOFI_STATIONS = [
  { id: 'jfKfPfyJRdk', label: '📚 lofi hip hop radio' },     // "lofi hip hop radio 📚 beats to relax/study to"
  { id: '4t4AQ15yj1M', label: '🎄 christmas lofi radio' },   // "christmas lofi radio 🎄 cozy ambience to relax to"
];
let lofiStation = Number(localStorage.getItem('pomodoro-lofi-station')) || 0;
if (!LOFI_STATIONS[lofiStation]) lofiStation = 0;
const lofiLabel = document.getElementById('lofi-label');
const btnLofi = document.getElementById('btn-lofi');
const lofiVolume = document.getElementById('lofi-volume');
let lofiPlayer = null;    // YT.Player, once the API has loaded
let lofiReady = false;
let lofiOn = false;       // whether the user wants it playing
let lofiReconnect = null;

function setLofiVolume() {
  if (lofiReady) lofiPlayer.setVolume(Math.round(Number(lofiVolume.value) * 100));
}

// Called by the IFrame API script once it has loaded.
window.onYouTubeIframeAPIReady = () => {
  lofiPlayer = new YT.Player('lofi-player', {
    videoId: LOFI_STATIONS[lofiStation].id,
    playerVars: { playsinline: 1, rel: 0 },
    events: {
      onReady: () => {
        lofiReady = true;
        setLofiVolume();
        if (lofiOn) lofiPlayer.playVideo();
      },
      onStateChange: (e) => {
        // Keep our button in sync if the YouTube player's own controls are used.
        if (e.data === YT.PlayerState.PLAYING && !lofiOn) { lofiOn = true; renderLofi(); }
        if (e.data === YT.PlayerState.PAUSED && lofiOn) { lofiOn = false; renderLofi(); }
        if (e.data === YT.PlayerState.ENDED) reconnectLofi();
      },
      onError: reconnectLofi,
    },
  });
};

const ytApi = document.createElement('script');
ytApi.src = 'https://www.youtube.com/iframe_api';
document.head.append(ytApi);

function renderLofi() {
  lofiLabel.textContent = LOFI_STATIONS[lofiStation].label;
  btnLofi.textContent = lofiOn ? '⏸' : '▶';
  btnLofi.setAttribute('aria-label', lofiOn ? 'Pause' : 'Play');
  btnLofi.setAttribute('aria-pressed', String(lofiOn));
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = lofiOn ? 'playing' : 'paused';
  }
}

function playLofi() {
  lofiOn = true;
  if (lofiReady) lofiPlayer.playVideo(); // otherwise onReady starts it
  renderLofi();
}

// Stop (rather than pause) so resuming jumps back to the live edge.
function pauseLofi() {
  lofiOn = false;
  clearTimeout(lofiReconnect);
  lofiReconnect = null;
  if (lofiReady) lofiPlayer.stopVideo();
  renderLofi();
}

btnLofi.addEventListener('click', () => {
  lofiOn ? pauseLofi() : playLofi();
});

lofiVolume.addEventListener('input', setLofiVolume);

// Switch station (dir = -1 or +1), keeping the current play/pause state.
function switchLofi(dir) {
  lofiStation = (lofiStation + dir + LOFI_STATIONS.length) % LOFI_STATIONS.length;
  localStorage.setItem('pomodoro-lofi-station', String(lofiStation));
  clearTimeout(lofiReconnect);
  lofiReconnect = null;
  const id = LOFI_STATIONS[lofiStation].id;
  if (lofiReady) lofiOn ? lofiPlayer.loadVideoById(id) : lofiPlayer.cueVideoById(id);
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = lofiMetadata();
  renderLofi();
}

document.getElementById('btn-lofi-prev').addEventListener('click', () => switchLofi(-1));
document.getElementById('btn-lofi-next').addEventListener('click', () => switchLofi(1));

// Expose the player to the OS media controls (MPRIS on Linux, media keys,
// lock-screen widgets) via the Media Session API.
if ('mediaSession' in navigator) {
  navigator.mediaSession.metadata = lofiMetadata();
  navigator.mediaSession.setActionHandler('play', playLofi);
  navigator.mediaSession.setActionHandler('pause', pauseLofi);
  navigator.mediaSession.setActionHandler('stop', pauseLofi);
  navigator.mediaSession.setActionHandler('previoustrack', () => switchLofi(-1));
  navigator.mediaSession.setActionHandler('nexttrack', () => switchLofi(1));
}

function lofiMetadata() {
  return new MediaMetadata({
    title: LOFI_STATIONS[lofiStation].label.replace(/^\S+\s/, ''),
    artist: 'Pomodoro',
    album: 'Live stream',
  });
}

// Live streams occasionally drop; reload the stream and resume.
function reconnectLofi() {
  if (!lofiOn || lofiReconnect) return;
  lofiReconnect = setTimeout(() => {
    lofiReconnect = null;
    if (lofiOn && lofiReady) lofiPlayer.loadVideoById(LOFI_STATIONS[lofiStation].id);
  }, 2000);
}

// --- Init ---
renderLofi();
render();
if (state.running && !state.alarmActive) startTicker();
if (state.alarmActive) startAlarm();
