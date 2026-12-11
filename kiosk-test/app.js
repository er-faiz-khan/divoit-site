// Visitor Kiosk – week-1 tablet hardware test (Android or iPad) (FR-003, FR-004, FR-017, NFR-008).
import { BarcodeDetector, setZXingModuleOverrides } from './vendor/barcode-detector-pure.js';
import { parseAamva, isExpired, ageOn } from './aamva.js';
import { badgeFields, newBadgeToken, drawBadge } from './badge.js';
import { summarize } from './results.js';

// Load the barcode engine from this site, not a CDN.
setZXingModuleOverrides({
  locateFile: (path, prefix) => (path.endsWith('.wasm') ? new URL('./vendor/zxing_reader.wasm', import.meta.url).href : prefix + path),
});

const TZ = 'America/Chicago';
const TRY_MS = 15000;
const SCAN_EVERY_MS = 150;
const LOG_KEY = 'kioskTestLog.v1';
const $ = (id) => document.getElementById(id);

const state = { stream: null, facing: 'user', photo: null, parsed: null, idNo: 1, tryNo: 0, scanning: false, detector: null };

// ---------- navigation ----------
function show(step) {
  document.querySelectorAll('section').forEach((s) => s.classList.toggle('on', s.id === step));
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.step === step)));
  if (step !== 'photo' && step !== 'scan') stopCamera();
  if (step === 'badge') renderBadge();
  if (step === 'log') renderLog();
}
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => show(b.dataset.step)));

// ---------- camera ----------
function stopCamera() {
  state.scanning = false;
  if (state.stream) state.stream.getTracks().forEach((t) => t.stop());
  state.stream = null;
}
async function startCamera(video, facing) {
  stopCamera();
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false,
    });
    video.srcObject = state.stream;
    await video.play();
    return true;
  } catch (e) {
    const msg = e && e.name === 'NotAllowedError'
      ? 'Camera blocked. Allow the camera for this site, then reload. Android Chrome: tap the icon left of the address → Permissions → Camera → Allow. iPad Safari: tap aA → Website Settings → Camera → Allow.'
      : 'Could not start the camera: ' + (e && e.message ? e.message : e);
    alertStatus(video.id === 'photoVideo' ? 'photoStatus' : 'scanStatus', msg, 'bad');
    return false;
  }
}
function alertStatus(id, text, cls) {
  const el = $(id);
  el.textContent = text;
  el.className = 'status ' + (cls || '');
}

// ---------- step 1: photo (FR-003) ----------
$('startPhotoCam').addEventListener('click', async () => {
  if (await startCamera($('photoVideo'), 'user')) {
    $('takePhoto').disabled = false;
    alertStatus('photoStatus', 'Camera on. Look at the camera and tap Take photo.');
  }
});
$('takePhoto').addEventListener('click', () => {
  const v = $('photoVideo');
  const c = $('photoCanvas');
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  state.photo = c;
  c.hidden = false;
  $('retake').hidden = false;
  $('toScan').hidden = false;
  alertStatus('photoStatus', `Photo taken (${c.width} × ${c.height}).`, 'ok');
});
$('retake').addEventListener('click', () => {
  state.photo = null;
  $('photoCanvas').hidden = true;
  $('retake').hidden = true;
  $('toScan').hidden = true;
  alertStatus('photoStatus', 'Tap Take photo again.');
});
$('toScan').addEventListener('click', () => show('scan'));

