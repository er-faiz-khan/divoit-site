// Shared by the Minya and Tatya apps: sign-in, data, sheets, messages, account. Plain JS, no build step.
(() => {
  "use strict";
  // The apps live on divoit.com/apps/ (a copy of these files, made by mobile/copy-to-site.sh) and talk to Divoit's system at its own address.
  const SERVER = "divoit-text-line.er-faiz-khan.workers.dev", ONSITE = /^(www\.)?divoit\.com$/.test(location.hostname);
  let API = (window.DIVOIT_API || (ONSITE ? `https://${SERVER}/api/app` : "/api/app")).replace(/\/$/, ""), VERSION = "1.0.0", DAY = 864e5;
  const $ = (s, r = document) => r.querySelector(s);
  // h`<b>${text}</b>` escapes every value; raw() marks our own markup.
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const raw = (s) => ({ raw: s }), val = (v) => (Array.isArray(v) ? v.map(val).join("") : v && v.raw !== undefined ? v.raw : v === false || v == null ? "" : esc(v));
  const h = (s, ...v) => raw(s.reduce((o, x, i) => o + val(v[i - 1]) + x));
  const icon = (d) => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`);
  const I = { star: icon('<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z"/>'), done: icon('<path d="M4.5 12.5l5 5 10-11"/>'), chat: icon('<path d="M4 5h16v11H9l-5 4z"/>'), me: icon('<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c1.3-3.8 4.2-5.6 7.5-5.6s6.2 1.8 7.5 5.6"/>'),
    post: icon('<rect x="4" y="3.500" width="16" height="17" rx="3"/><path d="M4 15l4.500-4 4 3.500 2.500-2 5 4"/><circle cx="15.500" cy="8.500" r="1.400"/>'), plus: icon('<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.400"/>'), cal: icon('<rect x="4" y="5.500" width="16" height="15" rx="3"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>'), send: icon('<path d="M5 12h13M12.500 6l6 6-6 6"/>'), warn: icon('<path d="M12 4l9 16H3zM12 10v4.500M12 17.200v.1"/>') };
  const TZ = "America/Chicago", fmt = (o) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, ...o });
  const when = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : fmt({ weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(d); };
  const ago = (iso) => { const d = Math.floor((Date.now() - Date.parse(iso)) / DAY); return isNaN(d) ? "" : d < 1 ? "Today" : d === 1 ? "Yesterday" : d < 30 ? `${d} days ago` : fmt({ month: "short", day: "numeric", year: "numeric" }).format(new Date(iso)); };

  // Sample answers for the demo's "what it has learned" part.
  window.demoLearn = (home, { action, text }) => { const L = home.learned; if (action === "always") L.rules.push(L.ask); if (action === "always" || action === "no") L.ask = null; if (action === "remember") L.rules.push(text); if (action === "forget") L.rules = L.rules.filter((r) => r !== text);
    return { message: { always: "Got it, I'll do that from now on.", no: "OK, I'll keep it case by case.", remember: "Got it, I'll do that from now on.", forget: "OK, that one is removed.", why: "Thanks, that helps with the next one." }[action], home: structuredClone(home) }; };

  window.Divoit = (cfg) => {
    if (cfg.own) API = API.replace(/\/app$/, `/${cfg.id}`); // a product with its own server part and its own sign-in
    const native = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null, root = $("#app"), K = (k) => (ONSITE && k === "token" && !cfg.own ? "divoit_site" : `${cfg.id}_${k}`); // on divoit.com one sign-in covers both apps and the account page
    // The old address: end the session and its alerts there, then on to divoit.com.
    if (location.hostname === SERVER) { (async () => {
      try { const t = localStorage.getItem(K("token")), stop = (p) => Promise.race([p, new Promise((x) => setTimeout(x, 2500))]);
        if (t) { await stop(fetch(`${API}/logout`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: "{}" })); for (const k of ["token", "home", "alerts"]) localStorage.removeItem(K(k)); }
        await stop(navigator.serviceWorker?.getRegistration().then((r) => r?.unregister())); } catch { /* moving on anyway */ }
      location.replace(`https://divoit.com/apps/${cfg.id}/${location.search}`); })(); return null; }
    // The phone's own storage in the store apps (a browser's can be cleared by the system), localStorage on the web.
    const store = {
      async get(k) { try { return native?.Preferences ? (await native.Preferences.get({ key: K(k) })).value : localStorage.getItem(K(k)); } catch { return null; } },
      async set(k, v) { try { native?.Preferences ? await native.Preferences.set({ key: K(k), value: v }) : localStorage.setItem(K(k), v); } catch { /* private mode: works until closed */ } },
      async del(k) { try { native?.Preferences ? await native.Preferences.remove({ key: K(k) }) : localStorage.removeItem(K(k)); } catch { /* nothing kept */ } },
    };
    const S = { token: null, demo: null, home: null, tab: cfg.tabs[0].id, offline: false, busy: new Set(), thread: null, draft: "" };

    // ---------- talking to Divoit ----------
    async function api(path, { json, form } = {}) {
      if (S.demo) { await new Promise((r) => setTimeout(r, 250)); return S.demo(path, json, form); }
      let r;
      try { r = await fetch(API + path, { method: json || form ? "POST" : "GET", headers: { ...(S.token ? { authorization: `Bearer ${S.token}` } : {}), ...(json ? { "content-type": "application/json" } : {}) }, body: form || (json ? JSON.stringify(json) : undefined) }); }
      catch { throw Object.assign(new Error("No connection. Nothing was sent, please try again."), { offline: true }); }
      const b = await r.json().catch(() => ({}));
      if (r.status === 401 && S.token) { await forget(); draw(); toast("Please sign in again."); throw Object.assign(new Error(""), { silent: true }); }
      if (!r.ok) throw Object.assign(new Error(b.error || "Something went wrong. Please try again."), { status: r.status });
      return b;
    }
    // The business name for this phone's alerts (sw.js reads it). Gone on sign-out or when alerts are turned off.
    const alertName = async (name) => { try { const c = await caches.open("divoit-alerts"); name ? await c.put(`/${cfg.id}`, new Response(name)) : await c.delete(`/${cfg.id}`); } catch { /* the alert just leaves the name out */ } };
    const forget = async () => { alertName(""); S.token = S.home = S.thread = null; S.demo = null; S.tab = cfg.tabs[0].id; S.alerts = false; for (const k of ["token", "home", "alerts"]) await store.del(k); };
    const who = () => (S.token || "").slice(-8); // what's kept on the device belongs to this sign-in only
    let loading = false;
    async function refresh() {
      if (loading || !(S.token || S.demo)) return; loading = true; const t = S.token;
      try { const x = await api(`/home?app=${cfg.id}`); if (t !== S.token) return; S.home = x; S.offline = false; if (S.alerts && !S.demo) alertName(x.business); if (!S.demo) store.set("home", JSON.stringify({ at: Date.now(), who: who(), home: x })); }
      catch (e) { if (e.silent) return; if (e.offline) S.offline = true; else if (!S.home) S.home = { stage: "error", waiting: [], done: [], upcoming: [] }; }
      finally { loading = false; }
      draw();
    }
    // One tap = one action. The card is locked until Divoit answers.
    async function act(action, n, extra = {}, ok) {
      if (S.busy.has(n)) return false; S.busy.add(n); draw();
      try {
        const go = () => api("/act", { json: { app: cfg.id, action, n, ...extra } });
        const r = await go().catch(async (e) => { if (e.status !== 409) throw e; await new Promise((x) => setTimeout(x, 1500)); return go(); });
        S.home = r.home; const said = ok?.(r.home, r.message) || r.message; toast(said); native?.Haptics?.notification?.({ type: "SUCCESS" }).catch?.(() => {}); return true;
      } catch (e) { if (!e.silent) { toast(e.message); if (!e.offline) refresh(); } return false; }
      finally { S.busy.delete(n); draw(); }
    }

    // ---------- small parts ----------
    let tt; function toast(t) { if (!t) return; $(".toast")?.remove(); const e = document.createElement("div"); e.className = "toast"; e.setAttribute("role", "status"); e.textContent = t; document.body.append(e); clearTimeout(tt); tt = setTimeout(() => e.remove(), Math.max(3500, t.length * 60)); }
    // A sheet with a form. onOk gets the form data; return false or a message to keep it open.
    function sheet(title, body, okText, onOk, { bad, no } = {}) {
      const d = document.createElement("dialog"); d.setAttribute("aria-label", title);
      d.innerHTML = h`<form method="dialog"><h2>${title}</h2>${body}<p class="err" role="alert" hidden></p><button class="btn ${bad ? "bad" : "go"}" value="ok">${okText}</button><button class="btn alt" type="button" data-close>${no || "Cancel"}</button></form>`.raw;
      d.addEventListener("close", () => d.remove()); $("[data-close]", d).onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) d.close(); };
      $("form", d).onsubmit = (e) => { e.preventDefault(); const r = onOk(new FormData(e.target), d); if (typeof r === "string") { const x = $(".err", d); x.textContent = r; x.hidden = false; return; } if (r !== false) d.close(); };
      document.body.append(d); d.showModal(); return d;
    }
    const field = (label, name, value, hint) => h`<label class="field">${label}<textarea name="${name}" maxlength="4000">${value}</textarea>${hint ? h`<span class="hint">${hint}</span>` : ""}</label>`;
    const chips = (d, list) => { const w = document.createElement("div"); w.className = "wrap"; for (const t of list) { const b = document.createElement("button"); b.type = "button"; b.className = "pill"; b.textContent = t; b.onclick = () => { const a = $("textarea", d); a.value = t; a.focus(); }; w.append(b); } $("textarea", d).closest("label").before(w); };
    const empty = (ic, title, text, btn) => h`<div class="empty">${ic}<h2>${title}</h2><p>${text}</p>${btn || ""}</div>`;
    // Every reply and post here is written by AI, so each one can be flagged without leaving the app. A person at Divoit reads it.
    const report = (what, n, words) => chips(sheet(`Report this ${what}`, h`<p>A person at Divoit will look at it. Nothing is posted.</p>${field("What's wrong with it?", "text", "")}`, "Send report", (f) => { const text = f.get("text").trim(); if (!text) return "Pick one or tell us what's wrong."; api("/report", { json: { app: cfg.id, n, text, words: String(words || "").slice(0, 1000) } }).then(() => toast("Thank you. A person will look at it.")).catch((e) => { if (!e.silent) toast(e.message); }); }), ["It's offensive", "It isn't true", "Something else is wrong"]);
    const toChat = (t = "Message Divoit") => h`<button class="btn alt" data-tab="chat">${t}</button>`;

    // ---------- what it has learned from you ----------
    const askCard = () => (S.home?.learned?.ask ? h`<section class="card ask" aria-label="A question about your preferences"><h2>Should I always do this?</h2><p>${S.home.learned.ask}</p>${S.home.learned.replaces ? h`<p class="hint">This would replace: ${S.home.learned.replaces}</p>` : ""}<div class="row"><button class="btn go" data-rule="always">Always</button><button class="btn alt" data-rule="no">Not always</button></div></section>` : "");
    const wireAsk = (r) => r.querySelectorAll("[data-rule]").forEach((b) => { const text = S.home.learned.ask; b.onclick = () => act(b.dataset.rule, 0, { text }); });
    function learnedSheet() {
      const L = S.home.learned, d = sheet(`What ${cfg.name} has learned`, h`<p>${L.used ? `${L.asWritten} of your last ${L.used} were used just as ${cfg.name} wrote them.` : "This grows each time you change something."}</p>${L.rules.length ? h`<ul class="rules">${L.rules.map((x, i) => h`<li><span>${x}</span><button type="button" data-forget="${i}" aria-label="Remove: ${x}">Remove</button></li>`)}</ul>` : h`<p class="hint">No lasting rules yet. When you change something the same way twice, you'll be asked if it should always be that way.</p>`}${field("Add something to remember", "text", "", "One short sentence, such as: sign off as Maria and the team.")}`, "Save it", (f) => { const text = f.get("text").trim(); if (!text) return "Type what to remember first."; if (text.length > 160) return "Please say it in one short sentence."; act("remember", 0, { text }); });
      d.querySelectorAll("[data-forget]").forEach((b) => { b.onclick = async () => { d.close(); if (await act("forget", 0, { text: L.rules[+b.dataset.forget] })) learnedSheet(); }; });
    }
    // After a skip: saying why is optional, and it teaches the next one.
    const askWhy = (n, list) => { const d = chips(sheet("Want to say why?", h`<p>It's skipped. A reason helps ${cfg.name} get the next one right.</p>${field("In your own words", "text", "")}`, "Send", (f) => { const text = f.get("text").trim(); if (!text) return "Pick one or type a reason."; act("why", n, { text }); }), list); $("[data-close]", d).textContent = "No thanks"; };

    // ---------- signing up (web only) ----------
    const inp = (label, name, o = {}) => h`<label class="field">${label}<input name="${name}" value="${S.home?.form?.[name] || ""}" maxlength="200" type="${o.type || "text"}" autocomplete="${o.ac || "off"}" ${o.opt ? "" : raw("required")}>${o.hint ? h`<span class="hint">${o.hint}</span>` : ""}</label>`;
    const signup = () => ({ signup: native ? empty(I.done, "Finish signing up first", "Please finish on our website, in the browser you started with. Then come back here.") : h`<form class="card" data-signup novalidate><h2>Tell us about your business</h2><p>About a minute. You see a free sample before you decide anything.</p>${inp("Business name", "businessName", { ac: "organization" })}${inp("What you do", "businessType", { hint: "Such as bakery, salon or plumber" })}${inp("Business address or service area", "address", { ac: "street-address" })}${inp("Your name", "ownerName", { ac: "name" })}${inp("Email", "email", { type: "email", ac: "email" })}${inp("Website or social page (optional)", "website", { opt: true, ac: "url" })}<p class="err" role="alert" hidden></p><button class="btn go">Continue</button></form>`,
      sample: cfg.id === "tatya" ? empty(I.plus, "See your first sample", "Send one photo of your food, work or shop. We'll make a sample post from it. It isn't posted anywhere.", h`<button class="btn go" data-tab="new">Send a photo</button>`) : empty(I.chat, "See your first sample", "Copy one of your Google reviews and paste it in Messages. We'll write a reply for you. It isn't posted anywhere.", toChat("Paste a review")),
      sampling: empty(I.post, "Your sample is on its way", "It shows up under Messages in a few minutes.", toChat("Open Messages")), plan: native ? empty(I.done, "You're almost set", "Please finish on our website, in the browser you started with. Then come back here.") : empty(I.done, "You're almost set", "The last step is choosing your plan and paying.", h`<a class="btn go" href="https://divoit.com/account/">Finish on my account page</a>`) }[S.home?.stage]);
    function wireSignup(r) { const f = $("[data-signup]", r); if (!f) return; const err = (t) => { const e = $(".err", f); e.textContent = t; e.hidden = !t; };
      f.oninput = () => { S.home.form = Object.fromEntries(new FormData(f)); }; // kept when the screen is drawn again
      f.onsubmit = async (e) => { e.preventDefault(); const b = $("button", f), v = Object.fromEntries(new FormData(f)); if (!f.checkValidity()) { err($("[name=email]", f).value && !$("[name=email]", f).checkValidity() ? "Please check your email address." : "Please fill in every box that isn't marked optional."); return $(":invalid", f)?.focus(); } err(""); b.disabled = true;
        try { const x = await api("/signup", { json: { app: cfg.id, ...v } }); S.home = x.home; draw(true); } catch (x) { if (!x.silent) err(x.message); b.disabled = false; } }; }

    // ---------- alerts on this phone (web version) ----------
    const canPush = !native && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window, iphone = !native && /iPhone|iPad/.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches;
    const alertState = () => (S.demo || native ? "" : canPush ? (Notification.permission === "denied" ? "blocked" : S.alerts ? "on" : "off") : iphone ? "install" : "");
    async function alertsOn() {
      try { if ((await Notification.requestPermission()) !== "granted") { toast("Alerts are off. You can allow them in your browser's settings."); return draw(); }
        const { key } = await api("/push"), reg = await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready;
        const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)) }));
        await api("/push", { json: { app: cfg.id, endpoint: sub.endpoint } }); S.alerts = true; alertName(S.home?.business); await store.set("alerts", ONSITE ? who() : "1"); toast("Alerts are on for this device."); } catch (e) { if (!e.silent) toast(e.status ? e.message : "Alerts couldn't be turned on in this browser."); }
      draw();
    }
    async function alertsOff() { S.alerts = false; alertName(""); await store.del("alerts"); draw(); try { await api("/push", { json: { app: cfg.id, off: true } }); await (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.unsubscribe(); } catch { /* already off */ } }
    const alertCard = () => { const st = alertState(); if (S.noAlertCard || !["off", "install"].includes(st) || !S.home || ["error", "none", "signup", "ended"].includes(S.home.stage)) return "";
      return h`<section class="card" aria-label="Alerts"><h2>Know when something is ready</h2><p>${st === "off" ? `${cfg.name} can alert you on this device when something needs your OK.` : `On iPhone, add ${cfg.name} to your Home Screen first: tap Share, then Add to Home Screen. Open it from there to turn on alerts.`}</p><div class="row">${st === "off" ? h`<button class="btn go" data-alerts>Turn on alerts</button>` : ""}<button class="btn alt" data-noalerts>Not now</button></div></section>`; };

    // ---------- screens every app has ----------
    const ctx = { S, h, raw, I, act, sheet, field, chips, toast, when, ago, empty, toChat, report, askWhy, api, refresh, signup, askCard: () => askCard(), $, draw: () => draw(), go: (t) => { S.tab = t; draw(true); } };
    // Links to our own site can be tapped. Others are only words, except the one the server marks as safe (m.link).
    const links = (t) => String(t || "").split(/(https:\/\/[^\s<>"']+)/).map((x) => (/^https:\/\/(www\.)?divoit\.com\//.test(x) ? h`<a href="${x}" target="_blank" rel="noopener">${x}</a>` : x));
    const chat = { id: "chat", label: "Messages", title: "Messages", icon: I.chat,
      body: () => h`${S.thread === null ? raw('<div class="spin" role="status" aria-label="Loading"></div>') : S.thread.length ? S.thread.map((m) => h`<div class="msg ${m.from === "me" ? "me" : ""}">${(m.media || []).map((x) => (/^video/.test(x.type || "") ? h`<video src="${x.url}" controls playsinline></video>` : h`<img src="${x.url}" alt="Photo" loading="lazy">`))}${m.from === "me" ? m.body : links(m.body)}${m.link ? h`<a class="btn go" href="${m.link}" target="_blank" rel="noopener">Open the page</a>` : ""}<time>${when(m.at)}</time></div>`) : empty(I.chat, `Say hi to ${cfg.name}`, "Ask a question or tell us what you need. A person can step in anytime.")}`,
      after: () => h`<form class="compose"><textarea aria-label="Message" placeholder="Message" rows="1" maxlength="4000">${S.draft}</textarea><button aria-label="Send">${I.send}</button></form>`,
      wire() { const f = $(".compose"), ta = $("textarea", f); ta.oninput = () => { S.draft = ta.value; };
        f.onsubmit = async (e) => { e.preventDefault(); const t = ta.value.trim(); if (!t) return; ta.value = S.draft = ""; const m = { id: `p${Date.now()}`, from: "me", body: t, at: new Date().toISOString() }; S.thread = [...(S.thread || []), m]; draw(true);
          try { await api("/send", { json: { product: cfg.id, body: t } }); setTimeout(thread, 2500); } catch (x) { S.thread = S.thread.filter((y) => y !== m); S.draft = t; if (!x.silent) toast(x.message); draw(); } }; },
      poll: () => thread() };
    async function thread() { if (S.tab !== "chat") return; try { const r = await api(`/thread?product=${cfg.id}${native ? "&store=1" : ""}`), old = JSON.stringify((S.thread || []).map((m) => m.id)); S.offline = false; S.thread = r.messages; if (old !== JSON.stringify(r.messages.map((m) => m.id))) draw(true); } catch (e) { if (S.thread === null) { S.thread = []; draw(); } if (e.offline && !S.offline) { S.offline = true; draw(); } } }
    const delSheet = () => sheet("Delete your app account?", h`<p>You'll be signed out on every phone and a person removes your app data. Your service keeps running, and you can sign in again anytime. To end the service too, message us and a person will help.</p>`, "Delete my account", () => { api("/delete-account", { json: {} }).then(async () => { await forget(); draw(true); toast("Your app account is deleted."); }).catch((e) => toast(e.message)); }, { bad: true });
    const me = { id: "me", label: "Account", title: "Account", icon: I.me,
      body: () => h`<section class="card"><div class="who"><div class="av" aria-hidden="true">${(S.home?.business || cfg.name)[0]}</div><div><b>${S.home?.business || cfg.name}</b><span>${S.home?.owner || ""}</span></div></div></section>
        ${S.home?.learned ? h`<section class="card list"><button class="setting" data-do="learned">What ${cfg.name} has learned${S.home.learned.rules.length ? h`<span class="hint">${S.home.learned.rules.length} ${S.home.learned.rules.length === 1 ? "rule" : "rules"}</span>` : ""}</button>${(cfg.settings?.(ctx) || []).map((x, i) => h`<button class="setting" data-extra="${i}">${x.label}</button>`)}${["on", "off"].includes(alertState()) ? h`<button class="setting" data-do="alerts">Alerts on this device<span class="hint">${alertState() === "on" ? "On" : "Off"}</span></button>` : ""}</section>` : ""}
        <section class="card list"><button class="setting" data-tab="chat">Get help from a person</button><button class="setting" data-do="report">Report something the AI wrote</button><a class="setting" href="mailto:support@divoit.com">Email support@divoit.com</a><a class="setting" href="https://divoit.com/privacy/" target="_blank" rel="noopener">Privacy policy</a><a class="setting" href="https://divoit.com/terms/" target="_blank" rel="noopener">Terms</a></section>
        <section class="card list"><button class="setting" data-do="out">${S.demo ? "Leave the demo" : "Sign out"}</button>${S.demo ? "" : h`<button class="setting bad" data-do="del">Delete my app account</button>`}</section><p class="small">${cfg.name} by Divoit AI, version ${VERSION}</p>`,
      wire(r) { const w = $("[data-do=learned]", r); if (w) w.onclick = learnedSheet; r.querySelectorAll("[data-extra]").forEach((b) => { b.onclick = cfg.settings(ctx)[+b.dataset.extra].open; }); const al = $("[data-do=alerts]", r); if (al) al.onclick = () => (S.alerts ? alertsOff() : alertsOn()); $("[data-do=report]", r).onclick = () => report("message or draft", 0, ""); $("[data-do=out]", r).onclick = async () => { if (!S.demo) api("/logout", { json: {} }).catch(() => {}); await forget(); draw(true); };
        const x = $("[data-do=del]", r); if (x) x.onclick = delSheet; } };
    const tabs = [...cfg.tabs.map((t) => (typeof t === "function" ? t(ctx) : t)), chat, me];
    S.tab = tabs[0].id;

    // ---------- drawing ----------
    let last = "";
    function draw(scroll) {
      if (!S.token && !S.demo) { last = ""; return login(); }
      const off = S.home?.stage === "none", early = ["signup", "sample", "sampling", "plan"].includes(S.home?.stage), shown = off || early ? tabs.filter((x) => x === tabs[0] || x === chat || (x.id === "new" && S.home.stage === "sample")) : tabs; // not their service: the note and a way to ask, nothing else
      const t = shown.find((x) => x.id === S.tab) || tabs[0], loadingNow = !S.home && t.id !== "chat";
      const html = h`${S.demo ? h`<div class="demo" role="note">Demo with sample data<button data-exit>Exit</button></div>` : S.offline ? h`<div class="off" role="status">No connection. Showing what we had last.</div>` : ""}
        <header class="top"><div><h1>${early && t === tabs[0] ? `Welcome to ${cfg.name}` : t.title}</h1><div class="biz">${S.home?.business || ""}</div></div></header>
        <main class="main ${t.id}">${loadingNow ? raw('<div class="spin" role="status" aria-label="Loading"></div>') : h`${t === tabs[0] && !off ? h`${alertCard()}${askCard()}` : ""}${(t === tabs[0] && signup()) || t.body()}${(off || early) && t === tabs[0] ? h`<button class="btn alt" data-other>Use a different number</button><button class="flag" data-del>Delete my app account</button>` : ""}`}</main>${loadingNow ? "" : t.after?.() || ""}
        <nav class="tabs" aria-label="Main">${shown.map((x) => { const n = S.home && x.count?.(); return h`<button data-tab="${x.id}" ${x === t ? raw('aria-current="page"') : ""}>${x.icon}${x.label}${n ? h`<span class="badge" aria-label="${n} waiting">${n}</span>` : ""}</button>`; })}</nav>`.raw;
      if (html !== last) { // nothing changed: leave the screen (and whatever is being typed) alone
        const y = scrollY, typing = document.activeElement?.closest?.(".compose") ? [document.activeElement.selectionStart] : null;
        root.innerHTML = last = html; if (!(t === tabs[0] && signup())) t.wire?.(root); wireAsk(root); wireSignup(root); const ao = $("[data-alerts]", root), an = $("[data-noalerts]", root); if (ao) ao.onclick = alertsOn; if (an) an.onclick = () => { S.noAlertCard = true; store.set("noalerts", "1"); draw(); };
        root.querySelectorAll("[data-tab]").forEach((b) => { b.onclick = () => { S.tab = b.dataset.tab; draw(true); if (S.tab === "chat") thread(); else refresh(); }; });
        const ot = $("[data-other]", root); if (ot) ot.onclick = async () => { if (!S.demo) api("/logout", { json: {} }).catch(() => {}); await forget(); draw(true); };
        const dl = $("[data-del]", root); if (dl) dl.onclick = delSheet;
        const ex = $("[data-exit]", root); if (ex) ex.onclick = async () => { await forget(); draw(true); };
        if (typing) { const a = $(".compose textarea"); a?.focus(); a?.setSelectionRange(typing[0], typing[0]); }
        scrollTo(0, scroll ? 0 : y);
      } else if (scroll) scrollTo(0, 0);
      if (t.id === "chat" && scroll) scrollTo(0, document.body.scrollHeight);
      root.querySelectorAll("[data-n]").forEach((c) => { const b = S.busy.has(+c.dataset.n); c.classList.toggle("busy", b); c.inert = b; });
    }

    // ---------- sign in ----------
    function login(phone, error) {
      root.innerHTML = h`<main class="login"><img class="mark" src="${window.DIVOIT_ICON || "icon.png"}" alt=""><div><h1>${cfg.headline}</h1><p class="lede">${cfg.lede}</p></div>
        <form novalidate>${phone ? h`<label class="field">6-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><span class="hint">We texted it to ${phone}.</span></label>` : h`<label class="field">Your mobile number<input name="phone" type="tel" autocomplete="tel" placeholder="(612) 555-0123" required><span class="hint">We'll text you a sign-in code, so there's no password.${native ? "" : " New here? Start with your number too. You agree to get sign-in codes by text. Message and data rates may apply. Reply STOP to end."}</span></label>`}
        <p class="err" role="alert" ${error ? "" : raw("hidden")}>${error || ""}</p><button class="btn go">${phone ? "Sign in" : "Text me a code"}</button>${phone ? h`<button class="btn alt" type="button" data-again>Use a different number</button>` : h`<button class="btn alt" type="button" data-demo>Look around with sample data</button>`}</form>
        <p class="small">${native ? "This app is for Divoit clients. " : ""}Need a hand? <a href="mailto:support@divoit.com">support@divoit.com</a><br><a href="https://divoit.com/privacy/" target="_blank" rel="noopener">Privacy</a> and <a href="https://divoit.com/terms/" target="_blank" rel="noopener">terms</a></p></main>`.raw;
      const f = $("form", root), b = $(".btn.go", f), err = (t) => { const e = $(".err", f); e.textContent = t; e.hidden = !t; };
      f.onsubmit = async (e) => { e.preventDefault(); const v = new FormData(f), num = (v.get(phone ? "code" : "phone") || "").trim(), digits = num.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
        if (digits.length !== (phone ? 6 : 10)) return err(phone ? "Enter the 6 digits from the text." : "Enter your 10-digit mobile number."); err(""); b.disabled = true;
        try { if (!phone) { await api("/login/code", { json: { phone: digits, app: cfg.id, web: !native } }); return login(`(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`); }
          const r = await api("/login/verify", { json: { phone, code: digits, app: cfg.id } }); if (r.demo) return startDemo(); await signedIn(r.token); }
        catch (x) { err(x.message); b.disabled = false; } };
      const a = $("[data-again]", f), d = $("[data-demo]", f); if (a) a.onclick = () => login(); if (d) d.onclick = startDemo; if (phone) $("input", f).focus();
    }
    const startDemo = () => { S.demo = cfg.demo(); S.home = S.thread = null; S.tab = tabs[0].id; draw(true); refresh(); };
    async function signedIn(token) { S.token = token; await store.set("token", token); S.home = S.thread = null; S.tab = tabs[0].id; draw(true); refresh(); }

    // ---------- start ----------
    (async () => {
      const q = new URLSearchParams(location.search), inv = q.get("invite"); if (inv) history.replaceState(null, "", location.pathname);
      S.token = await store.get("token"); const al = await store.get("alerts"); S.alerts = !!al && (!ONSITE || al === who()) && canPush && Notification.permission === "granted"; S.noAlertCard = !!(await store.get("noalerts"));
      const kept = JSON.parse((await store.get("home")) || "null"); if (S.token && kept && (!ONSITE || kept.who === who()) && Date.now() - kept.at < 7 * DAY) S.home = kept.home; // review texts are never kept long on the phone
      if (inv) try { await signedIn((await api("/login/invite", { json: { token: inv } })).token); } catch (e) { draw(); if (!S.token) login(null, e.message); else toast(e.message); }
      else if (q.has("demo") && !S.token) startDemo(); else { draw(); refresh(); }
      const tick = () => { if (document.hidden || $("dialog")) return; const t = tabs.find((x) => x.id === S.tab); if (S.token) t?.poll ? t.poll() : refresh(); };
      setInterval(() => { if (S.tab === "chat") tick(); }, 4000); setInterval(() => { if (S.tab !== "chat") tick(); }, 20000); setInterval(() => { if (S.tab !== "chat" && (S.home?.unused || S.home?.redoing?.length)) tick(); }, 4000); // a post is being made: look more often
      document.addEventListener("visibilitychange", tick); addEventListener("online", () => refresh());
      native?.App?.addListener("backButton", () => { const d = $("dialog"); if (d) d.close(); else if ((S.token || S.demo) && S.tab !== tabs[0].id) ctx.go(tabs[0].id); else native.App.exitApp(); });
    })();
    return ctx;
  };
})();
