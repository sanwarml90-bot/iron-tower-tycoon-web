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
      const t = makeCanvas(256, 256, (ctx, w, h) => {
        // Wall with subtle vertical shading + concrete noise
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, base);
        grad.addColorStop(0.5, base);
        grad.addColorStop(1, "rgba(0,0,0,0.28)");
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 700; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
          ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
        }
        // Windows with frames, sills, glass shine and occasional AC unit
        for (let y = 14; y < h - 44; y += 34) {
          // Floor band line
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(0, y + 24, w, 3);
          for (let x = 14; x < w - 24; x += 42) {
            const lit = Math.random() < 0.42;
            ctx.fillStyle = "rgba(10,14,22,0.85)"; // frame
            ctx.fillRect(x - 2, y - 2, 28, 24);
            ctx.fillStyle = lit ? winLit : "rgba(21,34,52,0.92)"; // glass
            ctx.fillRect(x, y, 24, 20);
            // Glass reflection diagonal
            ctx.fillStyle = "rgba(255,255,255,0.28)";
            ctx.beginPath();
            ctx.moveTo(x + 3, y + 20);
            ctx.lineTo(x + 13, y);
            ctx.lineTo(x + 19, y);
            ctx.lineTo(x + 9, y + 20);
            ctx.closePath();
            ctx.fill();
            // Centre mullion + sill
            ctx.fillStyle = "rgba(10,14,22,0.7)";
            ctx.fillRect(x + 11, y, 2, 20);
            ctx.fillStyle = "rgba(255,255,255,0.18)";
            ctx.fillRect(x - 3, y + 22, 30, 3);
            if (Math.random() < 0.3) {
              ctx.fillStyle = "#cbd5e1"; // AC outdoor unit
              ctx.fillRect(x + 4, y + 25, 16, 8);
              ctx.fillStyle = "rgba(0,0,0,0.35)";
              ctx.fillRect(x + 6, y + 27, 12, 2);
              ctx.fillRect(x + 6, y + 30, 12, 2);
            }
          }
        }
        // Ground floor: darker band, shop shutters / entrance
        ctx.fillStyle = "rgba(8,12,20,0.55)";
        ctx.fillRect(0, h - 38, w, 38);
        for (let x = 12; x < w - 30; x += 58) {
          ctx.fillStyle = "rgba(148,197,255,0.35)";
          ctx.fillRect(x, h - 32, 44, 26);
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.fillRect(x + 4, h - 32, 8, 26);
        }
      });
      cache[k] = t;
      return t;
    },

    // Alloy wheel face: silver 5-spoke design on dark background
    wheelFace: function () {
      if (cache.wheelFace) return cache.wheelFace;
      const t = makeCanvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = "#14171c";
        ctx.fillRect(0, 0, w, h);
        const cx = 64, cy = 64;
        ctx.strokeStyle = "#9aa5b1";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(cx, cy, 58, 0, Math.PI * 2);
        ctx.stroke();
        // Brake disc behind spokes
        ctx.fillStyle = "#6b7280";
        ctx.beginPath();
        ctx.arc(cx, cy, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4b5563";
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        // 5 split spokes
        ctx.fillStyle = "#d4dae2";
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          [-0.16, 0.16].forEach((off) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(a + off);
            ctx.beginPath();
            ctx.moveTo(-5, -8);
            ctx.lineTo(5, -8);
            ctx.lineTo(3.4, -56);
            ctx.lineTo(-3.4, -56);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          });
        }
        // Hub + lug nuts
        ctx.fillStyle = "#e5e9ef";
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#374151";
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      cache.wheelFace = t;
      return t;
    },

    // Indian-style number plate
    plate: function () {
      if (cache.plate) return cache.plate;
      const t = makeCanvas(256, 72, (ctx, w, h) => {
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#1d4ed8";
        ctx.fillRect(0, 0, 34, h);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 20px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("IND", 17, 44);
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 5;
        ctx.strokeRect(3, 3, w - 6, h - 6);
        ctx.fillStyle = "#111827";
        ctx.font = "bold 40px sans-serif";
        ctx.fillText("RJ 14 IT 2026", 148, 50);
      });
      cache.plate = t;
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
