// Minya: your Google reviews, each with a reply ready to post.
{ const N = window.DIVOIT_NAMES.minya.name;
Divoit({
  id: "minya", name: N, headline: "Every review, answered in your voice.", lede: `${N} writes the reply. You read it, change it if you like, and post it with one tap.`,
  tabs: [
    ({ S, h, I, act, sheet, field, chips, ago, empty, toChat, report, askWhy }) => {
      const stars = (n) => h`<span class="stars" role="img" aria-label="${n} out of 5 stars">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>`;
      const head = (i) => h`<div class="who"><div class="av" aria-hidden="true">${(i.reviewer || "G")[0]}</div><div><b>${i.reviewer || "A guest"}</b>${stars(i.stars)}<span> ${ago(i.at)}</span></div></div>${i.text ? h`<p class="quote">${i.text}</p>` : h`<p class="quote none">No words, just stars.</p>`}`;
      window.minyaHead = head;
      const card = (i) => h`<article class="card" data-n="${i.n}" aria-label="Review from ${i.reviewer}">${head(i)}
        ${i.status === "failed" ? h`<div class="note hold">${I.warn}<div><b>This didn't post</b>Google didn't take it. You can try again.</div></div>` : i.hold ? h`<div class="note hold">${I.warn}<div><b>Read this one carefully</b>${i.note}</div></div>` : ""}
        <div class="reply"><h3>Your reply</h3><p>${i.reply}</p></div>
        <button class="btn go" data-act="approve">Post to Google</button>
        <div class="row"><button class="btn alt" data-act="edit">Edit</button><button class="btn alt" data-act="rewrite">Rewrite</button><button class="btn alt" data-act="skip">Skip</button></div><button class="flag" data-flag>Report this reply</button></article>`;
      const result = (n, good) => (home, message) => (home.done.find((i) => i.n === n)?.status === "posted" ? good : message);
      const edit = (i) => sheet(i.status === "posted" ? "Change your reply" : "Edit your reply", field("Your reply", "text", i.reply, "These exact words go on Google."), "Post to Google", (f) => { const text = f.get("text").trim(); if (!text) return "Please type your reply first."; act("edit", i.n, { text }, result(i.n, "Your reply is on Google.")); });
      window.minyaEdit = edit;
      return { id: "home", label: "Reviews", title: "Reviews", icon: I.star, count: () => S.home.waiting.length,
        body() {
          const x = S.home;
          if (x.stage === "error") return empty(I.warn, "We couldn't load your reviews", "Please check your connection. We'll keep trying.");
          if (x.stage === "none") return empty(I.star, `${N} isn't on for this number`, "If you think that's a mistake, send us a message.", toChat());
          if (x.stage === "paused") return empty(I.star, `${N} is paused`, "Your reviews will show up here again when your plan is back on.", toChat());
          if (x.sample) return h`<article class="card"><h2>How does this sound?</h2><p>This is how your replies will read. Nothing is posted yet.</p><div class="reply"><h3>Sample reply</h3><p>${x.sample}</p></div><button class="btn go" data-ok>Sounds good</button><button class="btn alt" data-change>Change it</button></article>`;
          if (x.stage === "setup") return empty(I.star, "Almost ready", "We're finishing your setup. We'll let you know if we need anything from you.", toChat());
          if (!x.waiting.length) return empty(I.done, "You're all caught up", "New Google reviews show up here with a reply ready, usually around 9 in the morning.");
          return h`${x.waiting.map(card)}`;
        },
        wire(r) {
          const ok = r.querySelector("[data-ok]"), ch = r.querySelector("[data-change]");
          if (ok) ok.onclick = () => act("sample_ok", 0); if (ch) ch.onclick = () => sheet("What should change?", field(`Tell ${N} in your own words`, "text", ""), "Send", (f) => { const text = f.get("text").trim(); if (!text) return "Please type what should change."; act("sample_change", 0, { text }, () => "Got it. Your new sample is on its way."); });
          r.querySelectorAll("[data-n]").forEach((c) => { const n = +c.dataset.n, i = S.home.waiting.find((y) => y.n === n), on = (a, f) => { c.querySelector(`[data-act=${a}]`).onclick = f; };
            const post = () => act("approve", n, {}, result(n, "Your reply is on Google."));
            on("approve", () => (i.hold ? sheet("Post this reply?", h`<p>This review needs care. Please read your reply once more.</p><div class="reply"><p>${i.reply}</p></div>`, "Yes, post it", () => { post(); }) : post()));
            on("edit", () => edit(i));
            on("rewrite", () => chips(sheet(`How should ${N} change it?`, field("In your own words", "text", ""), "Rewrite it", (f) => { const text = f.get("text").trim(); if (!text) return "Pick one or type what should change."; act("rewrite", n, { text }, () => "Here's a new version. Nothing is posted yet."); }), ["Make it shorter", "Make it warmer", "Mention what they liked"]));
            c.querySelector("[data-flag]").onclick = () => report("reply", n, i.reply);
            on("skip", async () => { if (await act("skip", n, {}, () => "Skipped. You can still reply to it under Answered.")) askWhy(n, ["It didn't sound like us", "It was too long", "I'd rather not answer this one"]); }); });
        } };
    },
    ({ S, h, I, empty }) => ({ id: "done", label: "Answered", title: "Answered", icon: I.done,
      body: () => (S.home.done.length ? h`${S.home.totals?.answered ? h`<p class="sect">${S.home.totals.answered} answered with ${N} so far</p>` : ""}${S.home.done.map((i) => h`<article class="card" data-n="${i.n}">${window.minyaHead(i)}
        ${i.status === "posted" ? h`<div class="reply"><h3>On Google</h3><p>${i.reply}</p></div>` : h`<p class="hint">${{ skipped: "You skipped this one.", approved: "Your reply is on its way to Google.", answered: "This already had a reply on Google.", gone: "The guest removed this review." }[i.status] || "Closed."}</p>`}
        ${["posted", "skipped", "answered"].includes(i.status) ? h`<button class="btn alt" data-edit>${i.status === "posted" ? "Change reply" : "Reply to it"}</button>` : ""}</article>`)}` : empty(I.done, "Nothing here yet", "Reviews you've answered or skipped show up here for about four weeks.")),
      wire(r) { r.querySelectorAll("[data-edit]").forEach((b) => { b.onclick = () => window.minyaEdit(S.home.done.find((i) => i.n === +b.closest("[data-n]").dataset.n)); }); } }),
  ],
  // Sample data for "look around" and for the store reviewers. Runs on the phone only.
  demo() {
    const at = (d) => new Date(Date.now() - d * 864e5).toISOString(), R = (n, reviewer, stars, text, d, reply, x = {}) => ({ n, reviewer, stars, text, at: at(d), reply, hold: false, note: "", status: "waiting", postedAt: null, ...x });
    const home = { app: "minya", business: "Maple Street Bakery", owner: "Sample business", stage: "live", totals: { answered: 41 }, learned: { rules: ["Sign off as Maple Street Bakery", "Thank people for the specific thing they liked"], ask: "Keep thank-you replies to two sentences", replaces: null, used: 20, asWritten: 17 },
      waiting: [R(3, "Dana R.", 5, "The cardamom buns are unreal. Got there at 8 and they were still warm. The girl at the counter remembered my order from last week!", 0.2, "Warm cardamom buns at 8 in the morning is our favorite time of day too! Thank you for the kind words. We'll tell the counter team you noticed.\n\nSee you soon,\nMaple Street Bakery"),
        R(2, "Chris P.", 2, "Bread was good but we waited 25 minutes for two coffees and nobody said sorry.", 1.1, "We're sorry about the long wait, and that nobody acknowledged it. That isn't how we want a morning here to go. We're glad you liked the bread, and we hope you'll give us another chance.\n\nMaple Street Bakery", { hold: true, note: "They waited 25 minutes. You may want to check that morning's staffing before you reply." }),
        R(1, "Lena M.", 5, "", 1.6, "Thank you for the five stars!\n\nMaple Street Bakery")],
      done: [R(0, "Omar S.", 4, "Great sourdough, parking is tricky.", 4, "Thank you! Tip for next time: there's usually space behind the building.\n\nMaple Street Bakery", { status: "posted", postedAt: at(3.9) })] };
    const thread = [{ id: 1, from: "divoit", body: "Good morning! You have 3 new Google reviews. A reply is ready for each one.", at: at(0.1) }];
    return (path, json) => {
      if (path.startsWith("/home")) return structuredClone(home);
      if (path.startsWith("/thread")) return { messages: [...thread] };
      if (path === "/report") return { ok: true };
      if (path === "/send") { thread.push({ id: Date.now(), from: "me", body: json.body, at: at(0) }, { id: Date.now() + 1, from: "divoit", body: `This is the demo, so nobody is on the other end. In your own account, ${N} or a person answers here.`, at: at(0) }); return { ok: true }; }
      if (["always", "no", "remember", "forget", "why"].includes(json.action)) return window.demoLearn(home, json);
      const from = home.waiting.find((i) => i.n === json.n) ? home.waiting : home.done, i = from.find((x) => x.n === json.n);
      if (json.action === "rewrite") { i.reply = /short/i.test(json.text) ? "Thank you so much! See you soon.\n\nMaple Street Bakery" : `Thank you for taking the time to write this. ${i.stars > 3 ? "It made our whole morning, and we can't wait to see you again." : "We hear you, and we'd love the chance to do better."}\n\nMaple Street Bakery`; return { message: "", home: structuredClone(home) }; }
      from.splice(from.indexOf(i), 1); if (json.text) i.reply = json.text; if (json.action !== "skip" && i.status !== "posted") home.totals.answered++; i.status = json.action === "skip" ? "skipped" : "posted"; i.postedAt = at(0); home.done.unshift(i); return { message: "Done.", home: structuredClone(home) };
    };
  },
}); }
