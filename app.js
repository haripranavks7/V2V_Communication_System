const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const app = {
  speed: 46,
  targetSpeed: 46,
  view: 'nav',
  alertOpen: false,
  manualSpeed: false,
  history: {
    10: { total: 86, safety: 12, info: 29, response: '1.4', trips: [['Work · Anna Nagar → T. Nagar', 32, 86], ['School · T. Nagar → Adyar', 18, 58], ['Weekend · Chennai → ECR', 13, 42], ['Airport · T. Nagar → MAA', 9, 28]], calls: [
      ['alert','Accident alert received','TN 10 AX 7398 · Anna Salai','Today · 09:47'], ['info','Lane-intent request','TN 07 CC 4821 · G.N. Chetty Rd','Today · 09:42'], ['alert','Roadwork alert received','TN 38 JM 0043 · Poonamallee High Rd','Yesterday · 18:19'], ['info','Turn intent shared','TN 22 BQ 0924 · Nungambakkam','Yesterday · 08:36'], ['alert','Braking ahead warning','TN 10 DS 1187 · Usman Rd','Aug 16 · 17:08'], ['info','Route preference request','TN 07 CF 9021 · Anna Salai','Aug 15 · 10:23'] ] },
    30: { total: 244, safety: 37, info: 95, response: '1.5', trips: [['Work · Anna Nagar → T. Nagar', 89, 91], ['School · T. Nagar → Adyar', 46, 67], ['Airport · T. Nagar → MAA', 32, 53], ['Weekend · Chennai → ECR', 28, 42]], calls: [
      ['alert','Accident alert received','TN 10 AX 7398 · Anna Salai','Today · 09:47'], ['info','Lane-intent request','TN 07 CC 4821 · G.N. Chetty Rd','Today · 09:42'], ['alert','Roadwork alert received','TN 38 JM 0043 · Poonamallee High Rd','Aug 17 · 18:19'], ['info','Turn intent shared','TN 22 BQ 0924 · Nungambakkam','Aug 17 · 08:36'], ['alert','Collision caution received','TN 10 DS 1187 · Usman Rd','Aug 16 · 17:08'], ['info','Route preference request','TN 07 CF 9021 · Anna Salai','Aug 15 · 10:23'] ] },
    365: { total: 1863, safety: 284, info: 689, response: '1.6', trips: [['Work · Anna Nagar → T. Nagar', 706, 94], ['School · T. Nagar → Adyar', 366, 71], ['Airport · T. Nagar → MAA', 215, 56], ['Weekend · Chennai → ECR', 183, 46]], calls: [
      ['alert','Accident alert received','TN 10 AX 7398 · Anna Salai','Today · 09:47'], ['info','Lane-intent request','TN 07 CC 4821 · G.N. Chetty Rd','Today · 09:42'], ['alert','Roadwork alert received','TN 38 JM 0043 · Poonamallee High Rd','Aug 17 · 18:19'], ['info','Turn intent shared','TN 22 BQ 0924 · Nungambakkam','Aug 17 · 08:36'], ['alert','Collision caution received','TN 10 DS 1187 · Usman Rd','Aug 16 · 17:08'], ['info','Route preference request','TN 07 CF 9021 · Anna Salai','Aug 15 · 10:23'] ] }
  }
};

const hardware = {
  socket: null,
  address: localStorage.getItem('v2vEsp32Address') || 'ws://v2v-esp32.local:81',
  state: 'offline'
};

function setView(view) {
  app.view = view;
  $$('.app-view').forEach(item => item.classList.toggle('active', item.dataset.view === view));
  $$('.dock-item').forEach(item => item.classList.toggle('active', item.dataset.target === view));
}

function toast(message) {
  $('#toastText').textContent = message;
  const el = $('#toast');
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2700);
}

