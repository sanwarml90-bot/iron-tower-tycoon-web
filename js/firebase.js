/* Iron Tower Tycoon - Firebase Server Integration (Remote Config, Force Update, Broadcast, Ads Control) */
window.FirebaseServer = (function () {
  const PROJECT_ID = "iron-tower-tycoon";
  const PROJECT_NUMBER = "326387977488";
  const APP_ID = "1:326387977488:android:1a506933567c089e1fe995";
  const API_KEY = "AIzaSyBy6Pb47eVI5A_hcqSWuQ70LoxfbAE5Xt4";
  const VERSION_CODE = 2;
  const VERSION_NAME = "1.1.0";

  const FIRESTORE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/config/remote?key=${API_KEY}`;
  const RTDB_URL = `https://iron-tower-tycoon-default-rtdb.firebaseio.com/remote_config.json`;
  const CACHE_KEY = "iron_tower_remote_config_v2";

  const DEFAULTS = {
    ads_enabled: true,
    ad_network: "admob",
    banner_enabled: true,
    interstitial_enabled: true,
    rewarded_enabled: true,
    app_open_enabled: false,
    native_enabled: false,
    test_mode: true,
    force_update_enabled: false,
    min_version_code: 1,
    update_message: "A new version of Iron Tower Tycoon is available. Please update to continue playing!",
    update_url: "https://play.google.com/store/apps/details?id=com.irontower.tycoon",
    broadcast_enabled: false,
    broadcast_message: "",
  };

  let config = Object.assign({}, DEFAULTS);
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) config = Object.assign({}, DEFAULTS, JSON.parse(cached));
  } catch (_) {}

  function parseFirestoreDoc(doc) {
    const out = {};
    if (!doc || !doc.fields) return out;
    Object.keys(doc.fields).forEach((k) => {
      const f = doc.fields[k];
      if ("booleanValue" in f) out[k] = !!f.booleanValue;
      else if ("integerValue" in f) out[k] = parseInt(f.integerValue, 10);
      else if ("doubleValue" in f) out[k] = Number(f.doubleValue);
      else if ("stringValue" in f) out[k] = String(f.stringValue);
    });
    return out;
  }

  function toFirestoreFields(obj) {
    const fields = {};
    Object.keys(DEFAULTS).forEach((k) => {
      const v = obj[k] !== undefined ? obj[k] : DEFAULTS[k];
      if (typeof v === "boolean") fields[k] = { booleanValue: v };
      else if (typeof v === "number") fields[k] = { integerValue: String(Math.round(v)) };
      else fields[k] = { stringValue: String(v || "") };
    });
    return { fields };
  }

  function cacheLocal(cfg) {
    config = Object.assign({}, DEFAULTS, cfg);
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(config)); } catch (_) {}
  }

  function timeoutFetch(url, opts, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), ms || 4500);
      fetch(url, opts || {}).then((r) => {
        clearTimeout(timer);
        resolve(r);
      }).catch((e) => {
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  async function fetchRemoteConfig() {
    // Try Firestore REST first, then RTDB REST, gracefully fall back to local cache
    try {
      const res = await timeoutFetch(FIRESTORE_URL, { method: "GET" }, 4500);
      if (res.ok) {
        const json = await res.json();
        const parsed = parseFirestoreDoc(json);
        if (Object.keys(parsed).length > 0) {
          cacheLocal(Object.assign({}, config, parsed));
          return { ok: true, source: "firestore", config };
        }
      }
    } catch (_) {}

    try {
      const res = await timeoutFetch(RTDB_URL, { method: "GET" }, 4000);
      if (res.ok) {
        const json = await res.json();
        if (json && typeof json === "object") {
          cacheLocal(Object.assign({}, config, json));
          return { ok: true, source: "rtdb", config };
        }
      }
    } catch (_) {}

    return { ok: false, source: "cache", config };
  }

  async function pushRemoteConfig(nextCfg) {
    const merged = Object.assign({}, DEFAULTS, config, nextCfg);
    cacheLocal(merged);

    // Sync local AdMob Bridge flags immediately
    if (window.Bridge && window.Bridge.getAdsConfig) {
      const cur = window.Bridge.getAdsConfig();
      window.Bridge.saveAdsConfig(Object.assign({}, cur, {
        testMode: !!merged.test_mode,
      }));
    }

    let pushedFirestore = false;
    let pushedRtdb = false;
    let lastErr = "";

    try {
      const res = await timeoutFetch(FIRESTORE_URL, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toFirestoreFields(merged)),
      }, 5000);
      if (res.ok) pushedFirestore = true;
      else lastErr = "Firestore HTTP " + res.status;
    } catch (e) {
      lastErr = e.message || "network";
    }

    if (!pushedFirestore) {
      try {
        const res = await timeoutFetch(RTDB_URL, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(merged),
        }, 5000);
        if (res.ok) pushedRtdb = true;
        else lastErr = "RTDB HTTP " + res.status;
      } catch (e) {
        lastErr = e.message || "network";
      }
    }

    return {
      ok: pushedFirestore || pushedRtdb,
      source: pushedFirestore ? "firestore" : pushedRtdb ? "rtdb" : "local-only",
      error: (pushedFirestore || pushedRtdb) ? "" : lastErr,
      config: merged,
    };
  }

  function needsForceUpdate() {
    return !!config.force_update_enabled && Number(config.min_version_code || 1) > VERSION_CODE;
  }

  function hasBroadcast() {
    return !!config.broadcast_enabled && String(config.broadcast_message || "").trim().length > 0;
  }

  function isAdSlotEnabled(slot) {
    if (!config.ads_enabled) return false;
    if (slot === "banner") return !!config.banner_enabled;
    if (slot === "interstitial") return !!config.interstitial_enabled;
    if (slot === "rewarded") return !!config.rewarded_enabled;
    if (slot === "app_open") return !!config.app_open_enabled;
    if (slot === "native") return !!config.native_enabled;
    return true;
  }

  return {
    PROJECT_ID,
    API_KEY,
    PROJECT_NUMBER,
    APP_ID,
    VERSION_CODE,
    VERSION_NAME,
    DEFAULTS,
    getConfig: () => Object.assign({}, config),
    fetchRemoteConfig,
    pushRemoteConfig,
    needsForceUpdate,
    hasBroadcast,
    isAdSlotEnabled,
  };
})();
