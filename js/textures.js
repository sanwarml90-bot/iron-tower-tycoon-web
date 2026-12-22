/* Iron Tower Tycoon - Procedural Canvas PBR-style Textures */
window.Textures = (function () {
  const cache = {};

  function makeCanvas(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  return {
    asphalt: function () {
      if (cache.asphalt) return cache.asphalt;
      const t = makeCanvas(256, 256, (ctx, w, h) => {
        ctx.fillStyle = "#2b303a";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 2200; i++) {
          const v = 32 + Math.floor(Math.random() * 28);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 128);
        ctx.lineTo(256, 128);
        ctx.stroke();
      });
      t.repeat.set(16, 16);
      cache.asphalt = t;
      return t;
    },

    grass: function () {
      if (cache.grass) return cache.grass;
      const t = makeCanvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = "#2d7a46";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 900; i++) {
          const g = 105 + Math.floor(Math.random() * 55);
          ctx.fillStyle = `rgb(${30 + Math.floor(Math.random() * 25)},${g},${50 + Math.floor(Math.random() * 22)})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 3, 5);
        }
      });
      t.repeat.set(8, 8);
      cache.grass = t;
      return t;
    },

    marble: function (accentHex) {
      const k = "marble_" + (accentHex || "def");
      if (cache[k]) return cache[k];
      const t = makeCanvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = "#eef2f6";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, 64, 64);
        ctx.strokeRect(64, 0, 64, 64);
        ctx.strokeRect(0, 64, 64, 64);
        ctx.strokeRect(64, 64, 64, 64);
        ctx.strokeStyle = "rgba(148,163,184,0.35)";
        ctx.beginPath();
        ctx.moveTo(6, 14);
        ctx.bezierCurveTo(38, 28, 42, 60, 122, 114);
        ctx.stroke();
        if (accentHex) {
          ctx.fillStyle = accentHex;
          ctx.globalAlpha = 0.16;
          ctx.fillRect(4, 4, 56, 56);
          ctx.fillRect(68, 68, 56, 56);
          ctx.globalAlpha = 1;
        }
      });
      t.repeat.set(4, 4);
      cache[k] = t;
      return t;
    },

    buildingFacade: function (base, winLit) {
      const k = "fac_" + base + "_" + winLit;
      if (cache[k]) return cache[k];
      const t = makeCanvas(128, 256, (ctx, w, h) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
        for (let y = 12; y < h - 10; y += 22) {
          for (let x = 10; x < w - 10; x += 22) {
            const lit = Math.random() < 0.42;
            ctx.fillStyle = lit ? winLit : "rgba(15,23,42,0.55)";
            ctx.fillRect(x, y, 13, 14);
            if (lit) {
              ctx.fillStyle = "rgba(255,255,255,0.25)";
              ctx.fillRect(x + 2, y + 2, 4, 10);
            }
          }
        }
      });
      cache[k] = t;
      return t;
    },

    solar: function () {
      if (cache.solar) return cache.solar;
      const t = makeCanvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = "#0b2c5f";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth = 2;
        for (let i = 0; i <= w; i += 32) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, h);
          ctx.stroke();
        }
        for (let j = 0; j <= h; j += 21) {
          ctx.beginPath();
          ctx.moveTo(0, j);
          ctx.lineTo(w, j);
          ctx.stroke();
        }
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, "rgba(147,197,253,0.32)");
        grad.addColorStop(0.5, "rgba(255,255,255,0)");
        grad.addColorStop(1, "rgba(56,189,248,0.24)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });
      cache.solar = t;
      return t;
    },

    helipad: function () {
      if (cache.helipad) return cache.helipad;
      const t = makeCanvas(256, 256, (ctx, w, h) => {
        ctx.fillStyle = "#1f2937";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(128, 128, 96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#38f2ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(128, 128, 76, 0, Math.PI * 2);
        ctx.stroke();
        // Stylized A / Tower H
        ctx.fillStyle = "#facc15";
        ctx.font = "bold 96px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("I", 128, 124);
        ctx.strokeStyle = "#38f2ff";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(128, 128, 22, 0, Math.PI * 2);
        ctx.stroke();
      });
      cache.helipad = t;
      return t;
    },

    signTex: function (text, bg, fg) {
      const k = "sign_" + text + bg;
      if (cache[k]) return cache[k];
      const t = makeCanvas(256, 64, (ctx, w, h) => {
        ctx.fillStyle = bg || "#0f172a";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = fg || "#38f2ff";
        ctx.lineWidth = 5;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = fg || "#fff";
        ctx.font = "bold 30px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, w / 2, h / 2 + 2);
      });
      cache[k] = t;
      return t;
    },

    brushedMetal: function () {
      if (cache.brushedMetal) return cache.brushedMetal;
      const t = makeCanvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = "#d4d4d8";
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 2) {
          const a = 0.04 + Math.random() * 0.08;
          ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
          ctx.fillRect(0, y, w, 1);
        }
        ctx.strokeStyle = "rgba(0,0,0,0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 64);
        ctx.lineTo(w, 64);
        ctx.moveTo(64, 0);
        ctx.lineTo(64, h);
        ctx.stroke();
      });
      cache.brushedMetal = t;
      return t;
    },
  };
})();
