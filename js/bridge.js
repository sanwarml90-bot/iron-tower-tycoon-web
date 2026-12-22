/* Iron Tower Tycoon - Native Android Bridge + Storage + Internet Gate + Ads Manager */
window.Bridge = (function () {
  const SAVE_KEY = "iron_tower_tycoon_save_v1";
  const ADS_KEY = "iron_tower_tycoon_ads_v1";
  const native = window.AndroidBridge || null;

  const defaultAdsConfig = {
    testMode: true,
    ownerLoggedIn: false,
    appId: "ca-app-pub-3940256099942544~3347511713",
    bannerId: "ca-app-pub-3940256099942544/6300978111",
    interstitialId: "ca-app-pub-3940256099942544/1033173712",
    rewardedId: "ca-app-pub-3940256099942544/5224354917",
  };

  let adsConfig = Object.assign({}, defaultAdsConfig);
  let lastInterstitialAt = 0;

  function loadAdsConfig() {
    try {
      const raw = native && native.loadAdsConfig ? native.loadAdsConfig() : localStorage.getItem(ADS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        adsConfig = Object.assign({}, defaultAdsConfig, parsed);
      }
    } catch (_) {}
    return adsConfig;
  }

  function saveAdsConfig(cfg) {
    adsConfig = Object.assign({}, defaultAdsConfig, cfg);
    try {
      const s = JSON.stringify(adsConfig);
      if (native && native.saveAdsConfig) native.saveAdsConfig(s);
      localStorage.setItem(ADS_KEY, s);
    } catch (_) {}
  }

  function isOnline() {
    if (native && native.isOnline) {
      try {
        return !!native.isOnline();
      } catch (_) {}
    }
    return navigator.onLine !== false;
  }

  function saveGame(state) {
    try {
      state.lastSavedAt = Date.now();
      const s = JSON.stringify(state);
      if (native && native.saveGame) native.saveGame(s);
      localStorage.setItem(SAVE_KEY, s);
    } catch (_) {}
  }

  function loadGame() {
    try {
      let raw = "";
      if (native && native.loadGame) raw = native.loadGame() || "";
      if (!raw) raw = localStorage.getItem(SAVE_KEY) || "";
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function clearSave() {
    try {
      if (native && native.saveGame) native.saveGame("");
      localStorage.removeItem(SAVE_KEY);
    } catch (_) {}
  }

  function vibrate(ms) {
    if (native && native.vibrate) {
      try {
        native.vibrate(ms || 30);
        return;
      } catch (_) {}
    }
    if (navigator.vibrate) {
      try {
        navigator.vibrate(ms || 30);
      } catch (_) {}
    }
  }

  function savePhoto(dataUrl) {
    if (native && native.savePhoto) {
      try {
        return !!native.savePhoto(dataUrl);
      } catch (_) {}
    }
    // Browser fallback download
    try {
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = "IronTower_" + Date.now() + ".png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    } catch (_) {
      return false;
    }
  }

  function showRewardedAd(reasonLabel, onReward) {
    const fb = window.FirebaseServer;
    const enabled = fb ? fb.isAdSlotEnabled("rewarded") : true;
    const cfg = fb ? fb.getConfig() : { test_mode: adsConfig.testMode, ad_network: "admob" };
    if (!enabled) {
      if (window.UI && window.UI.toast) window.UI.toast("Ads disabled right now", "#94a3b8");
      if (typeof onReward === "function") onReward();
      return;
    }
    if (window.UI && window.UI.openAdModal) {
      window.UI.openAdModal({
        kind: "rewarded",
        reason: reasonLabel || "Reward",
        duration: cfg.test_mode ? 2 : 5,
        adId: adsConfig.rewardedId,
        network: cfg.ad_network || "admob",
        testMode: !!cfg.test_mode,
        onComplete: function () {
          if (typeof onReward === "function") onReward();
        },
      });
    } else if (typeof onReward === "function") {
      onReward();
    }
  }

  function maybeShowInterstitial(safeContext) {
    if (!safeContext) return;
    if (window.IN_COMBAT || window.IS_BUILDING_ACTIVE || window.GAME_PAUSED) return;
    const fb = window.FirebaseServer;
    if (fb && !fb.isAdSlotEnabled("interstitial")) return;
    const cfg = fb ? fb.getConfig() : { test_mode: adsConfig.testMode, ad_network: "admob" };
    const now = Date.now();
    // Never spam interstitials (minimum 120 seconds cooldown)
    if (now - lastInterstitialAt < 120000) return;
    lastInterstitialAt = now;
    if (window.UI && window.UI.openAdModal) {
      window.UI.openAdModal({
        kind: "interstitial",
        reason: "Iron Tower Break",
        duration: 2,
        adId: adsConfig.interstitialId,
        network: cfg.ad_network || "admob",
        testMode: !!cfg.test_mode,
        onComplete: function () {},
      });
    }
  }

  loadAdsConfig();

  return {
    isNative: !!native,
    isOnline: isOnline,
    checkNetworkNow: function () {
      if (native && native.checkNetworkNow) native.checkNetworkNow();
    },
    saveGame: saveGame,
    loadGame: loadGame,
    clearSave: clearSave,
    vibrate: vibrate,
    savePhoto: savePhoto,
    getAdsConfig: function () {
      return Object.assign({}, adsConfig);
    },
    saveAdsConfig: saveAdsConfig,
    isOwnerLoggedIn: function () {
      return !!adsConfig.ownerLoggedIn;
    },
    setOwnerLoggedIn: function (flag) {
      adsConfig.ownerLoggedIn = !!flag;
      saveAdsConfig(adsConfig);
    },
    showRewardedAd: showRewardedAd,
    maybeShowInterstitial: maybeShowInterstitial,
    exitApp: function () {
      if (native && native.exitApp) native.exitApp();
    },
  };
})();
