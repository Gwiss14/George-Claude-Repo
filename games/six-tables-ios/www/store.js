/* ================= SAVING =================
   Every save goes to this device first. When the viewer is signed in and allowed to
   write, the same save also goes to their private account document
   (data/users/<id>/save), which then becomes the source of truth across devices. */
const Store = (() => {
  const KEY = "t6-v2";
  let doc = null, ready = false, writing = false, dirty = false, timer = null;
  let latest = null, lastJSON = "", inflight = "", status = "local", onStatus = null;

  function loadLocal() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function saveLocal(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function setStatus(s) { status = s; if (onStatus) onStatus(s); }

  function save(d) {
    latest = d; saveLocal(d);
    if (!ready) return;
    dirty = true; clearTimeout(timer); timer = setTimeout(flush, 1200);
  }

  async function flush() {
    if (!ready || writing || !dirty || !latest) return;
    const json = JSON.stringify(latest);
    dirty = false;
    if (json === lastJSON) return;
    writing = true; inflight = json;
    try {
      await doc.set({ v: 1, at: Date.now(), d: JSON.parse(json) });
      lastJSON = json;
    } catch (e) {
      const code = e && e.code;
      if (code === "unavailable" || code === "resource_exhausted") { dirty = true; setTimeout(flush, 1500 + Math.random() * 1500); }
      else { ready = false; setStatus("local"); } // can't write here: keep playing from the device copy
    } finally {
      writing = false; inflight = "";
      if (dirty && ready) { clearTimeout(timer); timer = setTimeout(flush, 800); }
    }
  }

  // getD: returns the live save; apply(d): adopts a save that came from the account
  async function connect(getD, apply, statusCb) {
    onStatus = statusCb || null;
    setStatus("local");
    if (!window.claude || typeof window.claude.use !== "function") return;
    let db = null, user = null;
    try { [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]); } catch (e) { return; }
    if (!db || !user) return;
    let id = null;
    try { id = await user.id(); } catch (e) { return; }
    if (!id) return;
    try { doc = db.doc("data/users/" + id + "/save"); } catch (e) { return; }
    setStatus("connecting");
    let snap;
    try { snap = await doc.get(); } catch (e) { setStatus("local"); return; }
    const body = snap.exists ? snap.data() : null;
    if (body && body.d && typeof body.d.bank === "number") {
      lastJSON = JSON.stringify(body.d);
      ready = true;
      apply(JSON.parse(lastJSON));
    } else {
      // first visit with an account: move this device's save into it
      ready = true; latest = getD(); dirty = true;
      await flush();
      if (!ready) return;
    }
    setStatus("cloud");
    doc.onSnapshot(s => {
      if (!s.exists || s.metadata.hasPendingWrites) return;
      const b = s.data();
      if (!b || !b.d || typeof b.d.bank !== "number") return;
      const j = JSON.stringify(b.d);
      if (j === lastJSON || j === inflight || dirty) return; // our own echo, or local changes are newer
      lastJSON = j;
      apply(JSON.parse(j));
    }, () => { ready = false; setStatus("local"); });
  }

  return { loadLocal, saveLocal, save, connect, status: () => status };
})();
