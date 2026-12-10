// Badge content (FR-017) and drawing. badgeFields/displayName/newBadgeToken are pure and unit-tested;
// drawBadge paints a 62 x 100 mm label at 300 dpi onto a canvas in the browser.

export const BADGE_W = 732;  // 62 mm at 300 dpi
export const BADGE_H = 1181; // 100 mm at 300 dpi

function titleCase(s) {
  return s.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase());
}

export function displayName(first, last) {
  const f = titleCase((first || '').trim());
  const l = (last || '').trim();
  if (!f && !l) return 'Visitor';
  if (!l) return f.slice(0, 20);
  const initial = l[0].toUpperCase() + '.';
  const room = 20 - initial.length - 1;
  return `${f.length > room ? f.slice(0, room - 1) + '…' : f} ${initial}`;
}

export function badgeFields(id, reason, now, timeZone) {
  const date = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric' })
    .format(now).toUpperCase();
  const time = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true })
    .format(now).replace(/ /g, ' ');
  return { name: displayName(id.firstName, id.lastName), reason, date, time };
}

// BR-08: the QR code carries only a random token, never personal data.
export function newBadgeToken() {
  const bytes = new Uint8Array(18);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Browser only. qr is the global `qrcode` from vendor/qrcode.js.
export function drawBadge(canvas, fields, photoCanvas, token, qr) {
  canvas.width = BADGE_W;
  canvas.height = BADGE_H;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, BADGE_W, BADGE_H);
  c.fillStyle = '#000';
  c.textAlign = 'center';
  const font = (px, w = 700) => `${w} ${px}px -apple-system, Helvetica, Arial, sans-serif`;

  c.font = font(46);
  c.fillText(`VISITOR · ${fields.date}`, BADGE_W / 2, 80);

  // Photo, cropped to a square
  const size = 420, px = (BADGE_W - size) / 2, py = 120;
  if (photoCanvas) {
    const s = Math.min(photoCanvas.width, photoCanvas.height);
    c.drawImage(photoCanvas, (photoCanvas.width - s) / 2, (photoCanvas.height - s) / 2, s, s, px, py, size, size);
  } else {
    c.strokeRect(px, py, size, size);
  }

  c.font = font(78);
  c.fillText(fields.name, BADGE_W / 2, py + size + 100, BADGE_W - 40);
  c.font = font(44, 500);
  c.fillText(`${fields.reason} · in ${fields.time}`, BADGE_W / 2, py + size + 165, BADGE_W - 40);

  // QR with the sign-out token
  const q = qr(0, 'M');
  q.addData(token);
  q.make();
  const n = q.getModuleCount(), cell = Math.floor(300 / n), qs = cell * n;
  const qx = (BADGE_W - qs) / 2, qy = BADGE_H - qs - 70;
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    if (q.isDark(r, col)) c.fillRect(qx + col * cell, qy + r * cell, cell, cell);
  }
  c.font = font(32, 500);
  c.fillText('Scan to sign out', BADGE_W / 2, BADGE_H - 30);
}