function applySpeed(value) {
  app.speed = Math.round(Math.max(0, Math.min(120, value)));
  $('#speedValue').textContent = app.speed;
  const circumference = 390;
  const dash = 80 + Math.round((app.speed / 120) * 255);
  $('#speedArc').style.strokeDasharray = `${dash} ${circumference}`;
  const shell = $('#driveShell');
  shell.classList.toggle('speed-cruise', app.speed >= 55 && app.speed < 70);
  shell.classList.toggle('speed-warm', app.speed >= 70 && app.speed < 84);
  shell.classList.toggle('speed-hot', app.speed >= 83);
  shell.classList.toggle('speed-calm', app.speed < 55);
  const speedColor = app.speed < 50 ? '#68d8ff' : app.speed < 70 ? '#65e8b5' : app.speed < 84 ? '#ffc45f' : '#ff674e';
  shell.style.setProperty('--speed-color', speedColor);
  const cluster = $('.speed-cluster');
  cluster.classList.toggle('ignited', app.speed >= 70 && app.speed < 84);
  cluster.classList.toggle('furious', app.speed >= 84);
  const status = $('#speedStatus');
  const mode = $('#speedMode');
  if (app.speed >= 84) {
    status.innerHTML = '<i class="road-clear" style="background:#ff6e57"></i> FURIOUS MODE';
    mode.textContent = 'FLAME MODE';
  } else if (app.speed >= 70) {
    status.innerHTML = '<i class="road-clear" style="background:#ffc15c"></i> FAST CRUISE';
    mode.textContent = 'BOOST ACTIVE';
  } else if (app.speed >= 55) {
    status.innerHTML = '<i class="road-clear" style="background:#65e8b5"></i> SMOOTH CRUISE';
    mode.textContent = 'CRUISE MODE';
  } else {
    status.innerHTML = '<i class="road-clear"></i> ROAD CLEAR';
    mode.textContent = 'CALM CRUISE';
  }
}

function driveLoop() {
  const difference = app.targetSpeed - app.speed;
  if (Math.abs(difference) > .15) applySpeed(app.speed + Math.sign(difference) * Math.min(.55, Math.abs(difference)));
  requestAnimationFrame(driveLoop);
}

function nudgeSpeed(delta) {
  app.targetSpeed = Math.max(0, Math.min(120, app.targetSpeed + delta));
  app.manualSpeed = true;
  clearTimeout(nudgeSpeed.releaseTimer);
  nudgeSpeed.releaseTimer = setTimeout(() => { app.manualSpeed = false; }, 12000);
  toast(`Speed target ${app.targetSpeed} km/h · live dashboard response enabled`);
}

const musicPreview = { context: null, playing: false, timer: null, step: 0 };

function playSynthNote() {
  if (!musicPreview.playing) return;
  const context = musicPreview.context;
  const scale = [261.63, 293.66, 329.63, 392, 440, 392, 329.63, 293.66];
  const frequency = scale[musicPreview.step % scale.length];
  const oscillator = context.createOscillator();
  const harmonic = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'triangle';
  harmonic.type = 'sine';
  oscillator.frequency.value = frequency;
  harmonic.frequency.value = frequency * 2;
  gain.gain.setValueAtTime(.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(.065, context.currentTime + .025);
  gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + .27);
  oscillator.connect(gain); harmonic.connect(gain); gain.connect(context.destination);
  oscillator.start(); harmonic.start();
  oscillator.stop(context.currentTime + .3); harmonic.stop(context.currentTime + .3);
  musicPreview.step += 1;
  musicPreview.timer = setTimeout(playSynthNote, 325);
}

function toggleMusicPreview(button) {
  if (!musicPreview.playing) {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) { toast('Audio preview is not supported by this browser'); return; }
    musicPreview.context ||= new AudioEngine();
    musicPreview.context.resume();
    musicPreview.playing = true;
    button.textContent = 'Ⅱ';
    button.classList.add('is-playing');
    $('.now-playing').classList.add('playing');
    playSynthNote();
    toast('JARVIS radio preview playing');
  } else {
    musicPreview.playing = false;
    clearTimeout(musicPreview.timer);
    button.textContent = '▶';
    button.classList.remove('is-playing');
    $('.now-playing').classList.remove('playing');
    toast('Radio preview paused');
  }
}

function renderHistory(range) {
  const data = app.history[range];
  $('#historyTotal').textContent = data.total;
  $('#safetyCount').textContent = data.safety;
  $('#infoCount').textContent = data.info;
  $('#responseTime').innerHTML = `${data.response}<span>s</span>`;
  $('#callList').innerHTML = data.calls.map(([kind, title, detail, time]) => `
    <article class="call-entry"><span class="call-icon ${kind === 'alert' ? 'alert' : ''}">${kind === 'alert' ? '!' : '↗'}</span><div><strong>${title}</strong><span>${detail}</span></div><time>${time}</time></article>`).join('');
  $('#tripList').innerHTML = data.trips.map(([name, calls, width]) => `
    <div class="trip-row"><div class="trip-top"><strong>${name}</strong><span>${calls} calls</span></div><div class="trip-bar"><i style="width:${width}%"></i></div></div>`).join('');
}