// ---------- step 2: ID scan (FR-004, NFR-008) ----------
function detector() {
  if (!state.detector) state.detector = new BarcodeDetector({ formats: ['pdf417'] });
  return state.detector;
}
function showFields(p) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); // YYYY-MM-DD
  const rows = [
    ['Status', p.ok ? 'Read OK' : 'Missing: ' + p.missing.join(', ')],
    ['Name', `${p.firstName} ${p.middleName ? p.middleName + ' ' : ''}${p.lastName}`.trim() || '—'],
    ['Date of birth', p.dob ? `${p.dob} (age ${ageOn(p.dob, today)}${ageOn(p.dob, today) < 18 ? ', under 18: office review' : ''})` : '—'],
    ['ID number', p.idNumber ? '••••' + p.idNumber.slice(-4) : '—'],
    ['State', p.state || '—'],
    ['Expires', p.expiry ? `${p.expiry}${isExpired(p.expiry, today) ? ' (EXPIRED: office review)' : ''}` : '—'],
  ];
  $('idFields').innerHTML = '';
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    $('idFields').append(dt, dd);
  }
}
async function startCam() {
  const ok = await startCamera($('scanVideo'), state.facing);
  $('switchCam').textContent = state.facing === 'user' ? 'Use rear camera' : 'Use front camera';
  return ok;
}
$('switchCam').addEventListener('click', async () => {
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  await startCam();
});
$('newId').addEventListener('click', () => {
  state.idNo += 1;
  state.tryNo = 0;
  state.parsed = null;
  $('idFields').innerHTML = '<dt>Status</dt><dd>Not scanned yet</dd>';
  alertStatus('scanStatus', `Ready for ID #${state.idNo}.`);
});
$('startScan').addEventListener('click', async () => {
  if (state.scanning) return;
  if (!state.stream && !(await startCam())) return;
  state.tryNo += 1;
  state.scanning = true;
  $('startScan').disabled = true;
  alertStatus('scanStatus', `Scanning… (ID #${state.idNo}, try ${state.tryNo})`, 'warn');
  const video = $('scanVideo');
  const frame = document.createElement('canvas');
  const started = performance.now();
  let result = null;
  try {
    const det = detector();
    while (state.scanning && performance.now() - started < TRY_MS) {
      if (video.videoWidth) {
        frame.width = video.videoWidth;
        frame.height = video.videoHeight;
        frame.getContext('2d').drawImage(video, 0, 0);
        const codes = await det.detect(frame);
        for (const code of codes) {
          const p = parseAamva(code.rawValue);
          if (p.ok || p.missing.length < 6) { result = p; break; }
        }
        if (result) break;
      }
      await new Promise((r) => setTimeout(r, SCAN_EVERY_MS));
    }
  } catch (e) {
    alertStatus('scanStatus', 'Barcode reader error: ' + (e && e.message ? e.message : e), 'bad');
  }
  const secs = ((performance.now() - started) / 1000).toFixed(1);
  state.scanning = false;
  $('startScan').disabled = false;
  if (result) {
    state.parsed = result;
    showFields(result);
    alertStatus('scanStatus', `Read in ${secs} s on try ${state.tryNo}.`, 'ok');
  } else {
    alertStatus('scanStatus', `No ID barcode found in ${TRY_MS / 1000} s (try ${state.tryNo}). Tap Start scanning to try again.`, 'bad');
  }
  addLog({ id: state.idNo, try: state.tryNo, read: !!result, complete: !!(result && result.ok), secs: +secs, camera: state.facing === 'user' ? 'front' : 'rear', st: result ? result.state : '' });
});
$('uploadBarcode').addEventListener('change', async (ev) => {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  alertStatus('scanStatus', 'Reading the photo…', 'warn');
  try {
    const bmp = await createImageBitmap(file);
    const codes = await detector().detect(bmp);
    const p = codes.map((c) => parseAamva(c.rawValue)).find((x) => x.ok || x.missing.length < 6);
    if (p) { state.parsed = p; showFields(p); alertStatus('scanStatus', 'Read from photo.', 'ok'); }
    else alertStatus('scanStatus', 'No ID barcode found in that photo.', 'bad');
  } catch (e) {
    alertStatus('scanStatus', 'Could not read that photo: ' + (e && e.message ? e.message : e), 'bad');
  }
  ev.target.value = '';
});

// ---------- step 3: badge (FR-017) ----------
function renderBadge() {
  const id = state.parsed && state.parsed.firstName ? state.parsed : { firstName: 'Test', lastName: 'Visitor' };
  const fields = badgeFields(id, $('reason').value, new Date(), TZ);
  drawBadge($('badgeCanvas'), fields, state.photo, newBadgeToken(), window.qrcode);
}
$('reason').addEventListener('change', renderBadge);
$('printBadge').addEventListener('click', () => {
  $('printImg').src = $('badgeCanvas').toDataURL('image/png');
  $('printImg').onload = () => window.print();
});
$('saveBadge').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = $('badgeCanvas').toDataURL('image/png');
  a.download = 'visitor-badge-test.png';
  a.click();
});

// ---------- results (NFR-008) ----------
function readLog() {
  try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch { return []; }
}
function addLog(entry) {
  const log = readLog();
  log.push({ at: new Date().toISOString(), ...entry });
  try { localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-500))); } catch { /* private mode: keep going */ }
}
function renderLog() {
  const log = readLog();
  const s = summarize(log);
  $('stats').innerHTML = '';
  for (const [label, value] of [['IDs tested', s.ids], ['Read within 3 tries', `${s.within3} (${s.pct}%)`], ['Median read time', s.median === null ? '—' : s.median + ' s'], ['Target', '95%']]) {
    const d = document.createElement('div');
    d.className = 'stat';
    const b = document.createElement('b');
    b.textContent = value;
    d.append(b, document.createTextNode(label));
    $('stats').append(d);
  }
  $('logBody').innerHTML = '';
  for (const e of log.slice().reverse()) {
    const tr = document.createElement('tr');
    for (const v of [new Date(e.at).toLocaleTimeString('en-US', { timeZone: TZ }), e.id, e.try, e.read ? (e.complete ? 'Read' : 'Read, fields missing') : 'Not read', e.secs, e.camera, e.st]) {
      const td = document.createElement('td');
      td.textContent = v;
      tr.append(td);
    }
    $('logBody').append(tr);
  }
}
$('exportLog').addEventListener('click', () => {
  const rows = [['time', 'id', 'try', 'read', 'complete', 'seconds', 'camera', 'state']]
    .concat(readLog().map((e) => [e.at, e.id, e.try, e.read, e.complete, e.secs, e.camera, e.st]));
  const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kiosk-scan-test-results.csv';
  a.click();
});
$('clearLog').addEventListener('click', () => {
  if (confirm('Clear all test results on this tablet?')) {
    try { localStorage.removeItem(LOG_KEY); } catch { /* ignore */ }
    renderLog();
  }
});
