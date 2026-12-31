// Tatya: send a photo, see the finished post on every network, approve it.
{ const N = window.DIVOIT_NAMES.tatya.name;
const timeSheet = ({ sheet, h, act }, p, hint) => { const q = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(p.when)).map((x) => [x.type, x.value]));
  sheet("When should it go out?", h`<label class="field">Day and time<input type="datetime-local" name="when" value="${q.year}-${q.month}-${q.day}T${q.hour}:${q.minute}" required><span class="hint">${hint}</span></label>`, "Save the time", (f) => { const w = (f.get("when") || "").slice(0, 16); if (!w) return "Pick a day and time."; act("retime", p.n, { when: w }); }); };
// Logo, posts they like, store details and the halal sign: what Tatya needs to know to look like them from the first post.
const styleSheet = ({ S, h, raw, sheet, api, toast, $, draw }) => { const y = S.home.style, line = (label, name, value, o = {}) => h`<label class="field">${label}<input name="${name}" value="${value}" maxlength="${o.max || 80}" type="${o.type || "text"}">${o.hint ? h`<span class="hint">${o.hint}</span>` : ""}</label>`;
  const d = sheet("Your style", h`<p>${N} uses this in every post. Please check what we found and fix anything that's off.</p>
    <div class="field">Your logo<div class="logo">${y.logo ? h`<img src="${y.logo}" alt="Your logo" data-logo>` : h`<span class="hint" data-logo>No logo yet</span>`}<label class="btn alt pick">${y.logo ? "Change" : "Add logo"}<input type="file" name="logo" accept="image/*"></label></div></div>
    <div class="field">Up to 3 posts or flyers you like<span class="hint">Yours or anyone's. ${N} learns the taste and never copies them.</span><div class="tray" data-ex>${y.examples.map((x) => h`<div><img src="${x}" alt="Example you like"></div>`)}</div><label class="btn alt pick">${y.examples.length ? "Choose others" : "Add pictures"}<input type="file" name="example" accept="image/*" multiple></label></div>
    ${y.colors.length ? h`<div class="field">Your colors<div class="swatches">${y.colors.map((c) => h`<i style="background:${c}" role="img" aria-label="${c}"></i>`)}</div><span class="hint">Not right? Say so below.</span></div>` : ""}
    ${line("Phone on your posts", "phone", y.phone, { type: "tel", max: 30, hint: "Leave empty to keep it off." })}${line("Opening hours", "hours", y.hours, { hint: "Short, such as Open daily 10am-9pm" })}${line("Ways to buy", "services", y.services, { hint: "Such as Dine in, Takeout, Delivery" })}
    <label class="switch"><span><b>Show a halal sign</b><span class="hint">Only turn this on if everything you post is halal. It's off unless you choose it.</span></span><input type="checkbox" role="switch" name="halal" value="yes" ${y.halal ? raw("checked") : ""}></label>
    <label class="field">Always or never<textarea name="note" maxlength="600" placeholder="Always use our green. Never show prices.">${y.note}</textarea></label>`, "Save", (f, dlg) => {
    const ex = f.getAll("example").filter((x) => x.size); if (ex.length > 3) return "Up to 3 pictures, please."; if ([f.get("logo"), ...ex].some((x) => x?.size > 25 * 1024 * 1024)) return "Each picture must be under 25 MB.";
    const b = $(".btn[value=ok]", dlg), err = $(".err", dlg); b.disabled = true; b.textContent = "Saving..."; err.hidden = true;
    api("/style", { form: f }).then((r) => { S.home = r.home; dlg.close(); toast(r.message); draw(); }).catch((e) => { b.disabled = false; b.textContent = "Save"; if (e.silent) return dlg.close(); err.textContent = e.message; err.hidden = false; }); return false; });
  $("[name=logo]", d).onchange = (e) => { const x = e.target.files[0]; if (x) $("[data-logo]", d).replaceWith(Object.assign(new Image(), { src: URL.createObjectURL(x), alt: "Your new logo" })); };
  $("[name=example]", d).onchange = (e) => { $("[data-ex]", d).replaceChildren(...[...e.target.files].slice(0, 3).map((x) => { const w = document.createElement("div"); w.append(Object.assign(new Image(), { src: URL.createObjectURL(x), alt: "Example you like" })); return w; })); };
};
Divoit({
  id: "tatya", name: N, headline: "Your photos, turned into posts.", lede: `Send a photo. ${N} designs the post and writes the words. You approve it before it goes anywhere.`,
  settings: (ctx) => (ctx.S.home?.style ? [{ label: "Your style and store details", open: () => styleSheet(ctx) }] : []),
  tabs: [
    ({ S, h, I, act, sheet, field, chips, when, empty, toChat, report, askWhy }) => {
      const net = {}; // which network's words are showing, per post
      const card = (p) => { const k = p.networks.find((x) => x.id === net[p.n]) || p.networks[0] || { words: "" }, same = new Set(p.networks.map((x) => x.words)).size < 2;
        return h`<article class="card" data-n="${p.n}" aria-label="Post: ${p.title}">${p.video ? h`<video class="shot" src="${p.video}" poster="${p.image || ""}" controls playsinline preload="none"></video>` : p.image ? h`<img class="shot" src="${p.image}" alt="${p.title}">` : ""}
          <div class="line"><div><b>${when(p.when)}</b><span>${p.networks.map((x) => x.name).join(", ")}</span></div></div>
          ${p.check ? h`<div class="note check">${I.warn}<div><b>Please check</b>${p.check}</div></div>` : ""}
          ${p.alone ? h`<div class="note check">${I.warn}<div><b>Want the complete picture?</b>This one shows the product by itself. Left out: ${p.alone}.</div></div><button class="btn alt" data-full>Use the complete picture</button>` : ""}
          ${same ? "" : h`<div class="wrap" role="group" aria-label="Words for each network">${p.networks.map((x) => h`<button class="pill" data-net="${x.id}" aria-pressed="${x === k}">${x.name}</button>`)}</div>`}
          <p class="quote">${k.words}</p>
          <button class="btn go" data-act="approve">${p.alone ? "Approve as it is" : "Approve"}</button>
          <div class="row"><button class="btn alt" data-act="edit">Words</button><button class="btn alt" data-act="redo">Redo</button><button class="btn alt" data-act="retime">Time</button><button class="btn alt" data-act="skip">Skip</button></div><button class="flag" data-flag>Report this post</button></article>`; };
      return { id: "home", label: "Posts", title: "Posts to approve", icon: I.post, count: () => S.home.waiting.length,
        body() {
          const x = S.home, making = (x.redoing?.length || 0) + (x.unused || 0);
          if (x.stage === "error") return empty(I.warn, "We couldn't load your posts", "Please check your connection. We'll keep trying.");
          if (x.stage === "none") return empty(I.post, `${N} isn't on for this number`, "If you think that's a mistake, send us a message.", toChat());
          if (x.stage === "ended") return empty(I.post, "Your free week has ended", "Please check your text messages from Divoit to see what's next.", toChat());
          if (x.stage === "paused") return empty(I.post, `${N} is paused`, "Your posts will show up here again when your plan is back on.", toChat());
          if (x.stage !== "live") return x.connecting ? empty(I.post, "Let's connect your accounts", "It takes about 10 minutes together with a Divoit Representative. Which day and time works for you?", toChat("Send a day and time")) : empty(I.post, "Almost ready", "We're finishing your setup. You can already send photos.", h`<button class="btn go" data-tab="new">Send a photo</button>`);
          return h`${x.style && !x.style.done ? h`<section class="card"><h2>Make it look like you</h2><p>Check your logo, store details and style, so every post fits your business.</p><button class="btn go" data-style>Set up your style</button></section>` : ""}${making ? h`<div class="note check" role="status">${I.post}<div><b>${N} is making ${making > 1 ? `${making} posts` : "a post"}</b>It shows up here in a few minutes.</div></div>` : ""}${x.waiting.length ? x.waiting.map(card) : making ? "" : empty(I.done, "Nothing to approve", `Send a photo or video and ${N} makes the next post from it.`, h`<button class="btn go" data-tab="new">Send a photo</button>`)}`;
        },
        wire(r) { const st = r.querySelector("[data-style]"); if (st) st.onclick = () => styleSheet(window.tatya); r.querySelectorAll("[data-n]").forEach((c) => { const n = +c.dataset.n, p = S.home.waiting.find((y) => y.n === n), on = (a, f) => { c.querySelector(`[data-act=${a}]`).onclick = f; };
          c.querySelectorAll("[data-net]").forEach((b) => { b.onclick = () => { net[n] = b.dataset.net; window.tatya.draw(); }; });
          on("approve", () => act("approve", n, {}, (x) => { const q = x.upcoming.find((y) => y.n === n); return q ? `Approved. It goes out ${when(q.when)}.` : ""; }));
          const full = c.querySelector("[data-full]"); if (full) full.onclick = () => act("redo", n, { text: "Show the complete picture with everything in it" }, () => "Got it. The version with the complete picture shows up here in a few minutes.");
          on("edit", () => sheet("Change the words", field("Words for this post", "text", (p.networks.find((x) => x.id === net[n]) || p.networks[0]).words, "The same words go to every network. Saving also approves the post."), "Save and approve", (f) => { const text = f.get("text").trim(); if (!text) return "Please type your words first."; act("edit", n, { text }, () => "Saved and approved."); }));
          on("redo", () => chips(sheet("What should be different?", field(`Tell ${N} in your own words`, "text", ""), "Make a new version", (f) => { const text = f.get("text").trim(); if (!text) return "Pick one or type what should change."; act("redo", n, { text }, () => "Got it. The new version shows up here in a few minutes."); }), ["Make the logo bigger", "Less text on the picture", "Change the headline"]));
          on("retime", () => timeSheet({ sheet, h, act }, p, "Central time. You still approve the post after this."));
          c.querySelector("[data-flag]").onclick = () => report("post", n, p.networks[0]?.words);
          on("skip", async () => { if (await act("skip", n, {}, () => "Skipped. It won't be posted.")) askWhy(n, ["Not this photo", "The words weren't right", "We already posted this"]); }); }); } };
    },
    (ctx) => { const { S, h, I, api, toast, go, $ } = ctx; let files = [], words = "", sending = false; window.tatya = ctx;
      return { id: "new", label: "Send photos", title: "Send photos", icon: I.plus,
        body: () => h`<section class="card">${files.length ? h`<div class="tray">${files.map((f, i) => h`<div>${f.type.startsWith("video") ? h`<video src="${f.url}" muted></video>` : h`<img src="${f.url}" alt="Photo ${i + 1}">`}<button data-x="${i}" aria-label="Remove photo ${i + 1}"><i>×</i></button></div>`)}</div><button class="btn alt" data-pick>Add more</button>` : h`<button class="pickbig" data-pick>${I.plus}Choose photos or videos</button>`}
          <input type="file" accept="image/*,video/*" multiple hidden>
          <label class="field">What is it?<textarea name="w" maxlength="1000" placeholder="Our new pumpkin pie, only this week">${words}</textarea><span class="hint">In your own words, or leave it empty. Please only send photos of people who are fine with being posted.</span></label>
          <button class="btn go" data-send ${files.length && !sending ? "" : h`disabled`}>${sending ? "Sending..." : `Send to ${N}`}</button></section>
          ${S.home?.ideas?.length ? h`<section class="card"><h3>What would help this week</h3><ul class="ideas">${S.home.ideas.map((x) => h`<li>${x}</li>`)}</ul><p class="hint">Any photo you already have works too.</p></section>` : ""}`,
        wire(r) { const inp = $("input[type=file]", r), ta = $("textarea", r); ta.oninput = () => { words = ta.value; };
          r.querySelectorAll("[data-pick]").forEach((b) => { b.onclick = () => inp.click(); });
          inp.onchange = () => { let big = 0, odd = 0; for (const f of inp.files) { if (!/^(image|video)\//.test(f.type)) odd++; else if (f.size > 25 * 1024 * 1024) big++; else if (files.length < 10) files.push(Object.assign(f, { url: URL.createObjectURL(f) })); } if (big) toast("Each photo or video must be under 25 MB. A shorter video works best."); else if (odd) toast("Only photos and videos, please."); ctx.draw(); };
          r.querySelectorAll("[data-x]").forEach((b) => { b.onclick = () => { URL.revokeObjectURL(files.splice(+b.dataset.x, 1)[0].url); ctx.draw(); }; });
          $("[data-send]", r).onclick = async () => { if (sending) return; sending = true; ctx.draw(); const fd = new FormData(); fd.append("product", "tatya"); fd.append("body", words.trim()); for (const f of files) fd.append("file", f, f.name || "photo.jpg");
            try { await api("/send", { form: fd }); files.forEach((f) => S.demo || URL.revokeObjectURL(f.url)); files = []; words = ""; sending = false; toast(S.home?.stage === "live" ? "Got it! Your post shows up here in a few minutes." : `Got it! ${N} starts on it once your accounts are connected.`); go("home"); ctx.refresh(); }
            catch (e) { sending = false; if (!e.silent) toast(e.message); ctx.draw(); } }; } }; },
    ({ S, h, I, when, empty, act, sheet, askWhy }) => { const row = (p) => h`<div class="line">${p.image ? h`<img src="${p.image}" alt="" loading="lazy">` : h`<div class="ph"></div>`}<div><b>${p.title || p.networks[0]?.words.slice(0, 60)}</b><span>${when(p.when)}</span><span>${p.status === "approved" ? "Approved, being scheduled" : p.status === "failed" ? "Didn't go out. We're on it." : p.status === "expired" ? "Not approved in time" : p.networks.map((x) => x.name).join(", ")}</span>${["scheduled", "approved"].includes(p.status) ? h`<div class="row"><button class="btn alt" data-move="${p.n}">Change time</button><button class="btn alt" data-cancel="${p.n}">Cancel post</button></div>` : ""}</div></div>`;
      return { id: "plan", label: "Schedule", title: "Schedule", icon: I.cal,
        body: () => (S.home.upcoming.length || S.home.done.length ? h`${S.home.upcoming.length ? h`<h2 class="sect">Coming up</h2><section class="card list">${S.home.upcoming.map(row)}</section>` : ""}${S.home.done.length ? h`<h2 class="sect">Earlier</h2><section class="card list">${S.home.done.map(row)}</section>` : ""}` : empty(I.cal, "Nothing scheduled yet", "Posts you approve show up here with their day and time.")),
        wire(r) { const find = (n) => S.home.upcoming.find((p) => p.n === n);
          r.querySelectorAll("[data-cancel]").forEach((b) => { b.onclick = () => { const p = find(+b.dataset.cancel); sheet("Cancel this post?", h`<p>"${p.title || "This post"}" is planned for ${when(p.when)}. It won't go out on any network.</p>`, "Cancel the post", () => { act("skip", p.n, {}, (x) => (x.upcoming.some((q) => q.n === p.n) ? "" : "Canceled. It won't go out.")); }, { bad: true, no: "Keep it" }); }; });
          r.querySelectorAll("[data-move]").forEach((b) => { b.onclick = () => { const p = find(+b.dataset.move); timeSheet({ sheet, h, act }, p, "Central time. It's already approved, so it goes out at the new time."); }; }); } }; },
  ],
  demo() {
    const at = (d, hr) => { const x = new Date(Date.now() + d * 864e5); if (hr) x.setUTCHours(hr, 0, 0, 0); return x.toISOString(); }, base = window.TATYA_DEMO || "demo/", N = [["instagram", "Instagram"], ["facebook", "Facebook"], ["gmb", "Google"], ["tiktok", "TikTok"]];
    const P = (n, title, img, d, hr, w, x = {}) => ({ n, title, when: at(d, hr), status: "waiting", check: "", image: typeof base === "string" ? `${base}${img}.jpg` : base[img], video: null, networks: N.map(([id, name], i) => ({ id, name, words: w[i] ?? w[0] })), ...x });
    const home = { app: "tatya", business: "Maple Street Bakery", owner: "Sample business", stage: "live", connecting: false, learned: { rules: ["Mention that we open at 8", "At most two hashtags"], ask: "Put the item name first in the headline", replaces: null, used: 20, asWritten: 16 }, networks: N.map((x) => x[1]), style: { done: false, halal: false, logo: null, examples: [], phone: "(651) 555-0142", hours: "Tue-Sun 8am-3pm", services: "Dine in, Takeout", note: "", colors: ["#fbf3e6", "#3c2a21", "#b5562c", "#e2b45c"] }, unused: 0, redoing: [], ideas: ["A photo of today's bread coming out of the oven", "A 10 second video of someone icing a cake", "Your team on a busy morning"],
      waiting: [P(4, "Cardamom buns", "buns", 1, 14, ["Warm at 8, gone by 10. Cardamom buns are back.\n12 Maple Street\n#SaintPaulEats #MapleStreetBakery", "Cardamom buns are back! We take the first tray out at 8 and they don't last long. Come say good morning at 12 Maple Street.", "Fresh cardamom buns every morning from 8 at Maple Street Bakery in Saint Paul. Stop by early, they go fast.", "Cardamom buns, straight from the oven #bakerytok #SaintPaulEats"]),
        P(5, "Oat latte", "latte", 3, 15, ["The oat latte you asked for. Now $4 on weekdays.\n#MapleStreetBakery", "You asked, we listened: oat lattes, now $4 on weekdays."], { check: "The post says $4 on weekdays. Is that still right?" })],
      upcoming: [P(3, "Saturday sourdough", "bread", (6 - new Date().getDay() + 7) % 7 || 7, 16, ["Saturday is sourdough day."], { status: "scheduled" })], done: [P(2, "Pie season", "pie", -3, 17, ["Pie season is open."], { status: "posted" })] };
    const thread = [{ id: 1, from: "divoit", body: "Your cardamom bun post is ready. Have a look and approve it when you like it.", at: at(-0.1) }]; let next = 6;
    const out = (m = "") => ({ message: m, home: structuredClone(home) });
    return (path, json, form) => {
      if (path.startsWith("/home")) return structuredClone(home);
      if (path.startsWith("/thread")) return { messages: [...thread] };
      if (path === "/style") { const g = (k) => form.get(k) || "", u = (x) => URL.createObjectURL(x), ex = form.getAll("example").filter((x) => x.size); Object.assign(home.style, { done: true, halal: g("halal") === "yes", phone: g("phone"), hours: g("hours"), services: g("services"), note: g("note"), ...(form.get("logo")?.size ? { logo: u(form.get("logo")) } : {}), ...(ex.length ? { examples: ex.map(u) } : {}) }); return out("Saved. Your next posts will use this."); }
      if (form) { home.waiting.unshift(P(next++, "Your new post", "bread", 4, 17, [`${form.get("body") || "Fresh from Maple Street this morning."}\n#MapleStreetBakery`], { image: URL.createObjectURL(form.get("file")) })); return { ok: true }; }
      if (path === "/report") return { ok: true };
      if (path === "/send") { thread.push({ id: Date.now(), from: "me", body: json.body, at: at(0) }, { id: Date.now() + 1, from: "divoit", body: `This is the demo, so nobody is on the other end. In your own account, ${N} or a person answers here.`, at: at(0) }); return { ok: true }; }
      if (["always", "no", "remember", "forget", "why"].includes(json.action)) return window.demoLearn(home, json);
      const up = home.upcoming.find((p) => p.n === json.n); if (up) { if (json.action === "skip") home.upcoming = home.upcoming.filter((p) => p !== up); else up.when = new Date(`${json.when}:00-06:00`).toISOString(); return out(json.action === "skip" ? "Canceled. It won't go out." : "Moved to the new time."); }
      const i = home.waiting.findIndex((p) => p.n === json.n), p = home.waiting[i];
      if (json.action === "retime") { p.when = new Date(`${json.when}:00-06:00`).toISOString(); return out(`Moved. Approve it when you're happy with it.`); }
      if (json.action === "redo") { p.networks.forEach((x) => { x.words = x.words.replace(/^/, "New version: "); }); return out(); }
      home.waiting.splice(i, 1); if (json.text) p.networks.forEach((x) => { x.words = json.text; });
      if (json.action !== "skip") { p.status = "scheduled"; home.upcoming.push(p); home.upcoming.sort((a, b) => a.when.localeCompare(b.when)); } return out();
    };
  },
}); }