function openRequest(button) {
  const vehicle = button.dataset.car;
  $('#requestCar').textContent = vehicle;
  $('#requestType').textContent = button.dataset.type;
  $('#voiceTranscript').textContent = `“${button.dataset.message}”`;
  $('#requestModal').classList.add('visible');
  $('#requestModal').setAttribute('aria-hidden', 'false');
}

function closeRequest() {
  $('#requestModal').classList.remove('visible');
  $('#requestModal').setAttribute('aria-hidden', 'true');
  $('#voiceBox').classList.remove('listening');
  $('#recordVoice').textContent = 'Hold to speak';
}

function setHardwareState(state, message) {
  hardware.state = state;
  const trigger = $('#hardwareConnect');
  const receiverCard = $('#incomingCard');
  const stateBox = $('#hardwareState');
  const names = { offline: 'ESP32 OFFLINE', connecting: 'ESP32 CONNECTING', connected: 'ESP32 LIVE', error: 'ESP32 ERROR' };
  trigger.className = `receiver ${state}`;
  $('#receiverLabel').textContent = names[state] || 'ESP32 OFFLINE';
  receiverCard.classList.toggle('connected', state === 'connected');
  receiverCard.classList.toggle('disconnected', state !== 'connected');
  $('#incomingStatus').textContent = state === 'connected' ? 'Listening for hardware alerts' : (message || 'Connect an ESP32 receiver');
  stateBox.className = `hardware-state ${state}`;
  stateBox.querySelector('span').textContent = message || (state === 'connected' ? `Connected to ${hardware.address}` : 'Not connected — waiting for ESP32 address');
}

function openHardwareModal() {
  $('#espAddress').value = hardware.address;
  $('#hardwareModal').classList.add('visible');
  $('#hardwareModal').setAttribute('aria-hidden', 'false');
  setHardwareState(hardware.state, hardware.state === 'connected' ? `Connected to ${hardware.address}` : undefined);
}

function closeHardwareModal() {
  $('#hardwareModal').classList.remove('visible');
  $('#hardwareModal').setAttribute('aria-hidden', 'true');
}

