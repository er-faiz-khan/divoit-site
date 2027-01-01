// divoit.com/chico/start. Talks to Chico's own part of Divoit's system; cards are only ever typed on Stripe's page.
(() => {
  "use strict";
  const API = (window.DIVOIT_API || "https://divoit-text-line.er-faiz-khan.workers.dev") + "/api/chico", TERMS = "2026-12-31", KEY = "chico_token", view = document.getElementById("view");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), usd = (c) => "$" + (c % 100 ? (c / 100).toFixed(2) : c / 100), $ = (s) => view.querySelector(s);
  const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* private window: works until closed */ } } };
  let token = store.get(), plan = { open: false }, home = null, step = "phone", phone = "", note = "", busy = false, draft = {};
  async function api(path, json) {
    let r; try { r = await fetch(API + path, { method: json ? "POST" : "GET", headers: { ...(token ? { authorization: "Bearer " + token } : {}), ...(json ? { "content-type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined }); } catch { throw new Error("No connection. Please check your internet and try again."); }
    const b = await r.json().catch(() => ({})); if (r.status === 401 && token) { token = null; store.set(null); home = null; step = "phone"; throw new Error("Please sign in again."); } if (!r.ok) throw new Error(b.error || "Something went wrong. Please try again."); return b;
  }
  async function go(fn) { if (busy) return; busy = true; view.querySelectorAll("button").forEach((b) => (b.disabled = true)); note = ""; let stay = false; try { stay = (await fn()) === "leaving"; } catch (e) { note = e.message; } busy = false; if (!stay) { draw(); if (note) $(".msg.err")?.scrollIntoView({ block: "center" }); } }
  const msg = () => (note ? `<p class="msg err" role="alert">${esc(note)}</p>` : ""), F = (k, label, x = "", more = "") => `<div class="field"><label for="${k}">${label}</label><input id="${k}" name="${k}" value="${esc(draft[k])}" maxlength="200" ${x}>${more}</div>`;
  function draw() {
    if (home && !["none", "start", "pay", "ended", "trial"].includes(home.stage)) { view.innerHTML = `<div class="panel"><h2>Your school is signed up</h2><p>Everything else is in the Chico app.</p><a class="btn" style="align-self:flex-start" href="/apps/chico/">Open Chico</a></div>`; return; }
    if (!plan.open) { view.innerHTML = `<div class="stack"><p class="msg hold">Online sign-ups for Chico open soon. Want to be first? <a href="mailto:support@divoit.com">Email support@divoit.com</a>.</p></div>`; return; }
    const sum = `<aside class="panel sum" aria-label="Your plan"><h2>Your plan</h2><div class="row"><span>Chico Marketing</span><span class="num">${usd(plan.cents)}</span></div><div class="row total"><span>Each month</span><b>${usd(plan.cents)}</b></div><p class="fine">You pay today, then every month on the same date until you cancel. No setup fee and no contract.</p>${plan.codes ? '<p class="fine"><b>Have a discount code?</b> Enter it on the payment page. You\'ll see the new price before you pay.</p>' : ""}</aside>`;
    const main = token && home ? `<form class="panel" data-do="pay" novalidate><h2>About your school</h2>${msg()}
        ${F("school", "School name", 'autocomplete="organization" required', "<small>As it should appear on your flyers.</small>")}
        <div class="two">${F("owner", "Your name", 'autocomplete="name" required')}${F("role", "Your role <span>(optional)</span>", 'placeholder="Principal, office manager..."')}</div>
        ${F("address", "School address", 'autocomplete="street-address" required placeholder="12 Maple St, Saint Paul, MN 55104"')}
        <div class="two">${F("email", "Email", 'type="email" autocomplete="email" required', "<small>For receipts.</small>")}${F("website", "School website <span>(optional)</span>", 'autocomplete="url"', "<small>So Chico learns your colors.</small>")}</div>
        <label class="agree"><input type="checkbox" name="agree" ${draft.agree ? "checked" : ""}><span>I can sign up for this school. I agree to pay <b>${usd(plan.cents)} every month</b>${plan.codes ? " (less any discount code)" : ""} until I cancel, and to the <a href="/terms/" target="_blank" rel="noopener">terms</a>. I can cancel anytime in the app. It then keeps working to the end of the month I paid for, and paid months aren't refunded.</span></label>
        <button class="btn" type="submit">Continue to secure payment</button><p class="fine">You'll pay on Stripe's secure page. Divoit never sees your card number.</p><button class="link" type="button" data-do="out">Use a different number</button></form>`
      : step === "code" ? `<form class="panel" data-do="verify"><h2>Enter the code we texted</h2><p class="muted">It went to ${esc(phone)} and works for 10 minutes.</p>${msg()}<div class="field code"><label for="code">6-digit code</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div><button class="btn" type="submit">Continue</button><button class="link" type="button" data-do="other">Use a different number</button></form>`
      : `<form class="panel" data-do="phone"><h2>What's your mobile number?</h2><p class="muted">We'll text you a code. You'll use this number to sign in to the app, too.</p>${msg()}<div class="field"><label for="phone">Mobile number</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(612) 555-0123" value="${esc(phone)}" required></div><button class="btn" type="submit">Text me a code</button><p class="fine">By continuing you agree to get sign-in codes by text from Divoit. Everything else is in the app. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. See our <a href="/privacy/">privacy policy</a> and <a href="/terms/">terms</a>.</p></form>`;
    view.innerHTML = `<div class="cols"><div>${main}</div>${sum}</div>`;
  }
  const load = async () => { home = await api("/home?app=chico"); if (home.form) draft = { ...home.form, ...draft }; }; // a school that tried it first: what we know is filled in
  const DO = {
    phone: (f) => go(async () => { phone = f.get("phone").trim(); await api("/login/code", { phone, web: true }); step = "code"; }),
    verify: (f) => go(async () => { const r = await api("/login/verify", { phone, code: f.get("code") }); token = r.token; store.set(token); await load(); }),
    other: () => { step = "phone"; note = ""; draw(); }, out: () => go(async () => { await api("/logout", {}).catch(() => {}); token = null; store.set(null); home = null; step = "phone"; }),
    pay: (f) => { draft = Object.fromEntries(f); draft.agree = f.get("agree") === "on"; return go(async () => { const r = await api("/web/start", { ...draft, terms: TERMS }); view.innerHTML = '<p class="msg">Opening the secure payment page…</p>'; location.href = r.url || "/apps/chico/"; return "leaving"; }); },
  };
  view.addEventListener("submit", (e) => { const f = e.target.closest("[data-do]"); if (!f) return; e.preventDefault(); DO[f.dataset.do](new FormData(f)); });
  view.addEventListener("click", (e) => { const b = e.target.closest("button[data-do]"); if (b) DO[b.dataset.do](); });
  view.addEventListener("input", (e) => { if (e.target.form?.dataset.do === "pay") draft[e.target.name] = e.target.type === "checkbox" ? e.target.checked : e.target.value; });
  (async () => { try { plan = await api("/web/plan"); } catch (e) { note = e.message; } if (token) await load().catch((e) => { note = e.message; }); draw(); })();
})();
