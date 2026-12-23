/* Iron Tower Tycoon - Player Account + Cloud Save
   Firebase Auth (Email/Password) is NOT enabled in project iron-tower-tycoon yet
   (identitytoolkit returns CONFIGURATION_NOT_FOUND, checked 2026-12-23), so
   accounts live in Firestore collection "accounts", one doc per username.
   Password is never stored plain: salted SHA-256 hash only.
   Progress (full game state JSON) is stored in the same doc and auto-saved.
   NOTE: Firestore rules are currently open, so this is convenience-grade
   protection, not bank-grade. Enable Firebase Auth + tight rules for real
   security (see report). Guest play works without an account. */
window.Account = (function () {
  const PROJECT_ID = "iron-tower-tycoon";
  const COLLECTION = "accounts";
  const SESSION_KEY = "iron_account_session_v1";
  const AUTOSAVE_MS = 20000;

  let applyStateCb = null;
  let current = null; // { username, displayName }
  let lastCloudSaveAt = 0;
  let lastSavedJson = "";
  let saving = false;

  const $ = (id) => document.getElementById(id);
  function apiKey() {
    return (window.FirebaseServer && window.FirebaseServer.API_KEY) || "";
  }
  function docUrl(username) {
    return "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
      "/databases/(default)/documents/" + COLLECTION + "/" +
      encodeURIComponent(username) + "?key=" + apiKey();
  }
  function toast(msg, color) {
    if (window.UI && window.UI.toast) window.UI.toast(msg, color || "#38f2ff");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function normalizeUsername(raw) {
    return String(raw || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 16);
  }
  function randomHex(n) {
    const a = new Uint8Array(n);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a)
      : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); });
    return Array.from(a).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  async function sha256(text) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Fallback (non-secure context): FNV-style, only so login still works.
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < text.length; i++) {
      h1 = Math.imul(h1 ^ text.charCodeAt(i), 0x01000193) >>> 0;
      h2 = Math.imul(h2 + text.charCodeAt(i), 0x85ebca6b) >>> 0;
    }
    return "fnv" + h1.toString(16) + h2.toString(16);
  }

  // ---- Firestore REST helpers ----
  function encField(v) {
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") {
      return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    }
    return { stringValue: String(v == null ? "" : v) };
  }
  async function fetchDoc(username) {
    const res = await fetch(docUrl(username));
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("Server error " + res.status);
    const json = await res.json();
    const out = {};
    Object.keys(json.fields || {}).forEach((k) => {
      const v = json.fields[k];
      if ("booleanValue" in v) out[k] = !!v.booleanValue;
      else if ("integerValue" in v) out[k] = parseInt(v.integerValue, 10);
      else if ("doubleValue" in v) out[k] = Number(v.doubleValue);
      else if ("stringValue" in v) out[k] = String(v.stringValue);
    });
    return out;
  }
  async function patchDoc(username, obj) {
    const fields = {};
    const mask = [];
    Object.keys(obj).forEach((k) => {
      fields[k] = encField(obj[k]);
      mask.push("updateMask.fieldPaths=" + encodeURIComponent(k));
    });
    const res = await fetch(docUrl(username) + "&" + mask.join("&"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) throw new Error("Server error " + res.status);
  }

  function progressSummary(state) {
    return {
      level: state.level || 1,
      money: Math.round(state.money || 0),
      floors: state.floorsDone || 0,
      pieces: state.piecesBuilt || 0,
    };
  }
  function stateJson() {
    try { return JSON.stringify(window.GAME_STATE || {}); } catch (_) { return ""; }
  }

  async function saveProgress(force) {
    if (!current || saving) return false;
    const now = Date.now();
    const json = stateJson();
    if (!json) return false;
    if (!force && (json === lastSavedJson || now - lastCloudSaveAt < AUTOSAVE_MS)) return false;
    saving = true;
    try {
      const s = window.GAME_STATE || {};
      await patchDoc(current.username, Object.assign({
        progress: json,
        progressUpdatedAt: now,
        updatedAt: now,
      }, progressSummary(s)));
      lastCloudSaveAt = now;
      lastSavedJson = json;
      refreshButtons();
      return true;
    } catch (e) {
      if (force) toast("☁️ Cloud save nahi hua (" + e.message + ")", "#ef4444");
      return false;
    } finally {
      saving = false;
    }
  }

  function setSession(username, token) {
    try {
      if (username) localStorage.setItem(SESSION_KEY, JSON.stringify({ username, token }));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (_) { return null; }
  }

  function refreshButtons() {
    const label = current ? "👤 " + current.displayName : "👤 ACCOUNT";
    ["btnAccount", "btnAccountTitle"].forEach((id) => {
      const el = $(id);
      if (el) el.textContent = label;
    });
    if (window.Multiplayer && window.Multiplayer.refreshOwnLabel) {
      try { window.Multiplayer.refreshOwnLabel(); } catch (_) {}
    }
  }

  function localHasProgress() {
    const s = window.GAME_STATE || {};
    return (s.piecesBuilt || 0) > 0 || (s.level || 1) > 1 || (s.totalEarned || 0) > 500;
  }

  // After login/signup: decide cloud vs device progress.
  // Returns "applied" | "saved" | "ask" (caller shows choice UI)
  async function syncAfterLogin(doc) {
    const cloudJson = doc && doc.progress;
    const cloudAt = (doc && doc.progressUpdatedAt) || 0;
    if (!cloudJson) {
      await saveProgress(true);
      return "saved";
    }
    let cloudState = null;
    try { cloudState = JSON.parse(cloudJson); } catch (_) {}
    if (!cloudState) { await saveProgress(true); return "saved"; }
    const localAt = (window.GAME_STATE && window.GAME_STATE.lastSavedAt) || 0;
    if (!localHasProgress() || cloudAt >= localAt) {
      if (applyStateCb) applyStateCb(cloudState);
      lastSavedJson = stateJson();
      lastCloudSaveAt = Date.now();
      return "applied";
    }
    return "ask";
  }

  async function startSession(username, displayName, doc) {
    const token = randomHex(16);
    await patchDoc(username, { sessionHash: await sha256(token), updatedAt: Date.now() });
    current = { username, displayName: displayName || username };
    setSession(username, token);
    try { localStorage.setItem("iron_mp_name", current.displayName); } catch (_) {}
    refreshButtons();
    return syncAfterLogin(doc);
  }

  async function signup(rawName, password) {
    const username = normalizeUsername(rawName);
    if (username.length < 3) throw new Error("Naam kam se kam 3 akshar ka rakho (a-z, 0-9, _)");
    if (!password || password.length < 6) throw new Error("Password kam se kam 6 akshar ka rakho");
    const existing = await fetchDoc(username);
    if (existing) throw new Error("Ye naam pehle se liya hua hai, dusra naam try karo ya LOGIN karo");
    const salt = randomHex(8);
    const now = Date.now();
    const doc = {
      username,
      displayName: String(rawName || username).trim().slice(0, 16) || username,
      salt,
      passHash: await sha256(salt + ":" + password),
      createdAt: now,
      updatedAt: now,
      progress: "",
      progressUpdatedAt: 0,
      level: 1, money: 0, floors: 0, pieces: 0,
      sessionHash: "",
    };
    await patchDoc(username, doc);
    return startSession(username, doc.displayName, doc);
  }

  async function login(rawName, password) {
    const username = normalizeUsername(rawName);
    if (!username || !password) throw new Error("Naam aur password dono likho");
    const doc = await fetchDoc(username);
    if (!doc) throw new Error("Is naam ka account nahi hai. Pehle CREATE ACCOUNT karo");
    const hash = await sha256((doc.salt || "") + ":" + password);
    if (hash !== doc.passHash) throw new Error("Password galat hai");
    return startSession(username, doc.displayName || username, doc);
  }

  async function logout() {
    if (current) {
      await saveProgress(true);
      try { await patchDoc(current.username, { sessionHash: "", updatedAt: Date.now() }); } catch (_) {}
    }
    current = null;
    setSession(null);
    lastSavedJson = "";
    refreshButtons();
    toast("👤 Logout ho gaya. Progress account me safe hai", "#94a3b8");
  }

  async function restoreSession() {
    const sess = getSession();
    if (!sess || !sess.username || !sess.token) return;
    try {
      const doc = await fetchDoc(sess.username);
      if (!doc || doc.sessionHash !== (await sha256(sess.token))) {
        setSession(null);
        return;
      }
      current = { username: sess.username, displayName: doc.displayName || sess.username };
      refreshButtons();
      const result = await syncAfterLogin(doc);
      if (result === "applied") {
        toast("👤 " + current.displayName + " login hai, cloud progress load ho gaya ☁️", "#4ade80");
      } else if (result === "ask") {
        toast("👤 " + current.displayName + " login hai. ACCOUNT button se cloud progress choose karo", "#facc15");
        pendingChoiceDoc = doc;
      } else {
        toast("👤 " + current.displayName + " login hai ☁️", "#4ade80");
      }
    } catch (_) { /* offline: guest/local progress continues */ }
  }

  let pendingChoiceDoc = null;

  function choiceHtml(doc) {
    const when = doc.progressUpdatedAt
      ? new Date(doc.progressUpdatedAt).toLocaleString("en-IN") : "-";
    return "<div style=\"background:rgba(250,204,21,.12);border:1px solid #facc15;border-radius:10px;padding:10px;margin:10px 0\">" +
      "<b>☁️ Cloud progress alag hai</b><br>" +
      "<span style=\"font-size:12px;color:#cbd5e1\">Account me: Lv " + (doc.level || 1) +
      " • $" + (doc.money || 0) + " • Floor " + (doc.floors || 0) + " (" + esc(when) + ")<br>" +
      "Is device par naya progress hai. Kya karna hai?</span>" +
      "<button class=\"btn-primary\" id=\"accLoadCloud\" style=\"width:100%;margin-top:8px\">☁️ Cloud wala progress LOAD karo</button>" +
      "<button class=\"btn-secondary\" id=\"accKeepDevice\" style=\"width:100%;margin-top:6px\">📱 Device wala progress account me SAVE karo</button></div>";
  }
  function wireChoice(el) {
    const load = el.querySelector("#accLoadCloud");
    const keep = el.querySelector("#accKeepDevice");
    if (load) load.onclick = () => {
      try {
        const cloudState = JSON.parse(pendingChoiceDoc.progress || "{}");
        if (applyStateCb) applyStateCb(cloudState);
        lastSavedJson = stateJson();
        toast("☁️ Cloud progress load ho gaya!", "#4ade80");
      } catch (_) { toast("Cloud progress load nahi hua", "#ef4444"); }
      pendingChoiceDoc = null;
      openAccountModal();
    };
    if (keep) keep.onclick = async () => {
      pendingChoiceDoc = null;
      const ok = await saveProgress(true);
      toast(ok ? "☁️ Device progress account me save ho gaya!" : "Save nahi hua, net check karo",
        ok ? "#4ade80" : "#ef4444");
      openAccountModal();
    };
  }

  function openAccountModal() {
    if (!window.UI || !window.UI.openModal) return;
    if (current) {
      const s = window.GAME_STATE || {};
      const savedTxt = lastCloudSaveAt
        ? new Date(lastCloudSaveAt).toLocaleTimeString("en-IN") : "abhi nahi";
      window.UI.openModal("👤 Mera Account",
        "<p style=\"font-size:14px;color:#e2e8f0\">Namaste, <b>" + esc(current.displayName) + "</b> 👋<br>" +
        "<span style=\"font-size:12px;color:#94a3b8\">Username: " + esc(current.username) + "</span></p>" +
        "<div class=\"setting-row\"><span>Progress</span><b>Lv " + (s.level || 1) +
        " • $" + Math.round(s.money || 0) + " • Floor " + (s.floorsDone || 0) + "</b></div>" +
        "<div class=\"setting-row\"><span>☁️ Cloud auto-save</span><b>ON (har 20 sec)</b></div>" +
        "<div class=\"setting-row\"><span>Aakhri cloud save</span><b>" + esc(savedTxt) + "</b></div>" +
        "<p style=\"font-size:12px;color:#94a3b8;line-height:1.5\">Dusre phone/browser par same naam + password se LOGIN karoge to yahi progress wahan load ho jayega.</p>" +
        (pendingChoiceDoc ? choiceHtml(pendingChoiceDoc) : "") +
        "<button class=\"btn-primary\" id=\"accSaveNow\" style=\"width:100%;margin-top:10px\">☁️ Abhi Cloud Save Karo</button>" +
        "<button class=\"btn-secondary\" id=\"accLogout\" style=\"width:100%;margin-top:8px\">Logout</button>",
        (el) => {
          wireChoice(el);
          el.querySelector("#accSaveNow").onclick = async (ev) => {
            ev.target.disabled = true;
            const ok = await saveProgress(true);
            toast(ok ? "☁️ Progress account me save ho gaya!" : "Save nahi hua, net check karo",
              ok ? "#4ade80" : "#ef4444");
            openAccountModal();
          };
          el.querySelector("#accLogout").onclick = async () => {
            await logout();
            openAccountModal();
          };
        });
      return;
    }
    window.UI.openModal("👤 Account",
      "<p style=\"font-size:13px;color:#cbd5e1;line-height:1.55\">Account banao, tumhari <b>details + game progress cloud me safe</b> rahegi. " +
      "Dusre phone par login karte hi wahi progress load ho jayega. Bina account ke guest me bhi khel sakte ho.</p>" +
      "<label style=\"font-size:12px;color:#94a3b8\">Naam (username, a-z 0-9 _)" +
      "<input class=\"form-input\" id=\"accName\" maxlength=\"16\" placeholder=\"Jaise: sanji\" style=\"margin-top:6px;padding:10px\" /></label>" +
      "<label style=\"font-size:12px;color:#94a3b8;display:block;margin-top:8px\">Password (kam se kam 6 akshar)" +
      "<input type=\"password\" class=\"form-input\" id=\"accPass\" placeholder=\"Apna password\" style=\"margin-top:6px;padding:10px\" /></label>" +
      "<div id=\"accErr\" style=\"color:#f87171;font-size:12px;margin-top:8px;min-height:16px\"></div>" +
      "<button class=\"btn-primary\" id=\"accCreate\" style=\"width:100%;margin-top:6px;font-size:15px;padding:11px\">✨ CREATE ACCOUNT</button>" +
      "<button class=\"btn-secondary\" id=\"accLogin\" style=\"width:100%;margin-top:8px;padding:11px\">🔑 LOGIN (pehle se account hai)</button>" +
      "<p style=\"font-size:11px;color:#64748b;margin-top:8px\">Password yaad rakhna, bhool gaye to account wapas nahi milega.</p>",
      (el) => {
        const err = el.querySelector("#accErr");
        const run = async (fn, btn, busyTxt) => {
          err.textContent = "";
          btn.disabled = true;
          const old = btn.textContent;
          btn.textContent = busyTxt;
          try {
            const result = await fn(el.querySelector("#accName").value, el.querySelector("#accPass").value);
            if (result === "ask") {
              const doc = await fetchDoc(current.username);
              pendingChoiceDoc = doc;
              toast("👤 Login ho gaya! Cloud progress choose karo", "#facc15");
            } else if (result === "applied") {
              toast("👤 Welcome " + current.displayName + "! Cloud progress load ho gaya ☁️", "#4ade80");
            } else {
              toast("👤 Welcome " + current.displayName + "! Progress account me save ho raha hai ☁️", "#4ade80");
            }
            openAccountModal();
          } catch (e) {
            err.textContent = e.message || "Kuch galat hua, fir try karo";
            btn.disabled = false;
            btn.textContent = old;
          }
        };
        el.querySelector("#accCreate").onclick = (ev) => run(signup, ev.target, "Account ban raha hai...");
        el.querySelector("#accLogin").onclick = (ev) => run(login, ev.target, "Login ho raha hai...");
      });
  }

  function init(opts) {
    applyStateCb = (opts && opts.applyState) || null;
    refreshButtons();
    restoreSession();
    setInterval(() => { saveProgress(false); }, 5000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") saveProgress(true);
    });
    window.addEventListener("beforeunload", () => { saveProgress(true); });
  }

  return {
    init, openAccountModal, signup, login, logout, saveProgress, refreshButtons,
    isLoggedIn: () => !!current,
    getUsername: () => (current ? current.username : ""),
    getDisplayName: () => (current ? current.displayName : ""),
  };
})();