function normaliseWebSocketAddress(value) {
  const address = value.trim();
  if (!address) return '';
  if (/^wss?:\/\//i.test(address)) return address;
  return `ws://${address}`;
}

function handleHardwarePacket(rawPacket) {
  let packet;
  try {
    packet = JSON.parse(rawPacket);
  } catch {
    return;
  }
  if (packet.type !== 'V2V_SAFETY_ALERT') return;
  const payload = packet.payload || {};
  const vehicle = String(payload.vehicle || 'UNIDENTIFIED VEHICLE').slice(0, 24);
  const description = String(payload.description || 'Hardware safety alert received from the V2V receiver.').slice(0, 160);
  $('#incidentTime').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  toast(`Hardware alert received from ${vehicle}`);
  openAlert({ vehicle, description });
}

function connectHardware() {
  const address = normaliseWebSocketAddress($('#espAddress').value);
  if (!address) {
    setHardwareState('error', 'Enter the ESP32 WebSocket address first');
    return;
  }
  if (hardware.socket) {
    hardware.socket.onclose = null;
    hardware.socket.close();
  }
  hardware.address = address;
  localStorage.setItem('v2vEsp32Address', address);
  setHardwareState('connecting', `Connecting to ${address}…`);
  try {
    const socket = new WebSocket(address);
    hardware.socket = socket;
    socket.onopen = () => {
      if (hardware.socket !== socket) return;
      setHardwareState('connected', `Connected to ${address}`);
      toast('ESP32 receiver connected — hardware-only alert mode active');
      closeHardwareModal();
    };
    socket.onmessage = event => {
      if (hardware.socket === socket) handleHardwarePacket(event.data);
    };
    socket.onerror = () => {
      if (hardware.socket === socket) setHardwareState('error', 'Connection failed — check ESP32 IP and Wi‑Fi');
    };
    socket.onclose = () => {
      if (hardware.socket === socket) {
        hardware.socket = null;
        if (hardware.state !== 'error') setHardwareState('offline', 'ESP32 connection closed — alert feed stopped');
      }
    };
  } catch {
    setHardwareState('error', 'Invalid WebSocket address');
  }
}

function openAlert(payload = {}) {
  if (app.alertOpen) return;
  app.alertOpen = true;
  app.targetSpeed = 22;
  $('#alertPlate').textContent = payload.vehicle || 'TN 10 AX 7398';
  $('#alertDescription').textContent = payload.description || 'Multi-vehicle collision reported on Anna Salai, 680 m ahead.';
  $('#alertOverlay').classList.add('visible');
  $('#alertOverlay').setAttribute('aria-hidden', 'false');
  $('#alertSpeed').textContent = app.speed;
  clearInterval(openAlert.speedTimer);
  openAlert.speedTimer = setInterval(() => {
    $('#alertSpeed').textContent = app.speed;
    if (app.speed <= 22) clearInterval(openAlert.speedTimer);
  }, 120);
}

function closeAlert(route = false) {
  app.alertOpen = false;
  clearInterval(openAlert.speedTimer);
  $('#alertOverlay').classList.remove('visible');
  $('#alertOverlay').setAttribute('aria-hidden', 'true');
  if (route) {
    setView('nav');
    $('#cityMap').classList.add('alternate-selected');
    toast('Safer route selected · avoids Anna Salai incident');
  } else toast('Safety alert acknowledged · adaptive cruise remains active');
}

function updateMapVehicle() {
  const dot = $('#mapVehicle');
  let tick = 0;
  setInterval(() => {
    tick = (tick + 1) % 7;
    const positions = [[34,54],[38,51],[43,47],[47,43],[51,40],[56,39],[60,39]];
    dot.style.left = `${positions[tick][0]}%`;
    dot.style.top = `${positions[tick][1]}%`;
  }, 2500);
}

function coordinateToTile(latitude, longitude, zoom) {
  const latitudeRadians = latitude * Math.PI / 180;
  const scale = 2 ** zoom;
  return {
    x: Math.floor((longitude + 180) / 360 * scale),
    y: Math.floor((1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) / 2 * scale)
  };
}

function renderSatelliteTiles() {
  const layer = $('#satelliteTiles');
  const zoom = 13;
  const center = coordinateToTile(13.064, 80.222, zoom);
  const tileCount = 3;
  layer.innerHTML = '';
  for (let row = -1; row <= 1; row += 1) {
    for (let column = -1; column <= 1; column += 1) {
      const tile = document.createElement('img');
      tile.alt = '';
      tile.decoding = 'async';
      tile.loading = 'eager';
      tile.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${center.y + row}/${center.x + column}`;
      tile.style.setProperty('--tile-column', column + 1);
      tile.style.setProperty('--tile-row', row + 1);
      tile.addEventListener('error', () => layer.classList.add('tiles-unavailable'), { once: true });
      layer.append(tile);
    }
  }
}

function toggleSatelliteMap() {
  const map = $('#cityMap');
  const enabled = !map.classList.contains('satellite-active');
  map.classList.toggle('satellite-active', enabled);
  $('#satelliteToggle').setAttribute('aria-pressed', String(enabled));
  $('#satelliteLabel').textContent = enabled ? 'SATELLITE + TRAFFIC' : 'ROAD MAP + TRAFFIC';
  toast(enabled ? 'Live satellite layer enabled' : 'Road map layer enabled');
}

function updateClock() {
  const now = new Date();
  $('#clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function setupEvents() {
  $$('.dock-item').forEach(button => button.addEventListener('click', () => setView(button.dataset.target)));
  $$('.radar-car, .vehicle-row[data-car]').forEach(button => button.addEventListener('click', () => openRequest(button)));
  $$('.request-card .close-modal').forEach(button => button.addEventListener('click', closeRequest));
  $('#requestModal').addEventListener('click', event => { if (event.target.id === 'requestModal') closeRequest(); });
  $('#hardwareConnect').addEventListener('click', openHardwareModal);
  $('#receiverStatus').addEventListener('click', openHardwareModal);
  $('#connectHardware').addEventListener('click', connectHardware);
  $('#espAddress').addEventListener('keydown', event => { if (event.key === 'Enter') connectHardware(); });
  $$('.close-hardware').forEach(button => button.addEventListener('click', closeHardwareModal));
  $('#hardwareModal').addEventListener('click', event => { if (event.target.id === 'hardwareModal') closeHardwareModal(); });
  $('#recordVoice').addEventListener('click', () => {
    const listening = $('#voiceBox').classList.toggle('listening');
    $('#recordVoice').textContent = listening ? 'Listening…' : 'Hold to speak';
    if (listening) setTimeout(() => {
      if ($('#voiceBox').classList.contains('listening')) {
        $('#voiceTranscript').textContent = '“I will keep right and exit at T. Nagar. Please maintain distance.”';
        $('#voiceBox').classList.remove('listening');
        $('#recordVoice').textContent = 'Edit voice request';
      }
    }, 1800);
  });
  $('#sendRequest').addEventListener('click', () => { closeRequest(); toast('Information request shared securely'); });
  $('#alternateRoute').addEventListener('click', () => { $('#cityMap').classList.add('alternate-selected'); toast('Alternate route selected · 4 min saved'); });
  $('#suggestRoute').addEventListener('click', () => { $('#cityMap').classList.add('alternate-selected'); toast('Showing routes around the slow corridor'); });
  $('#followCar').addEventListener('click', () => { $('#mapVehicle').style.left = '34%'; $('#mapVehicle').style.top = '54%'; toast('Vehicle recentered'); });
  $('#layers').addEventListener('click', () => toast('Traffic density and places are visible'));
  $('#satelliteToggle').addEventListener('click', toggleSatelliteMap);
  $('#muteNav').addEventListener('click', event => { const muted = event.currentTarget.dataset.muted === 'true'; event.currentTarget.dataset.muted = String(!muted); event.currentTarget.innerHTML = muted ? '<span>⌁</span> Sound on' : '<span>⌁</span> Sound off'; toast(muted ? 'Navigation voice on' : 'Navigation voice muted'); });
  $('#endDrive').addEventListener('click', () => toast('Drive remains active in this prototype'));
  $$('.camera-feed').forEach(feed => feed.addEventListener('click', () => { $$('.camera-feed').forEach(item => item.classList.remove('selected')); feed.classList.add('selected'); toast(`${feed.dataset.cam} selected`); }));
  $('#openAllCams').addEventListener('click', () => toast('360° perimeter feed synchronized'));
  $$('.station').forEach(station => station.addEventListener('click', () => { $$('.station').forEach(item => item.classList.remove('active')); station.classList.add('active'); toast(`Tuned to ${station.querySelector('span').textContent}`); }));
  $('#playPause').addEventListener('click', event => toggleMusicPreview(event.currentTarget));
  $$('.history-tab').forEach(tab => tab.addEventListener('click', () => { $$('.history-tab').forEach(item => item.classList.remove('active')); tab.classList.add('active'); renderHistory(tab.dataset.range); }));
  $$('[data-speed-delta]').forEach(button => button.addEventListener('click', () => nudgeSpeed(Number(button.dataset.speedDelta))));
  $('#dismissAlert').addEventListener('click', () => closeAlert(false));
  $('#showRouteFromAlert').addEventListener('click', () => closeAlert(true));
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeRequest(); closeHardwareModal(); if (app.alertOpen) closeAlert(false); }
    if (event.key === 'ArrowUp') nudgeSpeed(10);
    if (event.key === 'ArrowDown') nudgeSpeed(-10);
  });
}

renderHistory('10');
setupEvents();
applySpeed(app.speed);
updateClock();
setInterval(updateClock, 10000);
updateMapVehicle();
renderSatelliteTiles();
$('#cityMap').classList.add('satellite-active');
driveLoop();
setHardwareState('offline');

// A driving rhythm keeps the speedometer, palette, and high-speed flame arc alive.
// Hardware safety alerts always override this and slow the vehicle to 22 km/h.
const cruisingSpeeds = [46, 58, 74, 91, 97, 78, 62, 49];
let cruisingStep = 0;
setInterval(() => {
  if (app.alertOpen || app.manualSpeed) return;
  cruisingStep = (cruisingStep + 1) % cruisingSpeeds.length;
  app.targetSpeed = cruisingSpeeds[cruisingStep];
}, 4700);
