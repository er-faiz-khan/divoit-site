// divoit.com/start and divoit.com/account. Talks to Divoit's own system; cards are only ever typed on Stripe's page.
(() => {
  "use strict";
  const API = (window.DIVOIT_API || "https://divoit-text-line.er-faiz-khan.workers.dev") + "/api/app", TERMS = "2026-12-31", page = document.querySelector("[data-page]").dataset.page, view = document.getElementById("view");
  const PLANS = { tatya: { name: "Tatya", what: "3 finished posts a week for Instagram, Facebook, Google and TikTok, made from your own photos. Nothing posts without your OK.", cents: 39900 }, minya: { name: "Minya", what: "A reply to every Google review, in your voice. Nothing posts without your OK.", cents: 4999, per: " per location" } };
  const APP = (id) => `/apps/${id}/`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const usd = (c) => "$" + (c % 100 ? (c / 100).toFixed(2) : (c / 100).toLocaleString("en-US"));
  const day = (iso) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "long", day: "numeric", year: "numeric" }).format(new Date(iso));
  const and = (l) => l.join(" and "), $ = (s, r = document) => r.querySelector(s);
  const keep = { get: (k) => { try { return localStorage.getItem("divoit_" + k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem("divoit_" + k) : localStorage.setItem("divoit_" + k, v); } catch { /* private window: works until closed */ } } };
  let token = keep.get("site"), plans = null, acct = null, picked = new Set(), phone = "", step = "", note = null, busy = false, draft = {};

  async function api(path, json) {
    let r; try { r = await fetch(API + path, { method: json ? "POST" : "GET", headers: { ...(token ? { authorization: "Bearer " + token } : {}), ...(json ? { "content-type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined }); }
    catch { throw new Error("No connection. Please check your internet and try again."); }
    const b = await r.json().catch(() => ({}));
    if (r.status === 401 && token) { token = null; keep.set("site", null); acct = null; step = "phone"; throw new Error("Please sign in again."); }
    if (!r.ok) throw Object.assign(new Error(b.error || "Something went wrong. Please try again."), { status: r.status });
    return b;
  }
  const price = (id) => plans?.price?.[id] ?? PLANS[id].cents, total = () => [...picked].reduce((n, id) => n + price(id), 0);
  const msg = () => (note ? `<p class="msg ${note.kind || ""}" role="${note.kind === "err" ? "alert" : "status"}">${esc(note.text)}</p>` : "");
  const say = (text, kind) => { note = text ? { text, kind } : null; };
  // One thing at a time: buttons are off until the answer is here.
  async function go(fn, form) {
    if (busy) return; busy = true; const off = [...document.querySelectorAll("#view button, #ask button")]; off.forEach((b) => (b.disabled = true));
    try { say(); await fn(); } catch (e) { say(e.message, "err"); } finally { busy = false; }
    if (form !== "leaving") draw(); else off.forEach((b) => (b.disabled = false));
    if (note) $(".msg")?.scrollIntoView({ block: "center" });
  }
  const loadAccount = async (check) => { acct = await api("/web/account" + (check ? "?check=1" : "")); };

  // ---------- signing in with a texted code ----------
  const signIn = (title, words) => step === "code" ? `<form class="panel" data-do="verify"><h2>Enter the code we texted</h2><p class="muted">It went to ${esc(phone)} and works for 10 minutes.</p>${msg()}
      <div class="field code"><label for="code">6-digit code</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
      <button class="btn" type="submit">Continue</button><button class="link" type="button" data-do="other">Use a different number</button></form>`
    : `<form class="panel" data-do="phone"><h2>${title}</h2><p class="muted">${words}</p>${msg()}
      <div class="field"><label for="phone">Mobile number</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(612) 555-0123" value="${esc(phone)}" required></div>
      <button class="btn" type="submit">Text me a code</button>
      <p class="fine">By continuing you agree to get sign-in codes by text from Divoit. Everything else is in the app. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. See our <a href="/privacy/">privacy policy</a> and <a href="/terms/">terms</a>.</p></form>`;
  const DO = {
    phone: (f) => go(async () => { phone = f.get("phone").trim(); await api("/login/code", { phone, web: true, site: true, app: page === "start" ? [...picked][0] : undefined }); step = "code"; }),
    verify: (f) => go(async () => { const r = await api("/login/verify", { phone, code: f.get("code"), site: true, app: page === "start" ? [...picked][0] : undefined }); token = r.token; if (!token) throw new Error("That number can't sign in here."); keep.set("site", token); step = ""; await loadAccount(); }),
    other: () => { step = "phone"; say(); draw(); },
    out: () => go(async () => { await api("/logout", {}).catch(() => {}); token = null; keep.set("site", null); acct = null; step = "phone"; }),
  };

  // ---------- divoit.com/start ----------
  const REVIEWING = () => token && acct;
  function drawStart() {
    const open = (id) => plans.open[id] || acct?.canStart?.includes?.(id) || tryout;
    if (acct && !["none", "intake", "details", "restart", "sample", "ready_for_billing", "link_sent", "lost", "canceled"].includes(acct.stage)) { view.innerHTML = `<div class="panel"><h2>You already have a plan</h2><p>You can see it, add to it or cancel it on your account page.</p><a class="btn" style="align-self:flex-start" href="/account/">Go to my account</a></div>`; return; }
    const cards = Object.entries(PLANS).map(([id, p]) => `<label class="pick"><input type="checkbox" name="plan" value="${id}" ${picked.has(id) ? "checked" : ""} ${open(id) ? "" : "disabled"}><b class="t">${p.name}</b><span class="amt">${usd(price(id))}<small>/month${p.per || ""}</small></span><span class="d">${p.what}${open(id) ? "" : " <b>Opening soon.</b>"}</span></label>`).join("");
    if (!Object.keys(PLANS).some(open)) { view.innerHTML = `<div class="stack"><p class="msg hold">Online sign-ups open soon. Want to be first? <a href="sms:+16124714638">Text us at (612) 471-4638</a> or <a href="mailto:support@divoit.com">email support@divoit.com</a>.</p>${cards}</div>`; return; }
    const lines = [...picked].map((id) => `<div class="row"><span>${PLANS[id].name}</span><span class="num">${usd(price(id))}</span></div>`).join("");
    const sum = `<aside class="panel sum" aria-label="Your plan"><h2>Your plan</h2>${lines || '<p class="muted">Nothing chosen yet.</p>'}${picked.size ? `<div class="row total"><span>Each month</span><b>${usd(total())}</b></div><p class="fine">You pay today, then every month on the same date until you cancel. No setup fee and no contract.</p>${plans.codes ? '<p class="fine"><b>Have a discount code?</b> Enter it on the payment page. You\'ll see the new price before you pay.</p>' : ""}` : ""}</aside>`;
    let main;
    if (!step || step === "pick") main = REVIEWING() ? details() : `<form class="stack" data-do="picked">${msg()}${cards}<button class="btn" type="submit">Continue</button><p class="fine">More than one location, or not sure what you need? <a href="mailto:support@divoit.com">Write to us</a> and a person will help. Already a client? <a href="/account/">Sign in</a>.</p></form>`;
    else main = signIn("What's your mobile number?", "We'll text you a code. You'll use this number to sign in to the app, too.");
    if (step === "pick") main = `<form class="stack" data-do="picked">${msg()}${cards}<button class="btn" type="submit">Continue</button></form>`;
    view.innerHTML = `<div class="cols"><div>${main}</div>${sum}</div>`;
  }
  function details() {
    const v = { ...(acct.form || {}), ...draft }, F = (k, label, x = "", more = "") => `<div class="field"><label for="${k}">${label}</label><input id="${k}" name="${k}" value="${esc(v[k])}" maxlength="200" ${x}>${more}</div>`;
    return `<form class="panel" data-do="pay" novalidate><h2>About your business</h2>${msg()}
      <div class="two">${F("businessName", "Business name", 'autocomplete="organization" required')}${F("ownerName", "Your name", 'autocomplete="name" required')}</div>
      ${picked.has("tatya") ? F("businessType", "What you do", 'placeholder="Bakery, salon, plumber..." required') : ""}
      ${F("address", "Business address or service area", 'autocomplete="street-address" required')}
      <div class="two">${F("email", "Email", 'type="email" autocomplete="email" required', "<small>For receipts.</small>")}${F("website", "Website or social page <span>(optional)</span>", 'autocomplete="url"')}</div>
      <label class="agree"><input type="checkbox" name="agree" ${draft.agree ? "checked" : ""}><span>I agree to pay <b>${usd(total())} every month</b>${plans.codes ? " (less any discount code)" : ""} for ${and([...picked].map((id) => PLANS[id].name))} until I cancel, and to the <a href="/terms/" target="_blank" rel="noopener">terms</a>. I can cancel anytime on my account page. It then keeps working to the end of the month I paid for, and paid months aren't refunded.</span></label>
      <button class="btn" type="submit" ${picked.size ? "" : "disabled"}>Continue to secure payment</button>
      <p class="fine">You'll pay on Stripe's secure page. Divoit never sees your card number.</p>
      <button class="link" type="button" data-do="repick">Change my plan</button></form>`;
  }
  DO.picked = () => { if (!picked.size) { say("Please choose at least one.", "err"); return draw(); } say(); step = token && acct ? "" : "phone"; draw(); };
  DO.repick = () => { step = "pick"; say(); draw(); };
  DO.pay = (f) => { draft = Object.fromEntries(f); draft.agree = f.get("agree") === "on"; let away = false; return go(async () => { const r = await api("/web/start", { ...draft, services: [...picked], terms: TERMS }); away = true; location.href = r.url || "/account/?paid=1"; view.innerHTML = '<p class="msg">Opening the secure payment page…</p>'; await new Promise((x) => setTimeout(x, 8000)); }, undefined); };

  // ---------- divoit.com/account ----------
  const STATE = { pending: "Starts once you've paid", setup: "Being set up", live: "On", paused: "Paused" };
  function drawAccount() {
    if (!token) { step = step || "phone"; view.innerHTML = `<div style="max-width:520px">${signIn("Sign in", "Enter the mobile number you signed up with and we'll text you a code.")}</div>`; return; }
    const a = acct; if (!a) { view.innerHTML = `${msg()}<button class="btn" type="button" data-do="retry" style="margin-top:16px">Try again</button>`; return; }
    const foot = `<p class="fine">Need a hand? Email <a href="mailto:support@divoit.com">support@divoit.com</a>.</p><button class="link" type="button" data-do="out">Sign out</button>`;
    if (["none", "canceled", "lost"].includes(a.stage) || (!a.services.length && a.form)) { view.innerHTML = `<div class="stack">${msg()}<div class="panel"><h2>${a.stage === "canceled" ? "Your plan has ended" : "You don't have a plan yet"}</h2><p class="muted">${a.stage === "canceled" ? "Thanks for being with us. You can start again anytime." : "Choose Tatya, Minya or both and you're set."}</p><a class="btn" style="align-self:flex-start" href="/start/">See plans</a></div>${foot}</div>`; return; }
    const top = a.stage === "link_sent" ? `<div class="msg hold"><p>Your plan starts once you've paid.</p>${a.payUrl ? `<p style="margin-top:10px"><a class="btn" href="${esc(a.payUrl)}">Pay ${a.total !== null ? usd(a.total) : ""} now</a></p>` : ""}</div>`
      : a.stage === "past_due" ? `<p class="msg err">Your last payment didn't go through. Please update your card${a.portalUrl ? " below" : " from the email Stripe sent you"}, and we'll try again.</p>`
      : a.stage === "cancel_requested" ? `<p class="msg hold">Your plan is ending and you won't be charged again.</p>` : ["paused", "pause_scheduled"].includes(a.stage) && a.pauseUntil ? `<p class="msg hold">${a.stage === "paused" ? "Your plan is paused" : "A pause is planned"}. It restarts on ${day(a.pauseUntil)}.</p>` : "";
    const paid = !["link_sent", "ready_for_billing", "sample", "details", "intake"].includes(a.stage);
    // Just signed up: the next step is in the app, so say so here. We don't text it.
    const fresh = paid && !["cancel_requested", "past_due"].includes(a.stage) ? a.services.filter((s) => s.status === "setup") : [];
    const next = fresh.length ? `<section class="panel next" aria-label="What's next"><h2>What's next</h2><ol><li><b>Open ${and(fresh.map((s) => esc(s.name)))}.</b> ${fresh.length > 1 ? "They open" : "It opens"} right here in your browser, and you're already signed in.</li><li><b>Turn on alerts,</b> so your phone tells you when something is ready. On iPhone, tap Share, then Add to Home Screen, and open it from there first (it may ask for a new code).</li>${fresh.some((s) => s.id === "tatya") ? "<li><b>Connect your social accounts.</b> In Tatya, open Messages and send a day and time that works. It takes about 10 minutes with a Divoit Representative.</li>" : ""}${fresh.some((s) => s.id === "minya") ? "<li><b>Connect your Google reviews.</b> In Minya, open Messages and follow the steps.</li>" : ""}</ol><div class="cta-row">${fresh.map((s) => `<a class="btn" href="${APP(s.id)}">Open ${esc(s.name)}</a>`).join("")}</div></section>` : "";
    const list = a.services.map((s) => `<div class="svc"><h3>${esc(s.name)}</h3><span class="num">${s.cents ? usd(s.cents) + "/mo" : a.stage === "free" ? "Free" : ""}</span>${s.off ? `<p class="state">${esc(s.off)}</p>` : ""}<p class="state">${s.endsAt ? `Works until ${day(s.endsAt)}, then ends` : STATE[s.status] || ""}</p>
        ${paid ? `<div class="acts"><a class="btn ghost sm" href="${APP(s.id)}">Open ${esc(s.name)}</a>${s.endsAt ? `<button class="btn sm" type="button" data-do="ask" data-a="keep" data-s="${s.id}">Keep ${esc(s.name)}</button>` : a.stage === "free" ? "" : `<button class="btn warn sm" type="button" data-do="ask" data-a="cancel" data-s="${s.id}">Cancel ${esc(s.name)}</button>`}</div>` : ""}</div>`).join("");
    const bill = a.stage === "free" ? '<p class="muted">Your account is free. There is nothing to pay.</p>' : a.trialEndsAt ? `<p>Your free week ends ${day(a.trialEndsAt)}. Nothing is charged unless you choose to continue.</p>`
      : `${a.total !== null ? `<div class="row total" style="border:0;padding:0"><span>Each month</span><b>${usd(a.total)}</b></div>` : ""}${a.renewsAt && a.stage !== "cancel_requested" ? `<p class="muted">Next payment: ${day(a.renewsAt)}</p>` : ""}${a.portalUrl ? `<a class="btn ghost" href="${esc(a.portalUrl)}">Update card or see receipts</a><p class="fine">Opens Stripe's secure page. Sign in there with your email.</p>` : paid ? '<p class="fine">To change your card or get a receipt, email support@divoit.com.</p>' : ""}`;
    const add = a.add.map((s) => `<div class="panel"><div class="row"><h2>Add ${esc(s.name)}</h2>${s.cents ? `<span class="num">${usd(s.cents)}/mo</span>` : ""}</div><p class="muted">${PLANS[s.id].what}</p><button class="btn ghost" type="button" style="align-self:flex-start" data-do="ask" data-a="add" data-s="${s.id}">Add ${esc(s.name)}</button></div>`).join("");
    view.innerHTML = `<div class="stack">${msg()}${top}${next}<div class="cols"><div class="stack"><section class="panel" aria-label="Your plan"><h2>${esc(a.business || "Your plan")}</h2>${list}</section>${add}</div><aside class="panel sum" aria-label="Billing"><h2>Billing</h2>${bill}</aside></div>${foot}</div>`;
  }
  DO.retry = () => go(() => loadAccount());
  DO.ask = (_, b) => {
    const { a, s: id } = b.dataset, s = acct.services.find((x) => x.id === id) || acct.add.find((x) => x.id === id), d = $("#ask"), n = esc(s.name), last = a === "cancel" && acct.services.filter((x) => !x.endsAt).length === 1;
    const T = { cancel: [`Cancel ${n}?`, `<p>${acct.renewsAt ? `${n} keeps working until ${day(acct.renewsAt)}, the end of the month you paid for. You won't be charged for it again.` : `${n} stops and nothing more is charged.`}</p>${!last && acct.renewsAt ? `<p>Your plan then costs ${usd(acct.total - s.cents)} a month.</p>` : ""}`, `Yes, cancel ${n}`, "Go back"],
      keep: [`Keep ${n}?`, `<p>${n} stays on and your plan goes on as before${s.cents ? `, with ${n} at ${usd(s.cents)} a month` : ""}.</p>`, `Yes, keep ${n}`, "Go back"],
      add: [`Add ${n}`, `<p>Your plan becomes <b>${usd(acct.total + s.cents)} a month</b>. The part for the rest of this month is added to your next bill.</p><label class="agree"><input type="checkbox" id="agree"><span>I agree to pay ${usd(acct.total + s.cents)} every month until I cancel, and to the <a href="/terms/" target="_blank" rel="noopener">terms</a>.</span></label>`, `Add ${n}`, "Go back"] }[a];
    d.innerHTML = `<h2>${T[0]}</h2>${T[1]}<p class="msg err" id="askErr" hidden></p><div class="cta-row"><button class="btn ${a === "cancel" ? "warn" : ""}" type="button" id="yes">${T[2]}</button><button class="btn ghost" type="button" id="no">${T[3]}</button></div>`;
    $("#no").onclick = () => d.close();
    $("#yes").onclick = () => { const agree = $("#agree")?.checked; if (a === "add" && !agree) { const e = $("#askErr"); e.textContent = "Please tick the box first."; e.hidden = false; return; }
      go(async () => { try { const r = await api("/web/change", { action: a, service: id, agree }); acct = r.account; say(r.message); } finally { d.close(); } }); };
    d.showModal();
  };

  const draw = () => (page === "start" ? drawStart() : drawAccount());
  view.addEventListener("submit", (e) => { const f = e.target.closest("[data-do]"); if (!f) return; e.preventDefault(); DO[f.dataset.do](new FormData(f)); });
  view.addEventListener("click", (e) => { const b = e.target.closest("button[data-do]"); if (b) DO[b.dataset.do](null, b); });
  view.addEventListener("change", (e) => { if (e.target.name !== "plan") return; e.target.checked ? picked.add(e.target.value) : picked.delete(e.target.value); say(); draw(); $(`input[value=${e.target.value}]`)?.focus(); });
  view.addEventListener("input", (e) => { if (page === "start" && e.target.form?.dataset.do === "pay") draft[e.target.name] = e.target.type === "checkbox" ? e.target.checked : e.target.value; });

  const q = new URLSearchParams(location.search), tryout = q.has("try");
  for (const id of (q.get("plan") || "").split(",")) if (PLANS[id]) picked.add(id);
  (async () => {
    try {
      if (page === "start") plans = await api("/web/plans").catch(() => ({ open: {}, price: {} }));
      if (token) {
        const back = page === "account" && q.has("paid"); await loadAccount(back);
        if (back) { history.replaceState(null, "", "/account/"); for (let i = 0; i < 5 && acct.stage === "link_sent"; i++) { view.innerHTML = '<p class="msg">Checking your payment…</p>'; await new Promise((r) => setTimeout(r, 2500)); await loadAccount(true); }
          if (acct.stage === "link_sent") say("We can't see your payment yet. It can take a minute, so please look again shortly.", "hold"); else if (acct.stage === "active") say("Thank you, your plan is on! Here's what's next."); }
      }
      if (page === "start") for (const id of [...picked]) if (!(plans.open[id] || acct?.canStart?.includes?.(id) || tryout)) picked.delete(id);
    } catch (e) { if (token) say(e.message, "err"); }
    draw();
  })();
})();
