/* ============================================================================
 * 粤理通 · 广东初中物理 全 15 模块（M1–M15）交互物理实验室引擎（审校严谨版）
 * 零外部依赖 | 物理方程与图示严格校验 | 统一接口: window.PhysicsLabs.mount / unmount
 * ============================================================================ */
(function () {
  'use strict';

  let activeCleanup = null;

  function unmount() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (e) { /* ignore */ }
    }
    activeCleanup = null;
  }

  // -------------------- 公共绘图工具 --------------------
  function clearLabBg(ctx, W, H, grid) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, W, H);
    if (grid) {
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 30) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy < H; gy += 30) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    }
  }

  function drawArrowMid(ctx, x1, y1, x2, y2, color, dashed, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width || 2;
    if (dashed) ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (!dashed && dist > 32) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(ang) * 6, my + Math.sin(ang) * 6);
      ctx.lineTo(mx - Math.cos(ang - 0.5) * 8, my - Math.sin(ang - 0.5) * 8);
      ctx.lineTo(mx - Math.cos(ang + 0.5) * 8, my - Math.sin(ang + 0.5) * 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawVectorArrow(ctx, x1, y1, x2, y2, color, label, width, labelOffsetX) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width || 3;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const hl = 10;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.42) * hl, y2 - Math.sin(ang - 0.42) * hl);
    ctx.lineTo(x2 - Math.cos(ang + 0.42) * hl, y2 - Math.sin(ang + 0.42) * hl);
    ctx.closePath();
    ctx.fill();
    if (label) {
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x2 + Math.cos(ang) * 18 + (labelOffsetX || 0), y2 + Math.sin(ang) * 14 + 4);
    }
    ctx.restore();
  }

  function drawAnalogMeter(ctx, x, y, r, label, value, maxVal, unit, color, decimals) {
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(226,232,240,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y + 6, r - 9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    const ratio = Math.max(0, Math.min(1, value / maxVal));
    const ang = Math.PI * 1.15 + ratio * (Math.PI * 0.70);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x + Math.cos(ang) * (r - 10), y + 8 + Math.sin(ang) * (r - 10));
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px sans-serif';
    const dec = typeof decimals === 'number' ? decimals : (unit === 'A' ? 2 : 1);
    ctx.fillText(value.toFixed(dec) + unit, x, y + 21);
    ctx.restore();
  }

  // -------------------- 物理公式纯函数（供外部/测试调用） --------------------
  function computeLensPhysics(u, f) {
    const diff = u - f;
    if (Math.abs(diff) < 0.05) {
      return {
        isFocus: true, isReal: false, v: null, vAbs: null, mag: null,
        typeLabel: '平行光不成像', app: '手电筒 / 探照灯',
        rule: 'u = f（焦点处）：折射光线平行射出，光屏无法承接，也不成虚像。',
        tip: '一倍焦距分虚实：u = f 为实像与虚像的分界点。',
        tone: 'warn'
      };
    }
    const v = (u * f) / diff;
    const isReal = v > 0;
    const vAbs = Math.abs(v);
    const mag = vAbs / u;
    let typeLabel = '', app = '', rule = '', tip = '', tone = '';
    if (isReal) {
      if (Math.abs(u - 2 * f) < 0.05) {
        typeLabel = '倒立等大实像'; app = '测焦距 (u=v=2f)';
        rule = 'u = 2f：像距 v = 2f，成倒立、等大的实像（可由光屏承接）。';
        tip: '实验常用方法：成等大实像时，焦距 f = u / 2。';
        tone = 'success';
      } else if (u > 2 * f) {
        typeLabel = '倒立缩小实像'; app = '照相机 / 摄像头';
        rule = 'u > 2f：像距 f < v < 2f，成倒立、缩小的实像（可由光屏承接）。';
        tip: '成实像动态规律：物近像远像变大；实像由实际光线会聚，可用光屏承接。';
      } else {
        typeLabel = '倒立放大实像'; app = '投影仪 / 幻灯机';
        rule = 'f < u < 2f：像距 v > 2f，成倒立、放大的实像（可由光屏承接）。';
        tip: '越靠近焦点 f，实像越远且越大；实像由实际光线会聚，可用光屏承接。';
      }
    } else {
      typeLabel = '正立放大虚像'; app = '放大镜';
      rule = 'u < f：成正立、放大的虚像（与蜡烛同侧），由折射光线反向延长线相交形成。';
      tip: '观测方式差异：虚像不能用光屏承接，须撤去光屏、从凸透镜右侧透过透镜向左观察。';
      tone = 'warn';
    }
    return { isFocus: false, isReal, v, vAbs, mag, typeLabel, app, rule, tip, tone };
  }

  const CIRCUIT_STATES = {
    normal: {
      name: '正常通路', amp: 0.30, volt: 3.0, l1: '正常发光', l2: '正常发光',
      l1Glow: 1, l2Glow: 1, flowSpeed: 1.4, tone: 'success',
      rule: '两灯串联分压：R₁ = R₂ = 10Ω，总电阻 20Ω，电路电流 I = 6V / 20Ω = 0.30A，电压表测 L₁ 示数 U₁ = 3.0V。',
      tip: '正常通路基准：两灯各分 3.0V 电压，A = 0.30A，V = 3.0V，两灯亮度一致。'
    },
    l1_open: {
      name: 'L₁ 断路', amp: 0.00, volt: 6.0, l1: '熄灭 (灯丝断)', l2: '熄灭',
      l1Glow: 0, l2Glow: 0, flowSpeed: 0, tone: 'danger',
      rule: '口诀「无流有压，内断」：L₁ 断路后，高内阻电压表 V 相当于串联接入回路，电流近似为 0（A=0A），电压表示数接近电源电压（V=6.0V）。',
      tip: '严谨前提：两灯串联、仅被测灯 L₁ 断路且另一灯 L₂ 完好时，理想电压表示数接近电源电压（正常通路两灯各分 3.0 V）。'
    },
    l1_short: {
      name: 'L₁ 短路', amp: 0.60, volt: 0.0, l1: '熄灭 (被短接)', l2: '变得更亮！',
      l1Glow: 0, l2Glow: 2, flowSpeed: 2.8, tone: 'warn',
      rule: '口诀「有流无压，内短」：电流经旁路导线绕过 L₁，总电阻减半为 10Ω，电流升至 0.60A，L₂ 更亮，电压表被短接示数 0.0V。',
      tip: '在仅有一盏灯发生故障的串联模型中，一灯灭、另一灯更亮、A 变大且 V=0，说明被测灯 L₁ 短路。'
    },
    l2_open: {
      name: 'L₂ 断路', amp: 0.00, volt: 0.0, l1: '熄灭', l2: '熄灭 (灯丝断)',
      l1Glow: 0, l2Glow: 0, flowSpeed: 0, tone: 'danger',
      rule: '口诀「无流无压，外断」：L₂ 断路切断主回路，电压表无法与电源负极构成通路，两表均无示数（A=0A、V=0V），两灯全灭。',
      tip: '对比 L₁ 断路与 L₂ 断路：同样两灯全灭、A=0，关键区别在于电压表 V 是否接近电源电压。'
    },
    l2_short: {
      name: 'L₂ 短路', amp: 0.60, volt: 6.0, l1: '变得更亮！', l2: '熄灭 (被短接)',
      l1Glow: 2, l2Glow: 0, flowSpeed: 2.8, tone: 'warn',
      rule: '口诀「有流大压，外短」：L₂ 短路后仅剩 L₁ 接入 6V 电源，电流升至 0.60A，L₁ 两端电压升至 6.0V 且更亮，A、V 示数同步变大。',
      tip: '局部短路导致总电阻减小、电流表变大、未短路的灯泡更亮。'
    }
  };

  // ==================== M1: 运动小车 s-t / v-t 实时图像（动态满量程 + 零时刻严谨） ====================
  function mountM1(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🚗 M1 机械运动小车 · s-t / v-t 实时图像实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">纵轴动态自适应不截顶 · 调节初速度 v₀ 与加速度 a，观察轨迹、斜率与 v-t 位移面积</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn" id="m1PlayBtn">▶ 播放</button>
          <button class="mode-btn" id="m1ResetBtn">↺ 重置</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m1Canvas" class="lab-canvas" width="760" height="390"></canvas></div>
      <div class="lab-controls">
        <div class="slider-row"><label>初速度 v₀</label><input id="m1V0" type="range" min="0" max="10" step="0.5" value="4" /><div class="slider-val" id="m1V0Val">4.0 m/s</div></div>
        <div class="slider-row"><label>加速度 a</label><input id="m1A" type="range" min="-2" max="3" step="0.5" value="0" /><div class="slider-val" id="m1AVal">0.0 m/s²</div></div>
        <div class="slider-row"><label>时间 t</label><input id="m1T" type="range" min="0" max="6" step="0.1" value="3.0" /><div class="slider-val" id="m1TVal">3.0 s</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">快捷场景：</span>
          <button class="preset-btn" data-p="rest">全程静止 (v₀=0, a=0)</button>
          <button class="preset-btn" data-p="uniform">匀速直线 (v₀=4, a=0)</button>
          <button class="preset-btn" data-p="accel">加速起步 (v₀=10, a=3)</button>
          <button class="preset-btn" data-p="brake">刹车减速 (v₀=8, a=-2)</button>
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">当前时刻 t</div><div class="readout-val" id="m1RoT">3.0 s</div></div>
        <div class="readout-box"><div class="readout-lbl">瞬时速度 v</div><div class="readout-val" id="m1RoV" style="color:var(--primary);">4.0 m/s</div></div>
        <div class="readout-box"><div class="readout-lbl">累计路程 s</div><div class="readout-val" id="m1RoS" style="color:var(--success);">12.0 m</div></div>
        <div class="readout-box"><div class="readout-lbl">平均速度 v̄=s/t</div><div class="readout-val" id="m1RoAvg">4.0 m/s</div></div>
      </div>
      <div class="insight-banner" id="m1Insight"></div>
    `;

    let v0 = 4, a = 0, t = 3.0, playing = false, raf = null, lastTs = 0;
    const canvas = el.querySelector('#m1Canvas'), ctx = canvas.getContext('2d');

    function calcKinematics(tt) {
      if (v0 === 0 && a <= 0) {
        return { v: 0, s: 0, avg: tt > 0.01 ? 0 : null, stationary: true };
      }
      let effT = tt;
      if (a < 0 && v0 > 0) {
        const tStop = -v0 / a;
        if (tt > tStop) effT = tStop;
      }
      const v = Math.max(0, v0 + a * effT);
      const s = Math.max(0, v0 * effT + 0.5 * a * effT * effT);
      const avg = tt > 0.01 ? s / tt : null;
      return { v, s, avg, stationary: false };
    }

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      const cur = calcKinematics(t);
      const end6 = calcKinematics(6);
      const maxS = Math.max(20, Math.ceil(end6.s / 10) * 10);
      const peakV = Math.max(v0, end6.v);
      const maxV = Math.max(10, Math.ceil(peakV / 5) * 5);

      // Top track
      const trackY = 78, tx1 = 54, tx2 = W - 46;
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tx1, trackY); ctx.lineTo(tx2, trackY); ctx.stroke();
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
      for (let i = 0; i <= 5; i++) {
        const mx = tx1 + (tx2 - tx1) * (i / 5);
        ctx.beginPath(); ctx.moveTo(mx, trackY - 5); ctx.lineTo(mx, trackY + 6); ctx.stroke();
        ctx.fillText(Math.round(maxS * i / 5) + 'm', mx, trackY + 20);
      }
      const carX = tx1 + (tx2 - tx1) * Math.min(1, cur.s / maxS);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(carX - 24, trackY - 26, 48, 18);
      ctx.fillStyle = '#0ea5e9'; ctx.fillRect(carX - 14, trackY - 36, 26, 12);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(carX - 13, trackY - 6, 6, 0, Math.PI * 2); ctx.arc(carX + 13, trackY - 6, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText('s = ' + cur.s.toFixed(1) + ' m', carX, trackY - 44);

      function drawGraph(ox, oy, gw, gh, title, yLabel, yMax, fn, fillArea, color) {
        const usableH = gh - 22;
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(ox, oy - gh); ctx.lineTo(ox, oy); ctx.lineTo(ox + gw, oy); ctx.stroke();
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(title, ox + 8, oy - gh + 12);
        // Dynamic Y ticks
        ctx.fillStyle = '#94a3b8'; ctx.font = '10px sans-serif'; ctx.textAlign = 'right';
        [0, yMax / 2, yMax].forEach(yv => {
          const py = oy - (yv / yMax) * usableH;
          ctx.fillText(Math.round(yv), ox - 6, py + 3);
        });
        ctx.fillText(yLabel, ox - 6, oy - gh + 8);
        ctx.textAlign = 'left';
        ctx.fillText('t/s', ox + gw - 16, oy + 16);
        for (let k = 0; k <= 6; k += 2) {
          ctx.fillText(k + 's', ox + (k / 6) * gw - 6, oy + 16);
        }
        // Full dashed preview
        ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k <= 60; k++) {
          const tt = k * 0.1, val = fn(tt);
          const px = ox + (tt / 6) * gw, py = oy - (val / yMax) * usableH;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke(); ctx.setLineDash([]);

        if (fillArea && t > 0) {
          ctx.fillStyle = 'rgba(56,189,248,0.22)';
          ctx.beginPath(); ctx.moveTo(ox, oy);
          const steps = Math.max(1, Math.round(t * 10));
          for (let k = 0; k <= steps; k++) {
            const tt = (k / steps) * t;
            ctx.lineTo(ox + (tt / 6) * gw, oy - (fn(tt) / yMax) * usableH);
          }
          ctx.lineTo(ox + (t / 6) * gw, oy); ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = color; ctx.lineWidth = 2.8;
        ctx.beginPath();
        const steps = Math.max(1, Math.round(t * 10));
        for (let k = 0; k <= steps; k++) {
          const tt = (k / steps) * t;
          const px = ox + (tt / 6) * gw, py = oy - (fn(tt) / yMax) * usableH;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        const cx = ox + (t / 6) * gw, cy = oy - (fn(t) / yMax) * usableH;
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
      }

      drawGraph(66, 345, 286, 200, `s-t 图像（纵轴 0–${maxS}m，斜率=速度）`, 's/m', maxS, tt => calcKinematics(tt).s, false, '#34d399');
      drawGraph(436, 345, 286, 200, `v-t 图像（纵轴 0–${maxV}m/s，面积=路程）`, 'v', maxV, tt => calcKinematics(tt).v, true, '#38bdf8');

      el.querySelector('#m1V0Val').textContent = v0.toFixed(1) + ' m/s';
      el.querySelector('#m1AVal').textContent = a.toFixed(1) + ' m/s²';
      el.querySelector('#m1TVal').textContent = t.toFixed(1) + ' s';
      el.querySelector('#m1RoT').textContent = t.toFixed(1) + ' s';
      el.querySelector('#m1RoV').textContent = cur.v.toFixed(1) + ' m/s';
      el.querySelector('#m1RoS').textContent = cur.s.toFixed(1) + ' m';
      el.querySelector('#m1RoAvg').textContent = cur.avg === null ? '尚无时间间隔' : cur.avg.toFixed(1) + ' m/s';

      let motionType = '';
      if (cur.stationary) {
        motionType = '全程静止（v₀ = 0 且无正向加速度，s-t 与 v-t 均为重合于 0 的水平线）';
      } else if (Math.abs(a) < 0.01) {
        motionType = '匀速直线运动（s-t 为过原点的倾斜直线，v-t 为高于 0 的水平直线）';
      } else if (a > 0) {
        motionType = `匀加速直线运动（v-t 完整斜向上升至 ${end6.v.toFixed(1)} m/s，s-t 曲线越来越陡）`;
      } else {
        motionType = '减速直线运动（速度减为 0 后保持静止，此后 s-t 变水平、路程不再增加）';
      }
      el.querySelector('#m1Insight').innerHTML = `<strong>📐 当前状态：</strong>${motionType}。<br/>⚠️ <b>平均速度提醒：</b>平均速度按 <b>总路程 ÷ 总时间（含停顿时间）</b>计算，t = 0 时尚无时间间隔。`;
    }

    function loop(ts) {
      if (!playing) return;
      if (lastTs) {
        t += (ts - lastTs) / 1000;
        if (t >= 6) { t = 6; playing = false; el.querySelector('#m1PlayBtn').textContent = '▶ 播放'; }
        el.querySelector('#m1T').value = t.toFixed(1);
      }
      lastTs = ts;
      draw();
      if (playing) raf = requestAnimationFrame(loop);
    }

    el.querySelector('#m1V0').oninput = e => { v0 = parseFloat(e.target.value); draw(); };
    el.querySelector('#m1A').oninput = e => { a = parseFloat(e.target.value); draw(); };
    el.querySelector('#m1T').oninput = e => { t = parseFloat(e.target.value); draw(); };
    el.querySelector('#m1PlayBtn').onclick = () => {
      playing = !playing; lastTs = 0;
      if (playing && t >= 5.95) t = 0;
      el.querySelector('#m1PlayBtn').textContent = playing ? '⏸ 暂停' : '▶ 播放';
      if (playing) raf = requestAnimationFrame(loop);
    };
    el.querySelector('#m1ResetBtn').onclick = () => { playing = false; t = 0; el.querySelector('#m1T').value = 0; el.querySelector('#m1PlayBtn').textContent = '▶ 播放'; draw(); };
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      const p = b.dataset.p;
      if (p === 'rest') { v0 = 0; a = 0; t = 3; }
      else if (p === 'uniform') { v0 = 4; a = 0; t = 4; }
      else if (p === 'accel') { v0 = 10; a = 3; t = 6; }
      else { v0 = 8; a = -2; t = 5; }
      el.querySelector('#m1V0').value = v0; el.querySelector('#m1A').value = a; el.querySelector('#m1T').value = t;
      draw();
    });
    draw();
    return () => { playing = false; if (raf) cancelAnimationFrame(raf); };
  }

  // ==================== M2: 声波示波器（按完整周期 T 标示 + 同步谐波 Web Audio） ====================
  function mountM2(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🎵 M2 声波示波器 · 音调 / 响度 / 音色三特性实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">同一时间标度下比较完整周期 T（音调）、振幅高度（响度）与周期内波形形状（音色）</div>
        </div>
        <button class="btn btn-primary btn-sm" id="m2AudioBtn">🔊 试听 0.8s 同步谐波声</button>
      </div>
      <div class="canvas-box"><canvas id="m2Canvas" class="lab-canvas" width="760" height="340"></canvas></div>
      <div class="lab-controls">
        <div class="slider-row"><label>频率 f (音调)</label><input id="m2Freq" type="range" min="150" max="880" step="10" value="440" /><div class="slider-val" id="m2FreqVal">440 Hz</div></div>
        <div class="slider-row"><label>振幅 A (响度)</label><input id="m2Amp" type="range" min="15" max="100" step="5" value="65" /><div class="slider-val" id="m2AmpVal">65%</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">乐器波形（音色）：</span>
          <button class="preset-btn active" data-inst="fork">🔔 音叉（纯基频正弦波）</button>
          <button class="preset-btn" data-inst="piano">🎹 钢琴（3次谐波叠加）</button>
          <button class="preset-btn" data-inst="violin">🎻 小提琴（4次复合谐波）</button>
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">频率 f（音调）</div><div class="readout-val" id="m2RoF" style="color:var(--primary);">440 Hz</div></div>
        <div class="readout-box"><div class="readout-lbl">单周期时长 T=1/f</div><div class="readout-val" id="m2RoT" style="color:var(--success);">2.27 ms</div></div>
        <div class="readout-box"><div class="readout-lbl">振幅 A（响度）</div><div class="readout-val" id="m2RoA" style="color:var(--warn);">65%</div></div>
        <div class="readout-box"><div class="readout-lbl">波形特征（音色）</div><div class="readout-val" id="m2RoI" style="color:var(--purple);">音叉</div></div>
      </div>
      <div class="insight-banner" id="m2Insight"></div>
    `;
    let freq = 440, amp = 65, inst = 'fork', phase = 0, raf = null, audioCtx = null;
    const canvas = el.querySelector('#m2Canvas'), ctx = canvas.getContext('2d');
    const instNames = { fork: '音叉', piano: '钢琴', violin: '小提琴' };
    // 绘图与 Web Audio 严格共享同一套傅里叶正弦谐波系数
    const HARMONICS = {
      fork:   [0, 1.0],
      piano:  [0, 0.72, 0.25, 0.12],
      violin: [0, 0.58, -0.28, 0.18, -0.12]
    };

    function sampleWave(rad) {
      const h = HARMONICS[inst];
      let y = 0;
      for (let n = 1; n < h.length; n++) y += h[n] * Math.sin(n * rad);
      return y;
    }

    function draw() {
      const W = canvas.width, H = canvas.height, cy = H * 0.54;
      clearLabBg(ctx, W, H, true);
      ctx.strokeStyle = 'rgba(226,232,240,0.3)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(24, cy); ctx.lineTo(W - 24, cy); ctx.stroke();

      // 固定横轴时间窗为 10 ms，便于直接比较完整周期数！
      const winSec = 0.010;
      const totalCycles = freq * winSec;
      const plotW = W - 48;
      const maxH = (amp / 100) * 105;

      // 标示相邻两个同相位完整周期起点（1 个完整周期 T）
      const periodPx = plotW / totalCycles;
      const startCycleOffset = ((2 * Math.PI - (phase % (2 * Math.PI))) / (2 * Math.PI)) * periodPx;
      const p1x = 24 + startCycleOffset;
      const p2x = p1x + periodPx;
      if (p2x <= W - 24) {
        ctx.fillStyle = 'rgba(52,211,153,0.12)';
        ctx.fillRect(p1x, 42, periodPx, H - 72);
        ctx.strokeStyle = '#34d399'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p1x, 42); ctx.lineTo(p1x, H - 30); ctx.moveTo(p2x, 42); ctx.lineTo(p2x, H - 30); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#34d399'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`1个完整周期 T = ${(1000 / freq).toFixed(2)} ms`, (p1x + p2x) / 2, H - 12);
      }

      ctx.strokeStyle = inst === 'fork' ? '#38bdf8' : (inst === 'piano' ? '#34d399' : '#f472b6');
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 24; x <= W - 24; x += 2) {
        const ratio = (x - 24) / plotW;
        const y = cy - sampleWave(ratio * Math.PI * 2 * totalCycles + phase) * maxH;
        if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(24, cy - maxH); ctx.lineTo(W - 24, cy - maxH); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('振幅高度（响度 ' + amp + '%）', 32, Math.max(24, cy - maxH - 8));
      ctx.fillStyle = '#bae6fd'; ctx.textAlign = 'right';
      ctx.fillText(`10ms 时间窗含 ${totalCycles.toFixed(2)} 个完整周期（${freq} Hz）`, W - 32, 26);

      el.querySelector('#m2FreqVal').textContent = freq + ' Hz';
      el.querySelector('#m2AmpVal').textContent = amp + '%';
      el.querySelector('#m2RoF').textContent = freq + ' Hz';
      el.querySelector('#m2RoT').textContent = (1000 / freq).toFixed(2) + ' ms';
      el.querySelector('#m2RoA').textContent = amp + '%';
      el.querySelector('#m2RoI').textContent = instNames[inst];
      el.querySelector('#m2Insight').innerHTML = `<strong>🎵 示波器严谨读图：</strong>同一时间标度下比较<b>完整周期数</b>定频率（小提琴等复合波形单周期内可有多个小波峰，不能只数局部峰！），看振幅高度定响度（人耳感受还受距离影响），看波形形状定音色。`;
    }

    function playTone() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const h = HARMONICS[inst];
        const real = new Float32Array(h.length);
        const imag = new Float32Array(h);
        if (typeof audioCtx.createPeriodicWave === 'function') {
          osc.setPeriodicWave(audioCtx.createPeriodicWave(real, imag));
        } else {
          osc.type = 'sine';
        }
        osc.frequency.value = freq;
        const now = audioCtx.currentTime;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime((amp / 100) * 0.25, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.82);
      } catch (e) { /* audio blocked */ }
    }

    function tick() { phase += 0.05; draw(); raf = requestAnimationFrame(tick); }
    el.querySelector('#m2Freq').oninput = e => { freq = parseInt(e.target.value, 10); };
    el.querySelector('#m2Amp').oninput = e => { amp = parseInt(e.target.value, 10); };
    el.querySelector('#m2AudioBtn').onclick = playTone;
    el.querySelectorAll('[data-inst]').forEach(b => b.onclick = () => {
      inst = b.dataset.inst;
      el.querySelectorAll('[data-inst]').forEach(x => x.classList.toggle('active', x.dataset.inst === inst));
    });
    raf = requestAnimationFrame(tick);
    return () => { if (raf) cancelAnimationFrame(raf); if (audioCtx) { try { audioCtx.close(); } catch (e) {} } };
  }

  // ==================== M3: 晶体熔化/沸腾曲线 + 广东回南天结露（严谨物理措辞） ====================
  function mountM3(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🌡️ M3 晶体熔化沸腾曲线 &amp; 广东回南天结露实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">拖动加热时间看恒温吸热平台，切换模式理解暖湿水蒸气遇冷表面液化条件</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-m3="curve">熔化/沸腾曲线</button>
          <button class="mode-btn" data-m3="dew">广东回南天结露</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m3Canvas" class="lab-canvas" width="760" height="360"></canvas></div>
      <div id="m3CurveCtrl" class="lab-controls">
        <div class="slider-row"><label>加热时间 t</label><input id="m3Time" type="range" min="0" max="12" step="0.2" value="5.0" /><div class="slider-val" id="m3TimeVal">5.0 min</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">实验对象：</span>
          <button class="preset-btn active" data-sub="ice">🧊 冰（晶体 0℃熔化）</button>
          <button class="preset-btn" data-sub="wax">🕯️ 蜂蜡（非晶体无熔点）</button>
          <button class="preset-btn" data-sub="boil100">♨️ 水沸腾（标准大气压100℃）</button>
          <button class="preset-btn" data-sub="boil92">⛰️ 水沸腾（低气压高原92℃）</button>
        </div>
      </div>
      <div id="m3DewCtrl" class="lab-controls" style="display:none;">
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">切换生活情景：</span>
          <button class="preset-btn active" data-dew="huinan">🌧️ 广东回南天（室外暖湿25℃ / 室内冷14℃）</button>
          <button class="preset-btn" data-dew="ac">❄️ 广州夏天开空调（室外炎热潮湿35℃ / 室内冷22℃）</button>
          <button class="preset-btn" data-dew="winter">🔥 冬天室内开暖气（室外冷4℃ / 室内温暖湿润24℃）</button>
        </div>
      </div>
      <div class="insight-banner" id="m3Insight"></div>
    `;
    let mode = 'curve', sub = 'ice', t = 5.0, dewScene = 'huinan';
    const canvas = el.querySelector('#m3Canvas'), ctx = canvas.getContext('2d');

    function tempAt(tt) {
      if (sub === 'ice') {
        if (tt <= 3) return -12 + tt * 4;
        if (tt <= 8) return 0;
        return (tt - 8) * 5;
      }
      if (sub === 'wax') return 20 + tt * 5.2;
      const bp = sub === 'boil100' ? 100 : 92;
      if (tt <= 5) return 75 + ((bp - 75) / 5) * tt;
      return bp;
    }

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      if (mode === 'curve') {
        const ox = 85, oy = 300, gw = 430, gh = 235;
        const minT = sub === 'ice' ? -15 : (sub === 'wax' ? 15 : 70);
        const maxT = sub === 'ice' ? 25 : (sub === 'wax' ? 90 : 108);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ox, oy - gh); ctx.lineTo(ox, oy); ctx.lineTo(ox + gw, oy); ctx.stroke();
        ctx.fillStyle = '#cbd5e1'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('温度 T / ℃', ox - 55, oy - gh - 10);
        ctx.fillText('加热时间 t / min', ox + gw - 70, oy + 26);

        const toX = tt => ox + (tt / 12) * gw;
        const toY = tp => oy - ((tp - minT) / (maxT - minT)) * gh;
        ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k <= 60; k++) { const tt = k * 0.2; if (k === 0) ctx.moveTo(toX(tt), toY(tempAt(tt))); else ctx.lineTo(toX(tt), toY(tempAt(tt))); }
        ctx.stroke(); ctx.setLineDash([]);

        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
        ctx.beginPath();
        const steps = Math.max(1, Math.round(t * 5));
        for (let k = 0; k <= steps; k++) { const tt = (k / steps) * t; if (k === 0) ctx.moveTo(toX(tt), toY(tempAt(tt))); else ctx.lineTo(toX(tt), toY(tempAt(tt))); }
        ctx.stroke();

        const curTemp = tempAt(t);
        const cx = toX(t), cy = toY(curTemp);
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde68a'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(curTemp.toFixed(1) + '℃', cx + 10, cy - 8);

        if (sub === 'ice') {
          ctx.fillStyle = 'rgba(52,211,153,0.16)';
          ctx.fillRect(toX(3), toY(0) - 18, toX(8) - toX(3), 36);
          ctx.fillStyle = '#34d399'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('固液共存态：样品持续吸热，温度不变（0℃）', (toX(3) + toX(8)) / 2, toY(0) - 24);
        } else if (sub !== 'wax') {
          const bp = sub === 'boil100' ? 100 : 92;
          ctx.fillStyle = 'rgba(249,115,22,0.16)';
          ctx.fillRect(toX(5), toY(bp) - 16, toX(12) - toX(5), 32);
          ctx.fillStyle = '#fdba74'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('沸腾阶段：水持续吸热，温度恒定在 ' + bp + '℃', (toX(5) + toX(12)) / 2, toY(bp) - 22);
        }

        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5;
        ctx.fillRect(542, 60, 192, 240); ctx.strokeRect(542, 60, 192, 240);
        let phaseStr = '';
        if (sub === 'ice') phaseStr = t < 3 ? '固态（升温）' : (t <= 8 ? '固液共存（熔化中）' : '液态（升温）');
        else if (sub === 'wax') phaseStr = '逐渐变软熔化（无固定熔点）';
        else phaseStr = t < 5 ? '沸腾前（气泡上升变小）' : '沸腾中（气泡上升变大）';

        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('当前实时状态', 638, 92);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 28px sans-serif';
        ctx.fillText(curTemp.toFixed(1) + '℃', 638, 145);
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(phaseStr, 638, 190);
        ctx.fillStyle = '#fb923c'; ctx.font = '12px sans-serif';
        ctx.fillText('🔥 酒精灯供热，样品持续吸热中', 638, 265);

        el.querySelector('#m3TimeVal').textContent = t.toFixed(1) + ' min';
        el.querySelector('#m3Insight').innerHTML = sub === 'wax'
          ? '<strong>🕯️ 非晶体特征：</strong>蜂蜡、玻璃、松香没有固定熔点，供热全程温度持续上升，曲线无水平段。'
          : (sub === 'ice'
            ? '<strong>🧊 晶体熔化双条件：</strong>一定压强下①达到熔点（纯冰 0℃）；②<b>继续吸热</b>！熔化中处于固液共存态，温度不变但内能增加。'
            : '<strong>♨️ 沸腾核心规律：</strong>液面气压越低沸点越低；沸腾需要持续吸热，移走酒精灯后石棉网余热仍可能短时传热。');
      } else {
        const cfg = {
          huinan: { leftName: '室内（冷空气与低温玻璃 14℃）', rightName: '室外（暖湿南风 25℃，含大量水蒸气）', humidSide: 'right', msg: '回南天时，室外暖湿空气中的水蒸气接触到足够冷的玻璃/瓷砖表面，放热液化成小水滴。' },
          ac:     { leftName: '室内（空调低温 22℃，玻璃被降温）', rightName: '室外（炎热潮湿 35℃，含大量水蒸气）', humidSide: 'right', msg: '夏季开空调时，室外炎热潮湿空气中的水蒸气遇到足够冷的玻璃外表面，放热液化成水雾结在玻璃外侧。' },
          winter: { leftName: '室内（温暖湿润 24℃，含较多水蒸气）', rightName: '室外（寒冷 4℃，玻璃被降温）', humidSide: 'left', msg: '冬季室内温暖湿润、玻璃温度较低，室内水蒸气接触冷玻璃内表面放热液化，水滴结在玻璃内侧。' }
        }[dewScene];
        const gx = W * 0.5;
        ctx.fillStyle = cfg.humidSide === 'left' ? 'rgba(249,115,22,0.12)' : 'rgba(56,189,248,0.12)';
        ctx.fillRect(20, 30, gx - 30, H - 60);
        ctx.fillStyle = cfg.humidSide === 'right' ? 'rgba(249,115,22,0.12)' : 'rgba(56,189,248,0.12)';
        ctx.fillRect(gx + 10, 30, gx - 30, H - 60);

        ctx.fillStyle = 'rgba(186,230,253,0.45)'; ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2;
        ctx.fillRect(gx - 10, 36, 20, H - 72); ctx.strokeRect(gx - 10, 36, 20, H - 72);

        const dropX = cfg.humidSide === 'left' ? gx - 16 : gx + 16;
        ctx.fillStyle = '#38bdf8';
        for (let dy = 68; dy <= H - 68; dy += 28) {
          ctx.beginPath(); ctx.arc(dropX, dy, 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(cfg.leftName, gx * 0.5, 65);
        ctx.fillText(cfg.rightName, gx * 1.5, 65);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText('💧 暖湿水蒸气遇冷玻璃表面液化成小水滴', cfg.humidSide === 'left' ? gx * 0.5 : gx * 1.5, H * 0.52);
        ctx.fillStyle = '#bae6fd'; ctx.font = '12px sans-serif';
        ctx.fillText('低温玻璃', gx, 26);

        el.querySelector('#m3Insight').innerHTML = `<strong>💧 结露液化条件：</strong>${cfg.msg} 关键条件是<b>暖湿空气接触足够冷的玻璃表面（低于露点温度）</b>，水蒸气放热液化成小水滴。`;
      }
    }

    el.querySelectorAll('[data-m3]').forEach(b => b.onclick = () => {
      mode = b.dataset.m3;
      el.querySelectorAll('[data-m3]').forEach(x => x.classList.toggle('active', x.dataset.m3 === mode));
      el.querySelector('#m3CurveCtrl').style.display = mode === 'curve' ? 'flex' : 'none';
      el.querySelector('#m3DewCtrl').style.display = mode === 'dew' ? 'flex' : 'none';
      draw();
    });
    el.querySelector('#m3Time').oninput = e => { t = parseFloat(e.target.value); draw(); };
    el.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => {
      sub = b.dataset.sub;
      el.querySelectorAll('[data-sub]').forEach(x => x.classList.toggle('active', x.dataset.sub === sub));
      draw();
    });
    el.querySelectorAll('[data-dew]').forEach(b => b.onclick = () => {
      dewScene = b.dataset.dew;
      el.querySelectorAll('[data-dew]').forEach(x => x.classList.toggle('active', x.dataset.dew === dewScene));
      draw();
    });
    draw();
    return null;
  }

  // ==================== M4: 凸透镜成像 + 近/远视矫正（保持 399 组零误差 + 148px 对齐） ====================
  function mountM4(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🔬 M4 凸透镜成像与视力矫正实时实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">严格遵循薄透镜模型 1/u + 1/v = 1/f · 对比实像（光屏承接）与虚像（透过透镜观察）</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-lm="standard">标准成像规律</button>
          <button class="mode-btn" data-lm="myopia">近视眼矫正</button>
          <button class="mode-btn" data-lm="hyperopia">远视眼矫正</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m4Canvas" class="lab-canvas" width="760" height="390"></canvas></div>
      <div id="m4StdCtrl" class="lab-controls">
        <div class="slider-row"><label>🕯️ 物距 u</label><input id="m4U" type="range" min="4" max="32" step="0.5" value="24" /><div class="slider-val" id="m4UVal">24.0 cm</div></div>
        <div class="slider-row"><label>🔍 焦距 f</label><input id="m4F" type="range" min="8" max="14" step="1" value="10" /><div class="slider-val" id="m4FVal">10.0 cm</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">快捷考点：</span>
          <button class="preset-btn" data-mult="2.5">u &gt; 2f 照相机</button>
          <button class="preset-btn" data-mult="2.0">u = 2f 测焦距</button>
          <button class="preset-btn" data-mult="1.4">f &lt; u &lt; 2f 投影仪</button>
          <button class="preset-btn" data-mult="1.0">u = f 不成像</button>
          <button class="preset-btn" data-mult="0.6">u &lt; f 放大镜</button>
        </div>
      </div>
      <div id="m4EyeCtrl" class="lab-controls" style="display:none;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div>
            <div style="font-size:14px;font-weight:800;" id="m4EyeTitle">👁️ 近视眼成因与凹透镜矫正演示</div>
            <div style="font-size:12px;color:var(--ink-3);" id="m4EyeDesc">眼轴过长或晶状体屈光力过强，远处物体成像在视网膜前方</div>
          </div>
          <button class="btn btn-primary" id="m4GlassBtn">👓 戴上凹透镜（近视镜）</button>
        </div>
      </div>
      <div class="readout-grid" id="m4Readouts">
        <div class="readout-box"><div class="readout-lbl">物距 u / 焦距 f</div><div class="readout-val" id="m4RoU">24.0 / 10</div></div>
        <div class="readout-box"><div class="readout-lbl">像距 v</div><div class="readout-val" id="m4RoV">17.1 cm</div></div>
        <div class="readout-box"><div class="readout-lbl">放大率 |m|</div><div class="readout-val" id="m4RoM">0.71×</div></div>
        <div class="readout-box"><div class="readout-lbl">成像性质</div><div class="readout-val" id="m4RoT" style="color:var(--primary);">倒立缩小实像</div></div>
      </div>
      <div class="insight-banner" id="m4Insight"></div>
    `;
    let lensMode = 'standard', u = 24, f = 10, glassesOn = false;
    const canvas = el.querySelector('#m4Canvas'), ctx = canvas.getContext('2d');

    function drawCandle(x, baseY, heightPx, inverted, virtual) {
      ctx.save();
      if (virtual) ctx.globalAlpha = 0.62;
      const dir = inverted ? 1 : -1;
      const h = Math.min(Math.max(heightPx, 18), 148);
      const bodyH = h * 0.72, tipY = baseY + dir * h, bodyEndY = baseY + dir * bodyH;
      ctx.fillStyle = virtual ? '#a78bfa' : '#f8fafc';
      ctx.strokeStyle = virtual ? '#c4b5fd' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      if (virtual) ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.rect(x - 6, Math.min(baseY, bodyEndY), 12, Math.abs(bodyEndY - baseY)); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x, tipY); ctx.quadraticCurveTo(x + 8, bodyEndY + dir * (h * 0.14), x, bodyEndY); ctx.quadraticCurveTo(x - 8, bodyEndY + dir * (h * 0.14), x, tipY);
      ctx.fillStyle = virtual ? '#fbbf24' : '#f97316'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, tipY - dir * 5); ctx.quadraticCurveTo(x + 4, bodyEndY + dir * (h * 0.11), x, bodyEndY + dir * 2); ctx.quadraticCurveTo(x - 4, bodyEndY + dir * (h * 0.11), x, tipY - dir * 5);
      ctx.fillStyle = '#fef08a'; ctx.fill();
      ctx.restore();
    }

    function drawEye() {
      const W = canvas.width, H = canvas.height, isMyopia = lensMode === 'myopia', cy = H * 0.52;
      const eyeCenterX = 535, eyeRx = 96, eyeRy = 86, retinaX = eyeCenterX + eyeRx - 4, eyeLensX = eyeCenterX - eyeRx + 22, glassX = 335;
      ctx.strokeStyle = 'rgba(226,232,240,0.35)'; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(30, cy); ctx.lineTo(W - 30, cy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(241,245,249,0.08)'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(eyeCenterX, cy, eyeRx, eyeRy, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = glassesOn ? '#34d399' : '#f87171'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(eyeCenterX, cy, eyeRx, eyeRy, 0, -0.68, 0.68); ctx.stroke();
      ctx.fillStyle = glassesOn ? '#34d399' : '#fca5a5'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('视网膜', retinaX + 26, cy - 58);

      const bulge = isMyopia ? 18 : 9;
      ctx.fillStyle = 'rgba(125,211,252,0.45)'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(eyeLensX, cy - 42); ctx.quadraticCurveTo(eyeLensX + bulge, cy, eyeLensX, cy + 42); ctx.quadraticCurveTo(eyeLensX - bulge, cy, eyeLensX, cy - 42); ctx.fill(); ctx.stroke();

      if (glassesOn) {
        ctx.fillStyle = isMyopia ? 'rgba(167,139,250,0.34)' : 'rgba(52,211,153,0.34)';
        ctx.strokeStyle = isMyopia ? '#a78bfa' : '#34d399'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        if (isMyopia) {
          ctx.moveTo(glassX - 11, cy - 62); ctx.lineTo(glassX + 11, cy - 62); ctx.quadraticCurveTo(glassX + 2, cy, glassX + 11, cy + 62);
          ctx.lineTo(glassX - 11, cy + 62); ctx.quadraticCurveTo(glassX - 2, cy, glassX - 11, cy - 62);
        } else {
          ctx.moveTo(glassX, cy - 62); ctx.quadraticCurveTo(glassX + 16, cy, glassX, cy + 62); ctx.quadraticCurveTo(glassX - 16, cy, glassX, cy - 62);
        }
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = isMyopia ? '#c4b5fd' : '#6ee7b7'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText(isMyopia ? '凹透镜 (发散)' : '凸透镜 (会聚)', glassX, cy - 74);
      }

      const focusX = glassesOn ? retinaX : (isMyopia ? retinaX - 54 : retinaX + 44);
      [-34, 34].forEach(dy => {
        if (isMyopia) {
          const y0 = cy + dy;
          if (glassesOn) {
            const yEye = cy + dy * 1.24;
            drawArrowMid(ctx, 50, y0, glassX, y0, '#38bdf8', false, 2.2);
            drawArrowMid(ctx, glassX, y0, eyeLensX, yEye, '#a78bfa', false, 2.2);
            drawArrowMid(ctx, eyeLensX, yEye, focusX, cy, '#34d399', false, 2.2);
          } else {
            drawArrowMid(ctx, 50, y0, eyeLensX, y0, '#38bdf8', false, 2.2);
            drawArrowMid(ctx, eyeLensX, y0, focusX, cy, '#f87171', false, 2.2);
          }
        } else {
          const srcX = 110;
          if (glassesOn) {
            drawArrowMid(ctx, srcX, cy, glassX, cy + dy * 0.9, '#38bdf8', false, 2.2);
            drawArrowMid(ctx, glassX, cy + dy * 0.9, eyeLensX, cy + dy * 0.72, '#34d399', false, 2.2);
            drawArrowMid(ctx, eyeLensX, cy + dy * 0.72, focusX, cy, '#34d399', false, 2.2);
          } else {
            drawArrowMid(ctx, srcX, cy, eyeLensX, cy + dy, '#38bdf8', false, 2.2);
            drawArrowMid(ctx, eyeLensX, cy + dy, focusX, cy, '#f87171', false, 2.2);
          }
        }
      });
      ctx.fillStyle = glassesOn ? '#34d399' : '#ef4444';
      ctx.beginPath(); ctx.arc(focusX, cy, 6, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(glassesOn ? '✅ 会聚在视网膜上 → 视物清晰！' : (isMyopia ? '❌ 会聚在视网膜前方 → 看不清远处！' : '❌ 会聚在视网膜后方 → 看不清近处！'), W * 0.5, 36);
      const ins = el.querySelector('#m4Insight');
      ins.className = 'insight-banner ' + (glassesOn ? 'success' : 'danger');
      ins.innerHTML = isMyopia
        ? (glassesOn ? '<strong>✅ 近视眼矫正（近前凹）：</strong>凹透镜先发散光线，使像点后移落回视网膜。' : '<strong>❌ 未矫正近视眼：</strong>眼轴过长或晶状体屈光力过强导致像在视网膜前，点击「戴上凹透镜」体验矫正。')
        : (glassesOn ? '<strong>✅ 远视眼矫正（远后凸）：</strong>凸透镜提前会聚光线，使像点前移落回视网膜。' : '<strong>❌ 未矫正远视眼：</strong>晶状体屈光力不足导致像在视网膜后，点击「戴上凸透镜」体验矫正。');
    }

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      if (lensMode !== 'standard') { drawEye(); return; }
      el.querySelector('#m4UVal').textContent = u.toFixed(1) + ' cm';
      el.querySelector('#m4FVal').textContent = f.toFixed(1) + ' cm';
      const res = computeLensPhysics(u, f);
      const cx = W * 0.5, cy = H * 0.54, scale = 10.5, lensHalfH = 128, objH = 54;

      ctx.strokeStyle = 'rgba(226,232,240,0.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(20, cy); ctx.lineTo(W - 20, cy); ctx.stroke(); ctx.setLineDash([]);

      ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
      [{ x: cx - 2 * f * scale, l: '2F' }, { x: cx - f * scale, l: 'F' }, { x: cx, l: 'O' }, { x: cx + f * scale, l: "F'" }, { x: cx + 2 * f * scale, l: "2F'" }].forEach(m => {
        if (m.x > 16 && m.x < W - 16) {
          ctx.fillStyle = m.l === 'O' ? '#38bdf8' : '#fbbf24';
          ctx.beginPath(); ctx.arc(m.x, cy, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#e2e8f0'; ctx.fillText(m.l, m.x, cy + 20);
        }
      });

      const grad = ctx.createLinearGradient(cx - 14, cy, cx + 14, cy);
      grad.addColorStop(0, 'rgba(56,189,248,0.18)'); grad.addColorStop(0.5, 'rgba(125,211,252,0.42)'); grad.addColorStop(1, 'rgba(56,189,248,0.18)');
      ctx.fillStyle = grad; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - lensHalfH); ctx.quadraticCurveTo(cx + 22, cy, cx, cy + lensHalfH); ctx.quadraticCurveTo(cx - 22, cy, cx, cy - lensHalfH); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('凸透镜 (f=' + f + 'cm)', cx, cy - lensHalfH - 10);

      const objX = cx - u * scale, objTopY = cy - objH;
      drawCandle(objX, cy, objH, false, false);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('蜡烛 (u=' + u.toFixed(1) + ')', objX, cy + 36);

      if (res.isFocus) {
        const slope = objH / (f * scale), farX = W - 24;
        drawArrowMid(ctx, objX, objTopY, cx, objTopY, '#38bdf8', false, 2.2);
        drawArrowMid(ctx, cx, objTopY, farX, objTopY + slope * (farX - cx), '#38bdf8', false, 2.2);
        drawArrowMid(ctx, objX, objTopY, cx, cy, '#f472b6', false, 2.2);
        drawArrowMid(ctx, cx, cy, farX, cy + slope * (farX - cx), '#f472b6', false, 2.2);
        ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('折射光线平行 → 不成像！', cx + 170, 56);
      } else if (res.isReal) {
        const rawImgX = cx + res.v * scale, rawImgH = objH * res.mag, rawImgTipY = cy + rawImgH;
        const onScreen = rawImgX <= W - 26 && rawImgH <= 148;
        if (onScreen) {
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(rawImgX + 8, cy - 125); ctx.lineTo(rawImgX + 8, cy + 145); ctx.stroke();
          ctx.fillStyle = '#cbd5e1'; ctx.font = '11px sans-serif'; ctx.fillText('光屏承接', rawImgX + 8, cy - 132);
          drawArrowMid(ctx, objX, objTopY, cx, objTopY, '#38bdf8', false, 2.2);
          drawArrowMid(ctx, cx, objTopY, rawImgX, rawImgTipY, '#38bdf8', false, 2.2);
          drawArrowMid(ctx, objX, objTopY, rawImgX, rawImgTipY, '#f472b6', false, 2.2);
          if (Math.abs(rawImgTipY - cy) < lensHalfH - 6) {
            drawArrowMid(ctx, objX, objTopY, cx, rawImgTipY, '#34d399', false, 1.8);
            drawArrowMid(ctx, cx, rawImgTipY, rawImgX, rawImgTipY, '#34d399', false, 1.8);
          }
          drawCandle(rawImgX, cy, rawImgH, true, false);
          ctx.fillStyle = '#34d399'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('实像 (v=' + res.v.toFixed(1) + ')', rawImgX, cy - 14);
        } else {
          const farX = W - 24, slope1 = objH / (f * scale), slope2 = objH / (u * scale);
          drawArrowMid(ctx, objX, objTopY, cx, objTopY, '#38bdf8', false, 2.2);
          drawArrowMid(ctx, cx, objTopY, farX, objTopY + slope1 * (farX - cx), '#38bdf8', false, 2.2);
          drawArrowMid(ctx, objX, objTopY, cx, cy, '#f472b6', false, 2.2);
          drawArrowMid(ctx, cx, cy, farX, cy + slope2 * (farX - cx), '#f472b6', false, 2.2);
          ctx.fillStyle = '#34d399'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('→ 实像成在右侧远处 (v=' + res.v.toFixed(1) + 'cm, 放大' + res.mag.toFixed(1) + '×)', cx + 175, 48);
        }
      } else {
        const imgX = cx - res.vAbs * scale, imgH = objH * res.mag, imgTipY = cy - imgH, farX = W - 54;
        const slope1 = objH / (f * scale), slope2 = objH / (u * scale);
        drawArrowMid(ctx, objX, objTopY, cx, objTopY, '#38bdf8', false, 2.2);
        drawArrowMid(ctx, cx, objTopY, farX, objTopY + slope1 * (farX - cx), '#38bdf8', false, 2.2);
        drawArrowMid(ctx, objX, objTopY, cx, cy, '#f472b6', false, 2.2);
        drawArrowMid(ctx, cx, cy, farX, cy + slope2 * (farX - cx), '#f472b6', false, 2.2);
        const clampImgX = Math.max(24, imgX), ratio = (cx - clampImgX) / Math.max(1, cx - imgX);
        drawArrowMid(ctx, cx, objTopY, clampImgX, objTopY + (imgTipY - objTopY) * ratio, '#38bdf8', true, 1.8);
        drawArrowMid(ctx, objX, objTopY, clampImgX, cy + (imgTipY - cy) * ratio, '#f472b6', true, 1.8);
        if (imgX >= 20 && imgH <= 148) {
          drawCandle(imgX, cy, imgH, false, true);
          ctx.fillStyle = '#c4b5fd'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('虚像 (|v|=' + res.vAbs.toFixed(1) + ')', imgX, Math.max(26, imgTipY - 10));
        } else {
          ctx.fillStyle = '#c4b5fd'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('← 极大虚像在左侧 (|v|=' + res.vAbs.toFixed(1) + 'cm)', 140, 36);
        }
        ctx.fillStyle = '#e2e8f0'; ctx.font = '20px sans-serif'; ctx.fillText('👁️', W - 34, cy + 6);
        ctx.font = '10px sans-serif'; ctx.fillText('透过透镜看', W - 38, cy + 26);
      }

      el.querySelector('#m4RoU').textContent = u.toFixed(1) + ' / ' + f.toFixed(0);
      el.querySelector('#m4RoV').textContent = res.isFocus ? '∞ (不成像)' : (res.isReal ? res.v.toFixed(1) + ' cm' : '-' + res.vAbs.toFixed(1) + ' cm (虚)');
      el.querySelector('#m4RoM').textContent = res.isFocus ? '--' : res.mag.toFixed(2) + '×';
      el.querySelector('#m4RoT').textContent = res.typeLabel;
      el.querySelector('#m4RoT').style.color = res.isFocus ? 'var(--warn)' : (res.isReal ? 'var(--primary)' : 'var(--purple)');
      const ins = el.querySelector('#m4Insight');
      ins.className = 'insight-banner' + (res.tone ? ' ' + res.tone : '');
      ins.innerHTML = `<strong>📐 当前结论（${res.app}）：</strong>${res.rule}<br/><span style="color:var(--ink-2);">⚠️ <b>观测方式与易错提醒：</b>${res.tip}</span>`;
    }

    el.querySelector('#m4U').oninput = e => { u = parseFloat(e.target.value); draw(); };
    el.querySelector('#m4F').oninput = e => { f = parseFloat(e.target.value); draw(); };
    el.querySelectorAll('[data-mult]').forEach(b => b.onclick = () => {
      u = Math.max(4, Math.min(32, Math.round(f * parseFloat(b.dataset.mult) * 2) / 2));
      el.querySelector('#m4U').value = u; draw();
    });
    el.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => {
      lensMode = b.dataset.lm; glassesOn = false;
      el.querySelectorAll('[data-lm]').forEach(x => x.classList.toggle('active', x.dataset.lm === lensMode));
      const isStd = lensMode === 'standard';
      el.querySelector('#m4StdCtrl').style.display = isStd ? 'flex' : 'none';
      el.querySelector('#m4EyeCtrl').style.display = isStd ? 'none' : 'flex';
      el.querySelector('#m4Readouts').style.display = isStd ? 'grid' : 'none';
      if (!isStd) {
        const isMy = lensMode === 'myopia';
        el.querySelector('#m4EyeTitle').textContent = isMy ? '👁️ 近视眼成因与凹透镜矫正演示' : '👁️ 远视眼成因与凸透镜矫正演示';
        el.querySelector('#m4EyeDesc').textContent = isMy ? '眼轴过长或晶状体屈光力过强，成像在视网膜前 → 戴凹透镜发散' : '晶状体屈光力偏弱，成像在视网膜后 → 戴凸透镜会聚';
        el.querySelector('#m4GlassBtn').textContent = isMy ? '👓 戴上凹透镜（近视镜）' : '👓 戴上凸透镜（老花镜）';
        el.querySelector('#m4GlassBtn').className = 'btn btn-primary';
      }
      draw();
    });
    el.querySelector('#m4GlassBtn').onclick = () => {
      glassesOn = !glassesOn;
      const isMy = lensMode === 'myopia';
      el.querySelector('#m4GlassBtn').textContent = glassesOn ? (isMy ? '✅ 已戴凹透镜（点击摘下）' : '✅ 已戴凸透镜（点击摘下）') : (isMy ? '👓 戴上凹透镜（近视镜）' : '👓 戴上凸透镜（老花镜）');
      el.querySelector('#m4GlassBtn').className = glassesOn ? 'btn btn-success' : 'btn btn-primary';
      draw();
    };
    draw();
    return null;
  }

  // ==================== M5: 天平+量筒测密度与 m-V 斜率（修正冰块自然漂浮 52.5mL） ====================
  function mountM5(el) {
    const MATS = [
      { id: 'cu', name: '铜', rho: 8.9, color: '#f97316' },
      { id: 'fe', name: '铁', rho: 7.9, color: '#94a3b8' },
      { id: 'al', name: '铝', rho: 2.7, color: '#38bdf8' },
      { id: 'water', name: '水', rho: 1.0, color: '#06b6d4' },
      { id: 'ice', name: '冰', rho: 0.9, color: '#bae6fd' },
      { id: 'alc', name: '酒精', rho: 0.8, color: '#a78bfa' }
    ];
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">⚖️ M5 天平+量筒测密度与 m-V 图像斜率实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">切换物质与体积 V，观察自然漂浮排水 vs 全浸体积及 m-V 斜率</div>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m5Canvas" class="lab-canvas" width="760" height="360"></canvas></div>
      <div class="lab-controls">
        <div class="slider-row"><label>样品体积 V</label><input id="m5Vol" type="range" min="10" max="50" step="5" value="25" /><div class="slider-val" id="m5VolVal">25 cm³</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">切换物质：</span>
          ${MATS.map((m, i) => `<button class="preset-btn ${i === 2 ? 'active' : ''}" data-mat="${m.id}">${m.name} (${m.rho})</button>`).join('')}
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">天平质量 m</div><div class="readout-val" id="m5RoM" style="color:var(--primary);">67.5 g</div></div>
        <div class="readout-box"><div class="readout-lbl">样品体积 V</div><div class="readout-val" id="m5RoV">25.0 cm³</div></div>
        <div class="readout-box"><div class="readout-lbl" id="m5RoCylLbl">量筒液面读数</div><div class="readout-val" id="m5RoCyl" style="color:var(--warn);">55.0 mL</div></div>
        <div class="readout-box"><div class="readout-lbl">密度 ρ = m/V</div><div class="readout-val" id="m5RoRho" style="color:var(--success);">2.7 g/cm³</div></div>
      </div>
      <div class="insight-banner" id="m5Insight"></div>
    `;
    let mat = MATS[2], vol = 25;
    const canvas = el.querySelector('#m5Canvas'), ctx = canvas.getContext('2d');

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      const mass = mat.rho * vol;
      const isLiquid = mat.id === 'water' || mat.id === 'alc';
      const isIce = mat.id === 'ice';
      const v0 = 30.0;
      // 冰块自然漂浮排开水体积 V排 = (ρ冰/ρ水)*V = 0.9*V，故量筒液面为 30 + 0.9*V（如 V=25 -> 52.5 mL）
      const vDisp = isIce ? +(mat.rho * vol).toFixed(1) : vol;
      const cylReading = isLiquid ? vol : +(v0 + vDisp).toFixed(1);

      // Left: Balance readout
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5;
      ctx.fillRect(28, 36, 155, 290); ctx.strokeRect(28, 36, 155, 290);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⚖️ 托盘天平', 105, 64);
      ctx.fillStyle = mat.color;
      const side = 26 + (vol / 50) * 26;
      ctx.fillRect(105 - side / 2, 178 - side, side, side);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 13px sans-serif'; ctx.fillText(mat.name, 105, 178 - side / 2 + 5);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(46, 182); ctx.lineTo(164, 182); ctx.stroke();
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 20px sans-serif';
      ctx.fillText(mass.toFixed(1) + ' g', 105, 232);
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
      ctx.fillText('左物右码（先测质量）', 105, 256);

      // Graduated Cylinder
      const cylX = 212, cylW = 94, cylTop = 65, cylBot = 310;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      ctx.strokeRect(cylX, cylTop, cylW, cylBot - cylTop);
      const maxCyl = 100;
      const waterH = (cylReading / maxCyl) * (cylBot - cylTop - 10);
      const surfY = cylBot - waterH;
      ctx.fillStyle = mat.id === 'alc' ? 'rgba(167,139,250,0.42)' : 'rgba(56,189,248,0.42)';
      ctx.fillRect(cylX + 2, surfY, cylW - 4, waterH);
      if (!isLiquid) {
        ctx.fillStyle = mat.color;
        const bh = 26;
        // 冰块 90% 浸在水中、10% 露出水面；金属沉底
        const objY = isIce ? (surfY - bh * 0.12) : (cylBot - bh - 3);
        ctx.fillRect(cylX + 26, objY, 42, bh);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.strokeRect(cylX + 26, objY, 42, bh);
      }
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText(isIce ? '量筒（自然漂浮）' : '量筒读数', cylX + cylW / 2, 46);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText(isLiquid ? `V = ${vol.toFixed(1)} mL` : `V₁=${v0} → V₂=${cylReading.toFixed(1)}mL`, cylX + cylW / 2, 334);

      // Right: m-V Graph
      const ox = 385, oy = 310, gw = 335, gh = 250;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ox, oy - gh); ctx.lineTo(ox, oy); ctx.lineTo(ox + gw, oy); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('m-V 图像（斜率 k = m/V = ρ）', ox + 8, oy - gh + 10);
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
      ctx.fillText('m/g', ox - 32, oy - gh + 8); ctx.fillText('V/cm³', ox + gw - 28, oy + 18);

      const maxM = 460, maxV = 55;
      MATS.forEach(item => {
        const isCur = item.id === mat.id;
        ctx.strokeStyle = isCur ? item.color : 'rgba(148,163,184,0.35)';
        ctx.lineWidth = isCur ? 3 : 1.3;
        const endV = Math.min(maxV, maxM / item.rho);
        const endM = endV * item.rho;
        const ex = ox + (endV / maxV) * gw, ey = oy - (endM / maxM) * gh;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = isCur ? item.color : '#64748b'; ctx.font = isCur ? 'bold 12px sans-serif' : '10px sans-serif';
        ctx.fillText(item.name, ex + 4, ey + 4);
      });
      const px = ox + (vol / maxV) * gw, py = oy - (mass / maxM) * gh;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`(${vol}, ${mass.toFixed(1)})`, px + 8, Math.max(58, py - 8));

      el.querySelector('#m5VolVal').textContent = vol + ' cm³';
      el.querySelector('#m5RoM').textContent = mass.toFixed(1) + ' g';
      el.querySelector('#m5RoV').textContent = vol.toFixed(1) + ' cm³';
      el.querySelector('#m5RoCylLbl').textContent = isIce ? '量筒液面(自然漂浮)' : '量筒液面读数';
      el.querySelector('#m5RoCyl').textContent = cylReading.toFixed(1) + ' mL';
      el.querySelector('#m5RoRho').textContent = mat.rho.toFixed(1) + ' g/cm³';
      const ins = el.querySelector('#m5Insight');
      ins.className = 'insight-banner' + (isIce ? ' warn' : '');
      ins.innerHTML = isIce
        ? `<strong>🧊 冰块漂浮排水提醒：</strong>冰（ρ=0.9 g/cm³）自然漂浮时仅排开水 <b>V排 = 0.9×${vol} = ${vDisp.toFixed(1)} mL</b>，量筒液面读数 <b>${cylReading.toFixed(1)} mL</b>（而非 ${(v0 + vol).toFixed(1)} mL）；测冰完整体积须用细针压入水下全浸（忽略针体积与熔化）才读到 ${(v0 + vol).toFixed(1)} mL！`
        : `<strong>⚖️ 密度规律：</strong>同种均匀物质在相同温度、压强与物态下密度 ρ 为定值（1 g/cm³ = 10³ kg/m³）；测固体密度应先测质量再排水测体积。`;
    }

    el.querySelector('#m5Vol').oninput = e => { vol = parseFloat(e.target.value); draw(); };
    el.querySelectorAll('[data-mat]').forEach(b => b.onclick = () => {
      mat = MATS.find(x => x.id === b.dataset.mat) || MATS[2];
      el.querySelectorAll('[data-mat]').forEach(x => x.classList.toggle('active', x.dataset.mat === mat.id));
      draw();
    });
    draw();
    return null;
  }

  // ==================== M6: 受力分析与静/滑动摩擦双状态机（严谨区分静止起拉 vs 已在滑动） ====================
  function mountM6(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🧲 M6 受力分析与静摩擦 / 滑动摩擦双状态机实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">切换初始运动态，严谨对比「从静止开始拉」与「木箱已在向右滑动」时的摩擦力性质</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-sm="rest">从静止开始拉</button>
          <button class="mode-btn" data-sm="sliding">木箱已处于滑动状态</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m6Canvas" class="lab-canvas" width="760" height="360"></canvas></div>
      <div class="lab-controls">
        <div class="slider-row"><label>向右拉力 F</label><input id="m6F" type="range" min="0" max="50" step="1" value="12" /><div class="slider-val" id="m6FVal">12 N</div></div>
        <div class="slider-row"><label>木箱质量 m</label><input id="m6M" type="range" min="2" max="10" step="1" value="5" /><div class="slider-val" id="m6MVal">5 kg</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">粗糙程度 μ：</span>
          <button class="preset-btn" data-mu="0.2">光滑木板 (μ=0.2)</button>
          <button class="preset-btn active" data-mu="0.4">粗糙桌面 (μ=0.4)</button>
          <button class="preset-btn" data-mu="0.6">粗砂纸 (μ=0.6)</button>
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">重力 G = 支持力 Fₙ</div><div class="readout-val" id="m6RoG">50 N</div></div>
        <div class="readout-box"><div class="readout-lbl" id="m6RoFricLbl">静摩擦力 f</div><div class="readout-val" id="m6RoFric" style="color:var(--danger);">12 N</div></div>
        <div class="readout-box"><div class="readout-lbl">水平合力 F合</div><div class="readout-val" id="m6RoNet">0 N</div></div>
        <div class="readout-box"><div class="readout-lbl">运动状态</div><div class="readout-val" id="m6RoState" style="color:var(--success);">静止（平衡）</div></div>
      </div>
      <div class="insight-banner" id="m6Insight"></div>
    `;
    let startMotion = 'rest', F = 12, m = 5, mu = 0.4;
    const canvas = el.querySelector('#m6Canvas'), ctx = canvas.getContext('2d');

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      const G = m * 10, FN = G, fSlide = +(mu * FN).toFixed(1);
      let fCur = 0, fricType = '', stateText = '', tone = 'success', FnetStr = '0 N', insightHtml = '';

      if (startMotion === 'rest') {
        if (F <= fSlide) {
          fCur = F; fricType = '静摩擦力 f静';
          stateText = F === fSlide ? '临界静止（最大静摩擦）' : '静止（二力平衡）';
          tone = 'success'; FnetStr = '0 N';
          insightHtml = `<strong>✅ 从静止开始拉（F ≤ ${fSlide}N）：</strong>木箱保持静止，水平方向二力平衡，<b>静摩擦力 f静 = F = ${fCur} N</b>（拉力增大，静摩擦随之增大）。`;
        } else {
          fCur = fSlide; fricType = '滑动摩擦力 f滑';
          stateText = '向右加速滑动！'; tone = 'warn';
          FnetStr = `${(F - fSlide).toFixed(1)} N (向右)`;
          insightHtml = `<strong>⚡ 拉力超过上限开始滑动：</strong>此时木箱向右加速运动，所受为<b>滑动摩擦力 f滑 = μFₙ = ${fSlide} N</b>（大小只与压力和接触面粗糙程度有关）。`;
        }
      } else {
        // 木箱已处于向右滑动状态：只要仍在滑动，滑动摩擦力恒为 fSlide（向左）
        fCur = fSlide; fricType = '滑动摩擦力 f滑';
        if (Math.abs(F - fSlide) < 0.05) {
          stateText = '向右匀速直线运动'; tone = 'success'; FnetStr = '0 N';
          insightHtml = `<strong>✅ 滑动状态下的匀速直线运动：</strong>当拉力恰好等于 ${fSlide} N 时，木箱做匀速直线运动，所受依然是<b>滑动摩擦力 f滑 = ${fSlide} N</b>（而非静摩擦！），水平二力平衡。`;
        } else if (F > fSlide) {
          stateText = '向右加速滑行'; tone = 'warn'; FnetStr = `${(F - fSlide).toFixed(1)} N (向右)`;
          insightHtml = `<strong>⚡ 滑动状态下加大拉力：</strong>拉力 ${F} N 大于滑动摩擦力 ${fSlide} N，木箱加速滑行，<b>滑动摩擦力仍保持 ${fSlide} N 不变</b>。`;
        } else {
          stateText = '向右减速滑行！'; tone = 'danger'; FnetStr = `${(fSlide - F).toFixed(1)} N (向左)`;
          insightHtml = `<strong>🛑 滑动状态下减小拉力（经典易错！）：</strong>拉力降至 ${F} N 时木箱不会瞬间停住，而是继续向右<b>减速滑行</b>，此过程中<b>滑动摩擦力依然保持 ${fSlide} N 向左</b>，合力 ${(fSlide - F).toFixed(1)} N 向左！`;
        }
      }

      // Left: Force Diagram
      const groundY = 250, bx = 210, bw = 110, bh = 72, cx = bx, cy = groundY - bh / 2;
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(30, groundY); ctx.lineTo(410, groundY); ctx.stroke();
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      ctx.fillRect(bx - bw / 2, groundY - bh, bw, bh); ctx.strokeRect(bx - bw / 2, groundY - bh, bw, bh);
      if (startMotion === 'sliding' || F > fSlide) {
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('运动方向 v →', bx, groundY - bh - 12);
      }
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();

      const sV = 0.85, sH = 2.5;
      drawVectorArrow(ctx, cx, cy, cx, cy + Math.min(92, G * sV), '#f87171', 'G=' + G + 'N', 3);
      drawVectorArrow(ctx, cx, cy, cx, cy - Math.min(92, FN * sV), '#34d399', 'Fₙ=' + FN + 'N', 3);
      if (F > 0) drawVectorArrow(ctx, cx, cy, cx + Math.min(142, F * sH), cy, '#38bdf8', 'F=' + F + 'N', 3);
      if (fCur > 0) drawVectorArrow(ctx, cx, cy, cx - Math.min(142, fCur * sH), cy, '#fbbf24', 'f=' + fCur + 'N', 3);
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(startMotion === 'rest' ? '当前模式：从静止开始拉' : '当前模式：木箱已在向右滑动', 210, 32);

      // Right: f-F graph
      const ox = 465, oy = 290, gw = 260, gh = 210;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ox, oy - gh); ctx.lineTo(ox, oy); ctx.lineTo(ox + gw, oy); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(startMotion === 'rest' ? '从静止起拉：f 随 F 变化' : '滑动过程：f滑 恒为 μFₙ', ox + 8, oy - gh + 10);
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
      ctx.fillText('f/N', ox - 28, oy - gh + 8); ctx.fillText('F/N', ox + gw - 18, oy + 16);

      const maxF = 55, maxFr = 65;
      const tx = x => ox + (x / maxF) * gw, ty = y => oy - (y / maxFr) * gh;
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
      ctx.beginPath();
      if (startMotion === 'rest') {
        ctx.moveTo(tx(0), ty(0)); ctx.lineTo(tx(Math.min(maxF, fSlide)), ty(Math.min(maxF, fSlide)));
        if (fSlide < maxF) ctx.lineTo(tx(maxF), ty(fSlide));
      } else {
        ctx.moveTo(tx(0), ty(fSlide)); ctx.lineTo(tx(maxF), ty(fSlide));
      }
      ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(tx(F), ty(fCur), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '11px sans-serif';
      ctx.fillText('f滑 = μFₙ = ' + fSlide + 'N', ox + 10, ty(fSlide) - 8);

      el.querySelector('#m6FVal').textContent = F + ' N';
      el.querySelector('#m6MVal').textContent = m + ' kg';
      el.querySelector('#m6RoG').textContent = G + ' N';
      el.querySelector('#m6RoFricLbl').textContent = fricType;
      el.querySelector('#m6RoFric').textContent = fCur + ' N';
      el.querySelector('#m6RoNet').textContent = FnetStr;
      el.querySelector('#m6RoState').textContent = stateText;
      el.querySelector('#m6RoState').style.color = tone === 'success' ? 'var(--success)' : (tone === 'danger' ? 'var(--danger)' : 'var(--warn)');
      const ins = el.querySelector('#m6Insight');
      ins.className = 'insight-banner ' + tone;
      ins.innerHTML = insightHtml;
    }

    el.querySelectorAll('[data-sm]').forEach(b => b.onclick = () => {
      startMotion = b.dataset.sm;
      el.querySelectorAll('[data-sm]').forEach(x => x.classList.toggle('active', x.dataset.sm === startMotion));
      draw();
    });
    el.querySelector('#m6F').oninput = e => { F = parseInt(e.target.value, 10); draw(); };
    el.querySelector('#m6M').oninput = e => { m = parseInt(e.target.value, 10); draw(); };
    el.querySelectorAll('[data-mu]').forEach(b => b.onclick = () => {
      mu = parseFloat(b.dataset.mu);
      el.querySelectorAll('[data-mu]').forEach(x => x.classList.toggle('active', parseFloat(x.dataset.mu) === mu));
      draw();
    });
    draw();
    return null;
  }

  // ==================== M7: 液体压强 p = ρgh U型管压强计（明确测压液为水） ====================
  function mountM7(el) {
    const LIQS = {
      water: { name: '纯水', rho: 1000, color: 'rgba(56,189,248,0.36)' },
      salt:  { name: '浓盐水', rho: 1200, color: 'rgba(52,211,153,0.36)' },
      alc:   { name: '酒精', rho: 800, color: 'rgba(167,139,250,0.36)' }
    };
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">💧 M7 液体压强 p = ρgh · U型管压强计实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">U型管测压液为红墨水（按水 ρ=1.0×10³ kg/m³、g=10 N/kg 计），高度差 Δh 反映压强差</div>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m7Canvas" class="lab-canvas" width="760" height="360"></canvas></div>
      <div class="lab-controls">
        <div class="slider-row"><label>探头中心深度 h</label><input id="m7H" type="range" min="5" max="30" step="1" value="15" /><div class="slider-val" id="m7HVal">15 cm</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">被测液体：</span>
          <button class="preset-btn active" data-liq="water">纯水 (1.0×10³)</button>
          <button class="preset-btn" data-liq="salt">浓盐水 (1.2×10³)</button>
          <button class="preset-btn" data-liq="alc">酒精 (0.8×10³)</button>
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;margin-left:8px;">橡皮膜朝向：</span>
          <button class="preset-btn active" data-dir="down">朝下</button>
          <button class="preset-btn" data-dir="up">朝上</button>
          <button class="preset-btn" data-dir="left">朝左</button>
          <button class="preset-btn" data-dir="right">朝右</button>
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">被测液密度 ρ</div><div class="readout-val" id="m7RoRho">1000 kg/m³</div></div>
        <div class="readout-box"><div class="readout-lbl">橡皮膜中心深度 h</div><div class="readout-val" id="m7RoH">0.15 m</div></div>
        <div class="readout-box"><div class="readout-lbl">液体压强 p=ρgh</div><div class="readout-val" id="m7RoP" style="color:var(--primary);">1500 Pa</div></div>
        <div class="readout-box"><div class="readout-lbl">水柱液面差 Δh</div><div class="readout-val" id="m7RoDh" style="color:var(--danger);">15.0 cm</div></div>
      </div>
      <div class="insight-banner" id="m7Insight"></div>
    `;
    let liq = 'water', hCm = 15, dir = 'down';
    const canvas = el.querySelector('#m7Canvas'), ctx = canvas.getContext('2d');

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      const L = LIQS[liq], hM = hCm / 100, p = L.rho * 10 * hM;
      const dhCm = +(p / (1000 * 10) * 100).toFixed(1); // U-tube water column height difference in cm

      const bx = 95, by = 75, bw = 240, bh = 245, surfY = by + 30;
      ctx.fillStyle = L.color; ctx.fillRect(bx + 2, surfY, bw - 4, bh - 32);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('被测液：' + L.name + ' (ρ=' + L.rho + ' kg/m³)', bx + bw / 2, by - 10);

      const probeX = bx + bw * 0.52, probeY = surfY + (hCm / 32) * (bh - 58);
      ctx.strokeStyle = '#fde047'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(bx + 18, surfY); ctx.lineTo(bx + 18, probeY); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('h=' + hCm + 'cm', bx + 48, (surfY + probeY) / 2);

      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(probeX, probeY, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4;
      const angMap = { down: [0.15 * Math.PI, 0.85 * Math.PI], up: [1.15 * Math.PI, 1.85 * Math.PI], left: [0.65 * Math.PI, 1.35 * Math.PI], right: [-0.35 * Math.PI, 0.35 * Math.PI] };
      ctx.beginPath(); ctx.arc(probeX, probeY, 15, angMap[dir][0], angMap[dir][1]); ctx.stroke();

      const uLeft = 515, uRight = 605, uTop = 75, uBot = 300, midY = 195;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(probeX, probeY - 14); ctx.bezierCurveTo(probeX, 24, uLeft, 24, uLeft, uTop); ctx.stroke();

      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(uLeft, uTop); ctx.lineTo(uLeft, uBot); ctx.arc((uLeft + uRight) / 2, uBot, (uRight - uLeft) / 2, Math.PI, 0, true); ctx.lineTo(uRight, uTop); ctx.stroke();
      ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(uLeft, uTop); ctx.lineTo(uLeft, uBot); ctx.arc((uLeft + uRight) / 2, uBot, (uRight - uLeft) / 2, Math.PI, 0, true); ctx.lineTo(uRight, uTop); ctx.stroke();

      const shift = Math.min(82, (dhCm / 36) * 82);
      const yL = midY + shift, yR = midY - shift;
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(uLeft, yL); ctx.lineTo(uLeft, uBot); ctx.arc((uLeft + uRight) / 2, uBot, (uRight - uLeft) / 2, Math.PI, 0, true); ctx.lineTo(uRight, yR); ctx.stroke();

      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(uLeft + 8, yL); ctx.lineTo(uRight + 35, yL); ctx.moveTo(uRight + 8, yR); ctx.lineTo(uRight + 35, yR); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('Δh=' + dhCm + 'cm', uRight + 38, (yL + yR) / 2 + 4);
      ctx.fillStyle = '#cbd5e1'; ctx.textAlign = 'center'; ctx.fillText('U型管压强计（测压液：水）', (uLeft + uRight) / 2, 54);

      el.querySelector('#m7HVal').textContent = hCm + ' cm';
      el.querySelector('#m7RoRho').textContent = L.rho + ' kg/m³';
      el.querySelector('#m7RoH').textContent = hM.toFixed(2) + ' m';
      el.querySelector('#m7RoP').textContent = Math.round(p) + ' Pa';
      el.querySelector('#m7RoDh').textContent = dhCm + ' cm';
      el.querySelector('#m7Insight').innerHTML = `<strong>💧 实验结论：</strong>U型管测压液为水（ρ测=1.0×10³ kg/m³，g=10 N/kg），可与被测液体不同，两侧液面高度差 Δh 反映压强差。保持橡皮膜中心深度 h 不变旋转朝向，Δh 不变！`;
    }

    el.querySelector('#m7H').oninput = e => { hCm = parseInt(e.target.value, 10); draw(); };
    el.querySelectorAll('[data-liq]').forEach(b => b.onclick = () => {
      liq = b.dataset.liq; el.querySelectorAll('[data-liq]').forEach(x => x.classList.toggle('active', x.dataset.liq === liq)); draw();
    });
    el.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => {
      dir = b.dataset.dir; el.querySelectorAll('[data-dir]').forEach(x => x.classList.toggle('active', x.dataset.dir === dir)); draw();
    });
    draw();
    return null;
  }

  // ==================== M8: 阿基米德称重法 & 浮沉条件（完整三力平衡图 + 称重法严谨边界） ====================
  function mountM8(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🚢 M8 阿基米德称重法 &amp; 浮沉条件三力平衡实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">体积 V = 200 cm³（满浸 F浮 = 2.00 N）· 右侧完整绘制三力平衡（G / F浮 / F示或F支）</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-m8="weigh">称重法测浮力</button>
          <button class="mode-btn" data-m8="float">松手看浮沉条件</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m8Canvas" class="lab-canvas" width="760" height="360"></canvas></div>
      <div class="lab-controls">
        <div class="slider-row"><label>物体密度 ρ物</label><input id="m8Rho" type="range" min="0.4" max="3.0" step="0.1" value="2.5" /><div class="slider-val" id="m8RhoVal">2.5 g/cm³</div></div>
        <div class="slider-row" id="m8DepthRow"><label>下放浸入深度</label><input id="m8Dep" type="range" min="0" max="150" step="5" value="60" /><div class="slider-val" id="m8DepVal">60%</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">经典物体：</span>
          <button class="preset-btn" data-r="0.6">🪵 木块 (0.6)</button>
          <button class="preset-btn" data-r="1.0">🔵 悬浮球 (1.0)</button>
          <button class="preset-btn active" data-r="2.5">🪨 金属块 (2.5)</button>
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">物体重力 G</div><div class="readout-val" id="m8RoG">5.00 N</div></div>
        <div class="readout-box"><div class="readout-lbl">浮力 F浮 = G排</div><div class="readout-val" id="m8RoFb" style="color:var(--primary);">1.20 N</div></div>
        <div class="readout-box"><div class="readout-lbl" id="m8Ro3Lbl">细线拉力 F示</div><div class="readout-val" id="m8Ro3" style="color:var(--warn);">3.80 N</div></div>
        <div class="readout-box"><div class="readout-lbl">当前状态</div><div class="readout-val" id="m8RoSt" style="color:var(--success);">浸入 60%</div></div>
      </div>
      <div class="insight-banner" id="m8Insight"></div>
    `;
    let mode = 'weigh', rho = 2.5, dep = 60;
    const canvas = el.querySelector('#m8Canvas'), ctx = canvas.getContext('2d');
    const V = 0.0002;

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      const G = rho * 1000 * V * 10;
      const FbMax = 1000 * V * 10;

      let Fb = 0, F3 = 0, stText = '', objTopY = 0, isFloatingSlack = false;
      const bx = 170, by = 120, bw = 210, bh = 210, surfY = 175, objH = 58, objW = 68;

      if (mode === 'weigh') {
        if (rho < 1.0 && dep >= rho * 100) {
          isFloatingSlack = true;
          Fb = G; F3 = 0;
          stText = `自然漂浮（吃水${Math.round(rho * 100)}%，细线松弛）`;
          objTopY = surfY - objH * (1 - rho);
        } else {
          const immFrac = Math.min(1, dep / 100);
          Fb = FbMax * immFrac;
          F3 = Math.max(0, G - Fb);
          stText = dep === 0 ? '空气中悬挂' : (dep < 100 ? `浸入 ${dep}%（细线受拉）` : '完全浸没（继续加深 F浮不变）');
          objTopY = surfY - objH + (dep / 100) * objH + Math.max(0, dep - 100) * 0.7;
        }
      } else {
        if (rho < 1.0) {
          Fb = G; F3 = 0; stText = '漂浮（F浮 = G，V排 < V）';
          objTopY = surfY - objH * (1 - rho);
        } else if (Math.abs(rho - 1.0) < 0.05) {
          Fb = G; F3 = 0; stText = '悬浮（F浮 = G，V排 = V）';
          objTopY = surfY + 45;
        } else {
          Fb = FbMax; F3 = G - Fb; stText = '沉底静止（F浮 + F支 = G）';
          objTopY = by + bh - objH - 4;
        }
      }

      // Beaker + water
      ctx.fillStyle = 'rgba(56,189,248,0.34)'; ctx.fillRect(bx + 2, surfY, bw - 4, by + bh - surfY - 2);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by); ctx.stroke();

      // Overflow spout & catch cup
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx + bw, surfY + 2); ctx.lineTo(bx + bw + 30, surfY + 18); ctx.stroke();
      const cupX = bx + bw + 32, cupY = 235, cupW = 82, cupH = 95;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.5; ctx.strokeRect(cupX, cupY, cupW, cupH);
      const fillH = (Fb / FbMax) * (cupH - 12);
      ctx.fillStyle = 'rgba(56,189,248,0.5)'; ctx.fillRect(cupX + 2, cupY + cupH - fillH - 2, cupW - 4, fillH);
      ctx.fillStyle = '#bae6fd'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('溢水杯接水', cupX + cupW / 2, cupY - 10);
      ctx.fillStyle = '#fde68a'; ctx.fillText('G排=' + Fb.toFixed(2) + 'N', cupX + cupW / 2, cupY + cupH + 18);

      // Object block
      const ox = bx + bw / 2;
      ctx.fillStyle = rho < 1 ? '#d97706' : (Math.abs(rho - 1) < 0.05 ? '#06b6d4' : '#64748b');
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2;
      ctx.fillRect(ox - objW / 2, objTopY, objW, objH); ctx.strokeRect(ox - objW / 2, objTopY, objW, objH);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText('ρ=' + rho.toFixed(1), ox, objTopY + objH / 2 + 4);

      if (mode === 'weigh') {
        ctx.save();
        ctx.strokeStyle = isFloatingSlack ? '#94a3b8' : '#e2e8f0'; ctx.lineWidth = 2;
        if (isFloatingSlack) ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(ox, 20); ctx.lineTo(ox, objTopY); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#38bdf8'; ctx.fillRect(ox - 40, 24, 80, 44); ctx.strokeRect(ox - 40, 24, 80, 44);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('F示=' + F3.toFixed(2) + 'N', ox, 51);
      }

      // Right 3-Force Equilibrium Diagram (G down, F浮 up-left, F示/F支 up-right!)
      const fcx = 630, fcy = 195;
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5;
      ctx.fillRect(522, 34, 218, 302); ctx.strokeRect(522, 34, 218, 302);
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('实时受力平衡图（静止合力=0）', fcx, 58);

      const scaleF = 16; // px per N
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(fcx, fcy, 5, 0, Math.PI * 2); ctx.fill();
      drawVectorArrow(ctx, fcx, fcy, fcx, fcy + Math.min(102, G * scaleF), '#f87171', 'G=' + G.toFixed(2) + 'N', 3);

      const hasF3 = F3 > 0.01;
      const hasFb = Fb > 0.01;
      const fbOffsetX = hasF3 ? -12 : 0;
      const f3OffsetX = hasFb ? 12 : 0;
      if (hasFb) {
        drawVectorArrow(ctx, fcx + fbOffsetX, fcy, fcx + fbOffsetX, fcy - Math.min(102, Fb * scaleF), '#38bdf8', 'F浮=' + Fb.toFixed(2) + 'N', 3, hasF3 ? -26 : 0);
      }
      if (hasF3) {
        const f3Lbl = (mode === 'weigh' ? 'F示=' : 'F支=') + F3.toFixed(2) + 'N';
        const f3Col = mode === 'weigh' ? '#fbbf24' : '#34d399';
        drawVectorArrow(ctx, fcx + f3OffsetX, fcy, fcx + f3OffsetX, fcy - Math.min(102, F3 * scaleF), f3Col, f3Lbl, 3, hasFb ? 26 : 0);
      }

      // Equilibrium equation line at bottom of force box
      ctx.fillStyle = '#34d399'; ctx.font = 'bold 11px sans-serif';
      const eqStr = hasF3
        ? `向上 ${Fb.toFixed(2)}+${F3.toFixed(2)}=${(Fb + F3).toFixed(2)}N = G`
        : `二力平衡：F浮=${Fb.toFixed(2)}N = G`;
      ctx.fillText(eqStr, fcx, 322);

      el.querySelector('#m8RhoVal').textContent = rho.toFixed(1) + ' g/cm³';
      el.querySelector('#m8DepVal').textContent = isFloatingSlack ? `漂浮吃水 ${Math.round(rho * 100)}%` : (dep <= 100 ? (dep + '%') : ('全浸没+' + (dep - 100) + 'cm'));
      el.querySelector('#m8RoG').textContent = G.toFixed(2) + ' N';
      el.querySelector('#m8RoFb').textContent = Fb.toFixed(2) + ' N';
      el.querySelector('#m8Ro3Lbl').textContent = mode === 'weigh' ? '细线拉力 F示' : '杯底支持力 F支';
      el.querySelector('#m8Ro3').textContent = F3.toFixed(2) + ' N';
      el.querySelector('#m8RoSt').textContent = stText;
      el.querySelector('#m8Insight').innerHTML = mode === 'weigh'
        ? (isFloatingSlack
          ? `<strong>⚖️ 称重法物理边界：</strong>仅靠上方细线不能让密度小于水的物体保持完全浸没（已达自然吃水线 ${Math.round(rho * 100)}%，细线松弛 F示=0、F浮=G=${G.toFixed(2)}N）；但在<b>部分浸入且细线仍有拉力时</b>仍可用 F浮 = G - F示 计算，测全浸体积需改用针压法/助沉法。`
          : `<strong>⚖️ 称重法三力平衡：</strong>上方细线拉力 F示 (${F3.toFixed(2)}N) + 向上浮力 F浮 (${Fb.toFixed(2)}N) = 向下重力 G (${G.toFixed(2)}N)，故 F浮 = G - F示 = <b>${Fb.toFixed(2)} N</b> = G排。`)
        : `<strong>🚢 浮沉与三力平衡：</strong>ρ物 &lt; ρ液 漂浮（F浮=G）；ρ物 = ρ液 悬浮（F浮=G，V排=V）；ρ物 &gt; ρ液 沉底静止时受三力平衡（<b>F浮 + F支 = G</b>）。`;
    }

    el.querySelectorAll('[data-m8]').forEach(b => b.onclick = () => {
      mode = b.dataset.m8;
      el.querySelectorAll('[data-m8]').forEach(x => x.classList.toggle('active', x.dataset.m8 === mode));
      el.querySelector('#m8DepthRow').style.display = mode === 'weigh' ? 'grid' : 'none';
      draw();
    });
    el.querySelector('#m8Rho').oninput = e => { rho = parseFloat(e.target.value); draw(); };
    el.querySelector('#m8Dep').oninput = e => { dep = parseInt(e.target.value, 10); draw(); };
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      rho = parseFloat(b.dataset.r); el.querySelector('#m8Rho').value = rho;
      el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('active', parseFloat(x.dataset.r) === rho));
      draw();
    });
    draw();
    return null;
  }

  // ==================== M9: 杠杆竖直挂钩码 + 滑轮组真实连续绕绳 (n=2/3/4 一眼数清) ====================
  function mountM9(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🏗️ M9 杠杆平衡 &amp; 滑轮组真实绕绳（n=2/3/4）实验室</h3>
          <div style="font-size:12px;color:var(--ink-3);">杠杆钩码始终竖直向下悬挂；滑轮组按标准定/动滑轮真实连续绕绳，看图即可数出股数 n</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-m9="lever">杠杆平衡实验</button>
          <button class="mode-btn" data-m9="pulley">滑轮组省力与效率</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m9Canvas" class="lab-canvas" width="760" height="350"></canvas></div>
      <div id="m9LeverCtrl" class="lab-controls">
        <div class="slider-row"><label>左侧力 F₁ / 格 L₁</label><div style="display:flex;gap:8px;"><input id="m9F1" type="range" min="1" max="6" step="1" value="3" /><input id="m9L1" type="range" min="1" max="5" step="1" value="4" /></div><div class="slider-val" id="m9V1">3N × 4格</div></div>
        <div class="slider-row"><label>右侧力 F₂ / 格 L₂</label><div style="display:flex;gap:8px;"><input id="m9F2" type="range" min="1" max="6" step="1" value="4" /><input id="m9L2" type="range" min="1" max="5" step="1" value="3" /></div><div class="slider-val" id="m9V2">4N × 3格</div></div>
      </div>
      <div id="m9PulleyCtrl" class="lab-controls" style="display:none;">
        <div class="slider-row"><label>物重 G物</label><input id="m9Gw" type="range" min="10" max="60" step="5" value="30" /><div class="slider-val" id="m9GwVal">30 N</div></div>
        <div class="slider-row"><label>动滑轮总重 G动</label><input id="m9Gm" type="range" min="2" max="10" step="2" value="6" /><div class="slider-val" id="m9GmVal">6 N</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">标准滑轮组绕法：</span>
          <button class="preset-btn active" data-n="2">n=2（1定1动 · 向下拉）</button>
          <button class="preset-btn" data-n="3">n=3（1定1动 · 向上拉）</button>
          <button class="preset-btn" data-n="4">n=4（2定2动 · 向下拉）</button>
        </div>
      </div>
      <div class="insight-banner" id="m9Insight"></div>
    `;
    let mode = 'lever', F1 = 3, L1 = 4, F2 = 4, L2 = 3, Gw = 30, Gm = 6, n = 2;
    const canvas = el.querySelector('#m9Canvas'), ctx = canvas.getContext('2d');

    function drawPulleyWheel(x, y, r, color) {
      ctx.save();
      ctx.fillStyle = '#1e293b'; ctx.strokeStyle = color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawStrandTag(x, y, txt) {
      ctx.save();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(txt, x, y + 4);
      ctx.restore();
    }

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      if (mode === 'lever') {
        const t1 = F1 * L1, t2 = F2 * L2, diff = t2 - t1;
        const angle = Math.max(-0.22, Math.min(0.22, diff * 0.02));
        const cx = W / 2, cy = 155, unit = 56;

        // Fulcrum stand
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 26, cy + 145); ctx.lineTo(cx + 26, cy + 145); ctx.closePath(); ctx.fill();

        // Tilted beam only
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(angle);
        ctx.strokeStyle = diff === 0 ? '#34d399' : '#38bdf8'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-5.4 * unit, 0); ctx.lineTo(5.4 * unit, 0); ctx.stroke();
        for (let k = -5; k <= 5; k++) {
          ctx.fillStyle = k === 0 ? '#fde047' : '#e2e8f0';
          ctx.beginPath(); ctx.arc(k * unit, 0, k === 0 ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();

        // 钩码与悬线始终保持竖直向下悬挂（在世界坐标系中绘制，不随杠杆歪斜）
        function drawVerticalWeights(gridPos, count, color, lbl) {
          const ax = cx + gridPos * unit * Math.cos(angle);
          const ay = cy + gridPos * unit * Math.sin(angle);
          ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay + 24); ctx.stroke();
          for (let i = 0; i < count; i++) {
            ctx.fillStyle = color; ctx.fillRect(ax - 16, ay + 24 + i * 16, 32, 13);
          }
          ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(lbl, ax, ay - 16);
        }
        drawVerticalWeights(-L1, F1, '#38bdf8', `F₁=${F1}N, L₁=${L1}`);
        drawVerticalWeights(L2, F2, '#f472b6', `F₂=${F2}N, L₂=${L2}`);

        ctx.fillStyle = diff === 0 ? '#34d399' : '#fbbf24'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(diff === 0 ? `✅ 杠杆水平平衡！F₁L₁ = ${t1} = F₂L₂` : (diff < 0 ? `↙ 左侧偏重（水平平衡趋势：${t1} > ${t2}）` : `↘ 右侧偏重（水平平衡趋势：${t2} > ${t1}）`), W / 2, 36);
        el.querySelector('#m9V1').textContent = `${F1}N × ${L1}格`;
        el.querySelector('#m9V2').textContent = `${F2}N × ${L2}格`;
        const ins = el.querySelector('#m9Insight');
        ins.className = 'insight-banner ' + (diff === 0 ? 'success' : 'warn');
        ins.innerHTML = `<strong>🏗️ 杠杆平衡提醒：</strong>钩码受重力始终<b>竖直向下</b>悬挂；本演示比较水平位置的力矩趋势（F₁L₁ 与 F₂L₂），实验中须调至水平平衡以便直接从杠杆刻度读力臂。`;
      } else {
        const Fpull = (Gw + Gm) / n;
        const eta = (Gw / (Gw + Gm)) * 100;

        // Ceiling bar
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(110, 32); ctx.lineTo(350, 32); ctx.stroke();

        // Draw exact continuous non-crossing tangent rope + pulleys for n=2, 3, 4
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.8;
        if (n === 2) {
          // 1定1动：固定端在定滑轮挂钩(196,108)，自由端向下拉(284)
          const mx = 218, my = 204, fx = 262, fy = 86, r = 22;
          // Support brackets
          ctx.save(); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(fx, 32); ctx.lineTo(fx, fy); ctx.moveTo(196, 32); ctx.lineTo(196, 108); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, 250); ctx.stroke(); ctx.restore();
          // Continuous rope
          ctx.beginPath();
          ctx.moveTo(196, 108); ctx.lineTo(196, my);
          ctx.arc(mx, my, r, Math.PI, 0, true);
          ctx.lineTo(240, fy);
          ctx.arc(fx, fy, r, Math.PI, 0, false);
          ctx.lineTo(284, 152);
          ctx.stroke();
          drawPulleyWheel(fx, fy, r, '#38bdf8');
          drawPulleyWheel(mx, my, r, '#fbbf24');
          drawStrandTag(196, 152, '1'); drawStrandTag(240, 152, '2');
          drawVectorArrow(ctx, 284, 150, 284, 212, '#34d399', `F=${Fpull.toFixed(1)}N`, 3, 28);
          // Load box
          ctx.fillStyle = '#3b82f6'; ctx.fillRect(mx - 34, 250, 68, 52);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`G物=${Gw}N`, mx, 280);
          ctx.fillStyle = '#bae6fd'; ctx.font = '11px sans-serif'; ctx.fillText('1定1动 · 固定端在上方挂钩', 230, 328);
        } else if (n === 3) {
          // 1定1动：固定端在动滑轮上挂钩(196,178)，自由端向上拉(284)
          const fx = 218, fy = 86, mx = 262, my = 204, r = 22;
          ctx.save(); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(fx, 32); ctx.lineTo(fx, fy); ctx.stroke();
          // Movable frame connecting hook(196,178), axle(mx,my), load(mx,250)
          ctx.beginPath(); ctx.moveTo(196, 178); ctx.lineTo(mx, 178); ctx.lineTo(mx, 250); ctx.stroke(); ctx.restore();
          // Continuous rope
          ctx.beginPath();
          ctx.moveTo(196, 178); ctx.lineTo(196, fy);
          ctx.arc(fx, fy, r, Math.PI, 0, false);
          ctx.lineTo(240, my);
          ctx.arc(mx, my, r, Math.PI, 0, true);
          ctx.lineTo(284, 125);
          ctx.stroke();
          drawPulleyWheel(fx, fy, r, '#38bdf8');
          drawPulleyWheel(mx, my, r, '#fbbf24');
          drawStrandTag(196, 140, '1'); drawStrandTag(240, 140, '2'); drawStrandTag(284, 140, '3');
          drawVectorArrow(ctx, 284, 125, 284, 62, '#34d399', `F=${Fpull.toFixed(1)}N`, 3, 28);
          ctx.fillStyle = '#3b82f6'; ctx.fillRect(mx - 34, 250, 68, 52);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`G物=${Gw}N`, mx, 280);
          ctx.fillStyle = '#bae6fd'; ctx.font = '11px sans-serif'; ctx.fillText('1定1动 · 固定端在动滑轮架', 238, 328);
        } else {
          // n=4: 2定2动，固定端在上方定滑轮架(164,104)，4段完全竖直无交叉承重绳，自由端向下拉(308)
          const r = 18, fy = 86, my = 204;
          const m1x = 182, f1x = 218, m2x = 254, f2x = 290;
          ctx.save(); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(164, 32); ctx.lineTo(164, 104); ctx.moveTo(f1x, 32); ctx.lineTo(f1x, fy); ctx.moveTo(f2x, 32); ctx.lineTo(f2x, fy); ctx.stroke();
          // Movable frame bar joining M1 & M2 and holding load
          ctx.beginPath(); ctx.moveTo(m1x, my); ctx.lineTo(m1x, 236); ctx.lineTo(m2x, 236); ctx.lineTo(m2x, my); ctx.moveTo((m1x + m2x) / 2, 236); ctx.lineTo((m1x + m2x) / 2, 254); ctx.stroke(); ctx.restore();
          // Continuous tangent rope
          ctx.beginPath();
          ctx.moveTo(164, 104); ctx.lineTo(164, my);
          ctx.arc(m1x, my, r, Math.PI, 0, true);
          ctx.lineTo(200, fy);
          ctx.arc(f1x, fy, r, Math.PI, 0, false);
          ctx.lineTo(236, my);
          ctx.arc(m2x, my, r, Math.PI, 0, true);
          ctx.lineTo(272, fy);
          ctx.arc(f2x, fy, r, Math.PI, 0, false);
          ctx.lineTo(308, 152);
          ctx.stroke();
          drawPulleyWheel(f1x, fy, r, '#38bdf8'); drawPulleyWheel(f2x, fy, r, '#38bdf8');
          drawPulleyWheel(m1x, my, r, '#fbbf24'); drawPulleyWheel(m2x, my, r, '#fbbf24');
          drawStrandTag(164, 150, '1'); drawStrandTag(200, 150, '2'); drawStrandTag(236, 150, '3'); drawStrandTag(272, 150, '4');
          drawVectorArrow(ctx, 308, 150, 308, 212, '#34d399', `F=${Fpull.toFixed(1)}N`, 3, 24);
          const lx = (m1x + m2x) / 2;
          ctx.fillStyle = '#3b82f6'; ctx.fillRect(lx - 34, 254, 68, 48);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`G物=${Gw}N`, lx, 282);
          ctx.fillStyle = '#bae6fd'; ctx.font = '11px sans-serif'; ctx.fillText('2定2动 · 看图直接数出 4 段承重绳', 235, 328);
        }

        // Right formula readout board
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(398, 44, 336, 264);
        ctx.textAlign = 'left'; ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`滑轮组实时计算（有效承重绳 n = ${n} 段）`, 418, 82);
        ctx.fillStyle = '#f8fafc'; ctx.font = '13px sans-serif';
        ctx.fillText(`• 拉力 F = (G物 + G动) / n = ${Fpull.toFixed(1)} N`, 418, 124);
        ctx.fillText(`• 距离与速度：s = ${n}h，v绳 = ${n}v物`, 418, 160);
        ctx.fillStyle = '#34d399'; ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`• 机械效率 η = G物/(G物+G动) = ${eta.toFixed(1)}%`, 418, 204);
        ctx.fillStyle = '#cbd5e1'; ctx.font = '12px sans-serif';
        ctx.fillText('前提：竖直匀速提升，忽略绳重与轴处摩擦。', 418, 246);
        ctx.fillText('数 n 方法：只数直接承担动滑轮与重物的绳段！', 418, 274);

        el.querySelector('#m9GwVal').textContent = Gw + ' N';
        el.querySelector('#m9GmVal').textContent = Gm + ' N';
        el.querySelector('#m9Insight').className = 'insight-banner success';
        el.querySelector('#m9Insight').innerHTML = `<strong>⚙️ 滑轮组数股数与效率：</strong>图中标注 ①–${n} 为承担动滑轮与物体的有效绳段数 n=${n}；竖直匀速且不计绳重与摩擦时，<b>η = G物 / (G物 + G动) = ${eta.toFixed(1)}%</b>。`;
      }
    }

    el.querySelectorAll('[data-m9]').forEach(b => b.onclick = () => {
      mode = b.dataset.m9;
      el.querySelectorAll('[data-m9]').forEach(x => x.classList.toggle('active', x.dataset.m9 === mode));
      el.querySelector('#m9LeverCtrl').style.display = mode === 'lever' ? 'flex' : 'none';
      el.querySelector('#m9PulleyCtrl').style.display = mode === 'pulley' ? 'flex' : 'none';
      draw();
    });
    el.querySelector('#m9F1').oninput = e => { F1 = +e.target.value; draw(); };
    el.querySelector('#m9L1').oninput = e => { L1 = +e.target.value; draw(); };
    el.querySelector('#m9F2').oninput = e => { F2 = +e.target.value; draw(); };
    el.querySelector('#m9L2').oninput = e => { L2 = +e.target.value; draw(); };
    el.querySelector('#m9Gw').oninput = e => { Gw = +e.target.value; draw(); };
    el.querySelector('#m9Gm').oninput = e => { Gm = +e.target.value; draw(); };
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
      n = +b.dataset.n; el.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('active', +x.dataset.n === n)); draw();
    });
    draw();
    return null;
  }

  // ==================== M10: 四冲程内燃机（明确点火时机） + 比热容（零吸热严谨措辞） ====================
  function mountM10(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🔥 M10 单缸四冲程汽油机 &amp; 水/沙比热容升温对比</h3>
          <div style="font-size:12px;color:var(--ink-3);">标明压缩冲程末/做功冲程初火花塞点火时机；对比等质量水与沙吸热升温差异</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-m10="engine">四冲程汽油机</button>
          <button class="mode-btn" data-m10="heat">水 vs 沙比热容</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m10Canvas" class="lab-canvas" width="760" height="350"></canvas></div>
      <div id="m10EngCtrl" class="lab-controls">
        <div class="preset-row">
          <button class="preset-btn active" data-st="0">1. 吸气冲程</button>
          <button class="preset-btn" data-st="1">2. 压缩冲程（末期点火）</button>
          <button class="preset-btn" data-st="2">3. 做功冲程（初期燃爆）</button>
          <button class="preset-btn" data-st="3">4. 排气冲程</button>
          <button class="btn btn-primary btn-sm" id="m10AutoBtn" style="margin-left:auto;">▶ 自动循环演示</button>
        </div>
      </div>
      <div id="m10HeatCtrl" class="lab-controls" style="display:none;">
        <div class="slider-row"><label>相同吸热量 Q</label><input id="m10Q" type="range" min="0" max="42000" step="2100" value="21000" /><div class="slider-val" id="m10QVal">21.0 kJ</div></div>
      </div>
      <div class="insight-banner" id="m10Insight"></div>
    `;
    let mode = 'engine', stroke = 0, auto = false, timer = null, Q = 21000;
    const canvas = el.querySelector('#m10Canvas'), ctx = canvas.getContext('2d');
    const STROKES = [
      { name: '吸气冲程', inOpen: true, exOpen: false, dir: '↓ 向下', spark: false, gas: 'rgba(56,189,248,0.28)', sparkNote: '火花塞未点火', energy: '吸入汽油与空气混合物（靠飞轮惯性）' },
      { name: '压缩冲程', inOpen: false, exOpen: false, dir: '↑ 向上', spark: false, gas: 'rgba(251,191,36,0.34)', sparkNote: '⚡ 压缩冲程末期火花塞开始点火', energy: '机械能 → 内能（气体温度升高、压强增大）' },
      { name: '做功冲程', inOpen: false, exOpen: false, dir: '↓ 向下', spark: true, gas: 'rgba(239,68,68,0.48)', sparkNote: '⚡ 压缩末/做功初火花塞点火引燃混合气', energy: '内能 → 机械能（对外提供动力的冲程）' },
      { name: '排气冲程', inOpen: false, exOpen: true, dir: '↑ 向上', spark: false, gas: 'rgba(148,163,184,0.35)', sparkNote: '火花塞未点火', energy: '排出高温废气（靠飞轮惯性完成）' }
    ];

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      if (mode === 'engine') {
        const s = STROKES[stroke], cx = 230, cylX = 155, cylW = 150, cylTop = 68, cylBot = 285;
        const pY = (stroke === 0 || stroke === 2) ? 215 : 135;
        ctx.fillStyle = s.gas; ctx.fillRect(cylX + 4, cylTop + 4, cylW - 8, pY - cylTop - 4);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5; ctx.strokeRect(cylX, cylTop, cylW, cylBot - cylTop);

        ctx.strokeStyle = s.inOpen ? '#34d399' : '#64748b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cylX + 35, 36); ctx.lineTo(cylX + 35, s.inOpen ? 86 : 68); ctx.stroke();
        ctx.strokeStyle = s.exOpen ? '#f97316' : '#64748b';
        ctx.beginPath(); ctx.moveTo(cylX + cylW - 35, 36); ctx.lineTo(cylX + cylW - 35, s.exOpen ? 86 : 68); ctx.stroke();

        ctx.fillStyle = (s.spark || stroke === 1) ? '#fde047' : '#cbd5e1';
        ctx.fillRect(cx - 5, 44, 10, 26);
        if (s.spark) { ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚡', cx, 96); }

        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(cylX + 6, pY, cylW - 12, 34);
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(cx, pY + 34); ctx.lineTo(cx, 315); ctx.stroke();
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('活塞 ' + s.dir, cx, pY + 22);

        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(358, 48, 372, 254);
        ctx.textAlign = 'left'; ctx.fillStyle = '#fde047'; ctx.font = 'bold 19px sans-serif';
        ctx.fillText(`第 ${stroke + 1} 步：${s.name}`, 380, 88);
        ctx.fillStyle = '#e2e8f0'; ctx.font = '13px sans-serif';
        ctx.fillText(`• 进气门：${s.inOpen ? '🟢 打开' : '⚫ 关闭'}   排气门：${s.exOpen ? '🟠 打开' : '⚫ 关闭'}`, 380, 128);
        ctx.fillText(`• 活塞运动：${s.dir}`, 380, 160);
        ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`• 点火时机：${s.sparkNote}`, 380, 192);
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`• 能量/功能：${s.energy}`, 380, 226);
        ctx.fillStyle = '#94a3b8'; ctx.font = '12px sans-serif';
        ctx.fillText('单缸四冲程：1循环 = 4冲程 = 飞轮2圈 = 做功1次', 380, 272);

        el.querySelector('#m10Insight').innerHTML = `<strong>🔥 单缸四冲程内燃机规律：</strong>火花塞在<b>压缩冲程末/做功冲程初</b>点火引燃燃料；若飞轮转速 1800 r/min（30 r/s），则每秒完成 15 个工作循环、对外做功 15 次。`;
      } else {
        const m = 0.5, dTw = Q / (4200 * m), dTs = Q / (920 * m);
        const Tw = 20 + dTw, Ts = 20 + dTs;
        function drawBeaker(x, name, cStr, temp, color) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x, 45, 290, 265);
          ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(`${name}（m=0.5kg, c=${cStr}）`, x + 145, 78);
          const bh = Math.min(145, ((temp - 20) / 100) * 145);
          ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 125, 100, 40, 155);
          ctx.fillStyle = color; ctx.fillRect(x + 129, 250 - bh, 32, bh + 4);
          ctx.fillStyle = '#fde047'; ctx.font = 'bold 19px sans-serif';
          ctx.fillText(`${temp.toFixed(1)} ℃ (+${(temp - 20).toFixed(1)}℃)`, x + 145, 288);
        }
        drawBeaker(65, '💧 水', '4.2×10³', Tw, '#38bdf8');
        drawBeaker(405, '🏖️ 干沙子', '0.92×10³', Ts, '#f97316');
        el.querySelector('#m10QVal').textContent = (Q / 1000).toFixed(1) + ' kJ';
        el.querySelector('#m10Insight').innerHTML = Q === 0
          ? `<strong>🌊 比热容对比（尚未加热）：</strong>当前吸收热量 Q = 0.0 kJ，水与干沙子均处于初始温度 <b>20.0℃</b>，温度未变。拖动滑块开始加热，观察两者升温差异！`
          : `<strong>🌊 比热容对比（Q = ${(Q / 1000).toFixed(1)} kJ）：</strong>等质量水与沙吸收相同热量，水的比热容约为干沙子的 4.5 倍，水温升高 <b>+${dTw.toFixed(1)}℃</b>，干沙子升高 <b>+${dTs.toFixed(1)}℃</b>（同条件升温更明显）。`;
      }
    }

    el.querySelectorAll('[data-m10]').forEach(b => b.onclick = () => {
      mode = b.dataset.m10; auto = false; if (timer) clearInterval(timer);
      el.querySelectorAll('[data-m10]').forEach(x => x.classList.toggle('active', x.dataset.m10 === mode));
      el.querySelector('#m10EngCtrl').style.display = mode === 'engine' ? 'flex' : 'none';
      el.querySelector('#m10HeatCtrl').style.display = mode === 'heat' ? 'flex' : 'none';
      draw();
    });
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => {
      stroke = +b.dataset.st;
      el.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('active', +x.dataset.st === stroke));
      draw();
    });
    el.querySelector('#m10AutoBtn').onclick = () => {
      auto = !auto;
      el.querySelector('#m10AutoBtn').textContent = auto ? '⏸ 暂停循环' : '▶ 自动循环演示';
      if (auto) {
        timer = setInterval(() => {
          stroke = (stroke + 1) % 4;
          el.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('active', +x.dataset.st === stroke));
          draw();
        }, 1200);
      } else if (timer) { clearInterval(timer); timer = null; }
    };
    el.querySelector('#m10Q').oninput = e => { Q = +e.target.value; draw(); };
    draw();
    return () => { if (timer) clearInterval(timer); };
  }

  // ==================== M11: 串联电路故障侦探（盲盒同步隐藏电流粒子，揭晓后再显示） ====================
  function mountM11(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">⚡ M11 串联电路故障侦探实验室（电源 U = 6V，R₁ = R₂ = 10Ω）</h3>
          <div style="font-size:12px;color:var(--ink-3);">电压表 V 并联测 L₁ 两端 · 盲盒模式隐藏电流粒子与故障标记，揭晓后再呈现真实路径</div>
        </div>
        <button class="btn btn-warn btn-sm" id="m11MysBtn">🕵️ 随机盲盒故障挑战</button>
      </div>
      <div class="canvas-box"><canvas id="m11Canvas" class="lab-canvas" width="760" height="390"></canvas></div>
      <div class="lab-controls">
        <div id="m11NormBar">
          <div class="fault-btn-grid">
            <button class="fault-btn active" data-f="normal">✅ 正常通路</button>
            <button class="fault-btn fault-danger" data-f="l1_open">🔴 L₁ 断路</button>
            <button class="fault-btn fault-danger" data-f="l1_short">🟠 L₁ 短路</button>
            <button class="fault-btn fault-danger" data-f="l2_open">🔴 L₂ 断路</button>
            <button class="fault-btn fault-danger" data-f="l2_short">🟠 L₂ 短路</button>
          </div>
        </div>
        <div id="m11MysBar" style="display:none;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <span class="pill pill-warn">🕵️ 盲盒侦探模式：已隐藏电流粒子与故障点，请凭电表读数与灯亮灭判断！</span>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-outline btn-sm" id="m11RevealBtn">👁️ 揭晓答案</button>
              <button class="btn btn-outline btn-sm" id="m11ExitMys">退出盲盒</button>
            </div>
          </div>
          <div class="fault-btn-grid">
            <button class="fault-btn" data-g="l1_open">猜：L₁ 断路</button>
            <button class="fault-btn" data-g="l1_short">猜：L₁ 短路</button>
            <button class="fault-btn" data-g="l2_open">猜：L₂ 断路</button>
            <button class="fault-btn" data-g="l2_short">猜：L₂ 短路</button>
            <button class="fault-btn" id="m11NextMys">🎲 换一题</button>
          </div>
          <div id="m11MysFb" style="margin-top:8px;font-size:13px;font-weight:700;"></div>
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">电流表 A (0~0.6A)</div><div class="readout-val" id="m11RoA">0.30 A</div></div>
        <div class="readout-box"><div class="readout-lbl">电压表 V (测L₁)</div><div class="readout-val" id="m11RoV">3.0 V</div></div>
        <div class="readout-box"><div class="readout-lbl">灯泡 L₁ 状态</div><div class="readout-val" id="m11RoL1">正常发光</div></div>
        <div class="readout-box"><div class="readout-lbl">灯泡 L₂ 状态</div><div class="readout-val" id="m11RoL2">正常发光</div></div>
      </div>
      <div class="insight-banner" id="m11Insight"></div>
    `;
    let st = 'normal', mystery = null, mysteryRevealed = false, flowPhase = 0, raf = null;
    const canvas = el.querySelector('#m11Canvas'), ctx = canvas.getContext('2d');

    function drawBulb(x, y, name, glowLevel, isBroken, hideHint) {
      ctx.save();
      if (glowLevel > 0) {
        const glowR = glowLevel === 2 ? 56 : 36;
        const g = ctx.createRadialGradient(x, y, 4, x, y, glowR);
        g.addColorStop(0, glowLevel === 2 ? 'rgba(254,240,138,0.95)' : 'rgba(251,191,36,0.75)');
        g.addColorStop(0.5, glowLevel === 2 ? 'rgba(250,204,21,0.45)' : 'rgba(245,158,11,0.22)');
        g.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, glowR, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = glowLevel === 2 ? '#fef08a' : (glowLevel === 1 ? '#fde68a' : '#1e293b');
      ctx.strokeStyle = glowLevel > 0 ? '#f59e0b' : '#94a3b8'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = glowLevel > 0 ? '#b45309' : '#64748b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 11, y - 11); ctx.lineTo(x + 11, y + 11); ctx.moveTo(x + 11, y - 11); ctx.lineTo(x - 11, y + 11); ctx.stroke();
      if (isBroken && !hideHint) {
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 16, y); ctx.stroke();
        ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✖ 断路点', x, y - 30);
      }
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(name, x, y + 38);
      ctx.restore();
    }

    function updateReadouts() {
      const info = CIRCUIT_STATES[st];
      const hiding = !!mystery && !mysteryRevealed;
      el.querySelector('#m11RoA').textContent = info.amp.toFixed(2) + ' A';
      el.querySelector('#m11RoV').textContent = info.volt.toFixed(1) + ' V';
      el.querySelector('#m11RoL1').textContent = hiding ? (info.l1Glow === 0 ? '熄灭' : (info.l1Glow === 2 ? '更亮！' : '发光')) : info.l1;
      el.querySelector('#m11RoL2').textContent = hiding ? (info.l2Glow === 0 ? '熄灭' : (info.l2Glow === 2 ? '更亮！' : '发光')) : info.l2;
      const ins = el.querySelector('#m11Insight');
      ins.className = 'insight-banner ' + (hiding ? 'warn' : info.tone);
      ins.innerHTML = hiding
        ? '<strong>🕵️ 盲盒侦探进行中：</strong>已同步隐藏电流粒子与故障点！请仅凭电表指针示数与灯泡亮灭推理故障，猜对或点击「揭晓答案」后展示真实电流路径。'
        : `<strong>⚡ 当前断案（${info.name}）：</strong>${info.rule}<br/><span style="color:var(--ink-2);">⚠️ <b>严谨前提：</b>${info.tip}</span>`;
    }

    function draw() {
      const W = canvas.width, H = canvas.height, info = CIRCUIT_STATES[st];
      const hideHint = !!mystery && !mysteryRevealed;
      clearLabBg(ctx, W, H, false);
      const leftX = 110, rightX = 650, topY = 145, botY = 310, l1X = 275, l2X = 505, vY = 58;
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(leftX, botY); ctx.lineTo(leftX, topY); ctx.lineTo(rightX, topY); ctx.lineTo(rightX, botY); ctx.lineTo(leftX, botY); ctx.stroke();

      const n1 = l1X - 75, n2 = l1X + 75;
      ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(n1, topY); ctx.lineTo(n1, vY); ctx.lineTo(n2, vY); ctx.lineTo(n2, topY); ctx.stroke();
      [n1, n2].forEach(nx => { ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.arc(nx, topY, 5, 0, Math.PI * 2); ctx.fill(); });

      if (!hideHint && (st === 'l1_short' || st === 'l2_short')) {
        const sx = st === 'l1_short' ? l1X : l2X;
        ctx.save(); ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3.5; ctx.setLineDash([7, 4]);
        ctx.beginPath(); ctx.moveTo(sx - 48, topY); ctx.lineTo(sx - 48, topY + 52); ctx.lineTo(sx + 48, topY + 52); ctx.lineTo(sx + 48, topY); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = '#fdba74'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('⚡ 短路旁路导线', sx, topY + 68); ctx.restore();
      }

      // 盲盒未揭晓时同步隐藏电流粒子，防止提前剧透！
      if (!hideHint && info.flowSpeed > 0) {
        let pathPts = [[leftX, botY], [leftX, topY], [rightX, topY], [rightX, botY], [leftX, botY]];
        if (st === 'l1_short' || st === 'l2_short') {
          const sx = st === 'l1_short' ? l1X : l2X;
          pathPts = [[leftX, botY], [leftX, topY], [sx - 48, topY], [sx - 48, topY + 52], [sx + 48, topY + 52], [sx + 48, topY], [rightX, topY], [rightX, botY], [leftX, botY]];
        }
        let totalLen = 0; const segs = [];
        for (let i = 0; i < pathPts.length - 1; i++) {
          const len = Math.hypot(pathPts[i + 1][0] - pathPts[i][0], pathPts[i + 1][1] - pathPts[i][1]);
          segs.push({ p1: pathPts[i], p2: pathPts[i + 1], len, start: totalLen }); totalLen += len;
        }
        ctx.fillStyle = info.flowSpeed > 2 ? '#fde047' : '#38bdf8';
        for (let k = 0; k < 26; k++) {
          const d = ((k / 26) * totalLen + flowPhase) % totalLen;
          for (const sg of segs) {
            if (d >= sg.start && d <= sg.start + sg.len) {
              const r = (d - sg.start) / sg.len;
              ctx.beginPath(); ctx.arc(sg.p1[0] + (sg.p2[0] - sg.p1[0]) * r, sg.p1[1] + (sg.p2[1] - sg.p1[1]) * r, 4, 0, Math.PI * 2); ctx.fill(); break;
            }
          }
        }
      }

      const pwrX = 275; ctx.fillStyle = '#0b1220'; ctx.fillRect(pwrX - 24, botY - 22, 48, 44);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pwrX - 10, botY - 22); ctx.lineTo(pwrX - 10, botY + 22); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(pwrX + 10, botY - 12); ctx.lineTo(pwrX + 10, botY + 12); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('电源 U = 6V', pwrX, botY + 42);

      const swX = 505; ctx.fillStyle = '#0b1220'; ctx.fillRect(swX - 24, botY - 14, 48, 28);
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(swX - 20, botY); ctx.lineTo(swX + 20, botY); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.fillText('开关 S (闭合)', swX, botY + 34);

      drawAnalogMeter(ctx, leftX, 228, 34, 'A', info.amp, 0.6, 'A', '#38bdf8', 2);
      drawAnalogMeter(ctx, l1X, vY, 34, 'V', info.volt, 6.0, 'V', '#a78bfa', 1);
      drawBulb(l1X, topY, 'L₁ (10Ω)', info.l1Glow, st === 'l1_open', hideHint);
      drawBulb(l2X, topY, 'L₂ (10Ω)', info.l2Glow, st === 'l2_open', hideHint);
    }

    function startMys() {
      const pool = ['l1_open', 'l1_short', 'l2_open', 'l2_short'];
      mystery = pool[Math.floor(Math.random() * pool.length)];
      mysteryRevealed = false;
      st = mystery;
      el.querySelector('#m11NormBar').style.display = 'none';
      el.querySelector('#m11MysBar').style.display = 'block';
      el.querySelector('#m11MysFb').textContent = '提示：先看电流表定「断/短」，再看电压表定「L₁/L₂」！';
      el.querySelector('#m11MysFb').style.color = 'var(--ink-2)';
      updateReadouts();
    }

    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
      mystery = null; mysteryRevealed = false; st = b.dataset.f;
      el.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('active', x.dataset.f === st));
      updateReadouts();
    });
    el.querySelector('#m11MysBtn').onclick = startMys;
    el.querySelector('#m11NextMys').onclick = startMys;
    el.querySelector('#m11RevealBtn').onclick = () => {
      if (!mystery) return;
      mysteryRevealed = true;
      const fb = el.querySelector('#m11MysFb');
      fb.style.color = 'var(--primary)';
      fb.textContent = '👁️ 已揭晓：本题故障为【' + CIRCUIT_STATES[mystery].name + '】，上方画布现已显示真实电流路径。';
      updateReadouts();
    };
    el.querySelector('#m11ExitMys').onclick = () => {
      mystery = null; mysteryRevealed = false; st = 'normal';
      el.querySelector('#m11NormBar').style.display = 'block';
      el.querySelector('#m11MysBar').style.display = 'none';
      el.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('active', x.dataset.f === 'normal'));
      updateReadouts();
    };
    el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      if (!mystery || !CIRCUIT_STATES[mystery]) return;
      const fb = el.querySelector('#m11MysFb');
      if (b.dataset.g === mystery) {
        mysteryRevealed = true;
        fb.style.color = 'var(--success)';
        fb.textContent = '🎉 断案准确！正是【' + CIRCUIT_STATES[mystery].name + '】，上方已揭晓真实电流路径！';
        updateReadouts();
      } else {
        fb.style.color = 'var(--danger)';
        fb.textContent = '❌ 再看表盘：A=' + CIRCUIT_STATES[mystery].amp.toFixed(2) + 'A，V=' + CIRCUIT_STATES[mystery].volt.toFixed(1) + 'V！';
      }
    });
    updateReadouts();
    function tick() { flowPhase += CIRCUIT_STATES[st].flowSpeed; draw(); raf = requestAnimationFrame(tick); }
    raf = requestAnimationFrame(tick);
    return () => { if (raf) cancelAnimationFrame(raf); };
  }

  // ==================== M12: 欧姆定律滑动变阻器（补全标准电路线 + 等压交点 + 两位小数无舍入误差） ====================
  function mountM12(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🎛️ M12 欧姆定律 · 滑动变阻器动态电路与双 U-I 图像</h3>
          <div style="font-size:12px;color:var(--ink-3);">标准串联电路（U = 6.00V，R₁ = 10Ω，R₂ = 0–30Ω）· 电压保留 2 位小数，U₁ + U₂ 恒为 6.00V</div>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m12Canvas" class="lab-canvas" width="760" height="360"></canvas></div>
      <div class="lab-controls">
        <div class="slider-row"><label>滑动变阻器 R₂</label><input id="m12R2" type="range" min="0" max="30" step="1" value="10" /><div class="slider-val" id="m12R2Val">10 Ω</div></div>
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">快捷滑片位置：</span>
          <button class="preset-btn" data-r2="0">最左端 (0Ω 最大电流)</button>
          <button class="preset-btn active" data-r2="10">等压交点 (10Ω，全程1/3处)</button>
          <button class="preset-btn" data-r2="15">滑片中点 (15Ω)</button>
          <button class="preset-btn" data-r2="30">最右端 (30Ω 最小电流)</button>
        </div>
      </div>
      <div class="readout-grid">
        <div class="readout-box"><div class="readout-lbl">总电阻 R总</div><div class="readout-val" id="m12RoRt">20 Ω</div></div>
        <div class="readout-box"><div class="readout-lbl">电流表 I = U/R总</div><div class="readout-val" id="m12RoI" style="color:var(--primary);">0.30 A</div></div>
        <div class="readout-box"><div class="readout-lbl">V₁ (测定值 R₁)</div><div class="readout-val" id="m12RoU1" style="color:var(--success);">3.00 V</div></div>
        <div class="readout-box"><div class="readout-lbl">V₂ (测变阻器 R₂)</div><div class="readout-val" id="m12RoU2" style="color:var(--warn);">3.00 V</div></div>
      </div>
      <div class="insight-banner" id="m12Insight"></div>
    `;
    let r2 = 10;
    const U = 6.0, r1 = 10;
    const canvas = el.querySelector('#m12Canvas'), ctx = canvas.getContext('2d');

    function syncPresetHighlight() {
      el.querySelectorAll('[data-r2]').forEach(x => x.classList.toggle('active', +x.dataset.r2 === r2));
    }

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      const rt = r1 + r2, I = U / rt;
      const u1 = +(I * r1).toFixed(2);
      const u2 = +(U - u1).toFixed(2); // 严格保证 U1 + U2 === 6.00 V

      // Left: Complete Standard Circuit Schematic
      const lx = 58, rx = 385, topY = 148, botY = 296;
      // Main loop wires (left -> R1 -> R2 left terminal -> wiper P -> right -> bottom -> left)
      const r1L = 96, r1R = 172, r2L = 224, r2R = 344;
      const px = r2L + (r2 / 30) * (r2R - r2L);

      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      // Left wire, bottom wire, right wire up to wiper rail
      ctx.beginPath();
      ctx.moveTo(lx, botY); ctx.lineTo(lx, topY); ctx.lineTo(r1L, topY);
      ctx.moveTo(r1R, topY); ctx.lineTo(r2L, topY);
      // Wiper tap from P up slightly then to right wire
      ctx.moveTo(px, topY - 18); ctx.lineTo(px, topY - 30); ctx.lineTo(rx, topY - 30); ctx.lineTo(rx, botY); ctx.lineTo(lx, botY);
      ctx.stroke();

      // V1 parallel branch across R1 (nodes at r1L-12 and r1R+12)
      const v1L = r1L - 12, v1R = r1R + 12, vY = 58;
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(v1L, topY); ctx.lineTo(v1L, vY); ctx.lineTo(v1R, vY); ctx.lineTo(v1R, topY); ctx.stroke();
      [v1L, v1R].forEach(nx => { ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(nx, topY, 4, 0, Math.PI * 2); ctx.fill(); });

      // V2 parallel branch across active R2 (nodes at r2L-10 and rx on top-right)
      const v2L = r2L - 10, v2R = rx - 18;
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(v2L, topY); ctx.lineTo(v2L, vY); ctx.lineTo(v2R, vY); ctx.lineTo(v2R, topY - 30); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(v2L, topY, 4, 0, Math.PI * 2); ctx.arc(v2R, topY - 30, 4, 0, Math.PI * 2); ctx.fill();

      // R1 resistor box
      ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.5;
      ctx.fillRect(r1L, topY - 16, r1R - r1L, 32); ctx.strokeRect(r1L, topY - 16, r1R - r1L, 32);
      ctx.fillStyle = '#34d399'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('R₁=10Ω', (r1L + r1R) / 2, topY + 4);

      // R2 rheostat box (active left part highlighted, unused right part dimmed)
      ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
      ctx.fillRect(r2L, topY - 16, r2R - r2L, 32); ctx.strokeRect(r2L, topY - 16, r2R - r2L, 32);
      if (px > r2L) {
        ctx.fillStyle = 'rgba(251,191,36,0.38)'; ctx.fillRect(r2L, topY - 16, px - r2L, 32);
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(px, topY - 16); ctx.lineTo(px - 6, topY - 26); ctx.lineTo(px + 6, topY - 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`R₂接入=${r2}Ω`, (r2L + r2R) / 2, topY + 30);

      // Standard DC Power Supply (bottom left-center) + Switch S (bottom right-center)
      const pwrX = 165;
      ctx.fillStyle = '#0b1220'; ctx.fillRect(pwrX - 20, botY - 18, 40, 36);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pwrX - 8, botY - 18); ctx.lineTo(pwrX - 8, botY + 18); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(pwrX + 8, botY - 10); ctx.lineTo(pwrX + 8, botY + 10); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('电源 6.00V', pwrX, botY + 34);
      ctx.fillStyle = '#fca5a5'; ctx.fillText('+', pwrX - 18, botY - 8); ctx.fillStyle = '#cbd5e1'; ctx.fillText('-', pwrX + 18, botY - 8);

      const swX = 300;
      ctx.fillStyle = '#0b1220'; ctx.fillRect(swX - 20, botY - 10, 40, 20);
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(swX - 16, botY); ctx.lineTo(swX + 16, botY); ctx.stroke();
      ctx.fillStyle = '#cbd5e1'; ctx.fillText('开关 S', swX, botY + 30);

      // Meters (2 decimal places for voltages!)
      drawAnalogMeter(ctx, lx, 224, 28, 'A', I, 0.6, 'A', '#38bdf8', 2);
      drawAnalogMeter(ctx, (v1L + v1R) / 2, vY, 27, 'V₁', u1, 6.0, 'V', '#34d399', 2);
      drawAnalogMeter(ctx, (v2L + v2R) / 2, vY, 27, 'V₂', u2, 6.0, 'V', '#fbbf24', 2);

      // Right: Dual U-I Graph
      const ox = 452, oy = 305, gw = 274, gh = 235;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ox, oy - gh); ctx.lineTo(ox, oy); ctx.lineTo(ox + gw, oy); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('双 U-I 图像（交点处 U₁=U₂=3.00V）', ox + 8, oy - gh + 10);
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px sans-serif';
      ctx.fillText('U/V', ox - 30, oy - gh + 8); ctx.fillText('I/A', ox + gw - 18, oy + 18);

      const toX = ii => ox + (ii / 0.65) * gw, toY = uu => oy - (uu / 6.5) * gh;
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(toX(0), toY(0)); ctx.lineTo(toX(0.6), toY(6)); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(toX(0), toY(6)); ctx.lineTo(toX(0.6), toY(0)); ctx.stroke();
      ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(toX(I), toY(u1), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(toX(I), toY(u2), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#34d399'; ctx.fillText('R₁ (U₁随I增)', toX(0.42), toY(5.6));
      ctx.fillStyle = '#fbbf24'; ctx.fillText('R₂ (U₂随I减)', toX(0.04), toY(5.6));

      el.querySelector('#m12R2Val').textContent = r2 + ' Ω';
      el.querySelector('#m12RoRt').textContent = rt + ' Ω';
      el.querySelector('#m12RoI').textContent = I.toFixed(2) + ' A';
      el.querySelector('#m12RoU1').textContent = u1.toFixed(2) + ' V';
      el.querySelector('#m12RoU2').textContent = u2.toFixed(2) + ' V';
      el.querySelector('#m12Insight').innerHTML = `<strong>🎛️ 动态电路规律：</strong>当前滑片接入 R₂=${r2}Ω，总电阻 ${rt}Ω，电流 I=${I.toFixed(2)}A；U₁(${u1.toFixed(2)}V) + U₂(${u2.toFixed(2)}V) 恒等于 <b>6.00V</b>。注意等压交点在 R₂=R₁=10Ω（全程 1/3 处），而非中点 15Ω！`;
    }

    el.querySelector('#m12R2').oninput = e => { r2 = +e.target.value; syncPresetHighlight(); draw(); };
    el.querySelectorAll('[data-r2]').forEach(b => b.onclick = () => {
      r2 = +b.dataset.r2; el.querySelector('#m12R2').value = r2; syncPresetHighlight(); draw();
    });
    draw();
    return null;
  }

  // ==================== M13: 多档位电热器 + 家庭电路试电笔（严谨安全声明） ====================
  function mountM13(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🏠 M13 多档位电热器 &amp; 家庭电路试电笔排查仿真</h3>
          <div style="font-size:12px;color:var(--ink-3);">切换高/中/低温档秒算 P = U²/R；纸面仿真模拟家庭电路零线断路（切勿带电实测！）</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-m13="heater">多档位电热器</button>
          <button class="mode-btn" data-m13="home">家庭电路试电笔仿真</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m13Canvas" class="lab-canvas" width="760" height="350"></canvas></div>
      <div id="m13HeatCtrl" class="lab-controls">
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">切换电热器档位（U=220V, R₁=R₂=44Ω）：</span>
          <button class="preset-btn active" data-gear="low">🟦 低温档（R₁、R₂ 串联）</button>
          <button class="preset-btn" data-gear="mid">🟨 中温档（单接 R₁）</button>
          <button class="preset-btn" data-gear="high">🟥 高温档（R₁、R₂ 并联）</button>
        </div>
      </div>
      <div id="m13HomeCtrl" class="lab-controls" style="display:none;">
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">纸面仿真状态：</span>
          <button class="preset-btn active" data-hs="ok">✅ 接线正常（开关闭合灯亮）</button>
          <button class="preset-btn" data-hs="n_open">🔴 进户零线断路仿真</button>
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;margin-left:8px;">试电笔触碰点：</span>
          <button class="preset-btn active" data-pt="A">点A(火线侧)</button>
          <button class="preset-btn" data-pt="B">点B(灯右零线侧)</button>
          <button class="preset-btn" data-pt="E">三孔上孔(地线)</button>
        </div>
      </div>
      <div class="insight-banner" id="m13Insight"></div>
    `;
    let mode = 'heater', gear = 'low', hs = 'ok', pt = 'A';
    const canvas = el.querySelector('#m13Canvas'), ctx = canvas.getContext('2d');

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      if (mode === 'heater') {
        const cfg = {
          low:  { name: '低温档（串联）', R: 88, P: 550, I: 2.5, glow: '#38bdf8', desc: '总电阻最大 R总 = 44+44 = 88Ω → 功率最小 550W' },
          mid:  { name: '中温档（单电阻）', R: 44, P: 1100, I: 5.0, glow: '#fbbf24', desc: '单接 R₁ = 44Ω → 中等功率 1100W' },
          high: { name: '高温档（并联）', R: 22, P: 2200, I: 10.0, glow: '#ef4444', desc: '总电阻最小 R并 = 22Ω → 功率最大 2200W' }
        }[gear];

        ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(45, 50, 320, 250);
        ctx.fillStyle = cfg.glow; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(cfg.name, 205, 86);

        function drawCoil(y, active, lbl) {
          ctx.strokeStyle = active ? cfg.glow : '#475569'; ctx.lineWidth = active ? 5 : 2.5;
          ctx.beginPath(); ctx.moveTo(95, y);
          for (let i = 0; i < 8; i++) ctx.lineTo(115 + i * 22, y + (i % 2 === 0 ? -14 : 14));
          ctx.lineTo(310, y); ctx.stroke();
          ctx.fillStyle = active ? '#f8fafc' : '#64748b'; ctx.font = '12px sans-serif';
          ctx.fillText(lbl + (active ? '（通电发热）' : '（未接入）'), 205, y + 32);
        }
        drawCoil(148, true, '发热丝 R₁ = 44Ω');
        drawCoil(228, gear !== 'mid', '发热丝 R₂ = 44Ω');

        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(400, 50, 320, 250);
        ctx.textAlign = 'left'; ctx.fillStyle = '#fde047'; ctx.font = 'bold 18px sans-serif';
        ctx.fillText(`电功率 P = U²/R = ${cfg.P} W`, 425, 102);
        ctx.fillStyle = '#e2e8f0'; ctx.font = '14px sans-serif';
        ctx.fillText(`• 等效总电阻 R总 = ${cfg.R} Ω`, 425, 148);
        ctx.fillText(`• 干路总电流 I = ${cfg.I.toFixed(1)} A`, 425, 184);
        ctx.fillText(`• 工作 10min 耗电 W = ${(cfg.P * 600 / 1000).toFixed(0)} kJ`, 425, 220);
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText('口诀：220V 恒压下，总电阻越小功率越大', 425, 266);

        el.querySelector('#m13Insight').innerHTML = `<strong>🔥 多档位电热器规律：</strong>${cfg.desc}。并联总电阻最小 → 高温档；串联总电阻最大 → 低温档。`;
      } else {
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(50, 85); ctx.lineTo(700, 85); ctx.stroke();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3.5;
        if (hs === 'ok') { ctx.beginPath(); ctx.moveTo(50, 145); ctx.lineTo(700, 145); ctx.stroke(); }
        else {
          ctx.beginPath(); ctx.moveTo(50, 145); ctx.lineTo(140, 145); ctx.moveTo(195, 145); ctx.lineTo(700, 145); ctx.stroke();
          ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✖ 零线断路', 168, 136);
        }
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(50, 200); ctx.lineTo(700, 200); ctx.stroke(); ctx.setLineDash([]);

        ctx.textAlign = 'left'; ctx.font = 'bold 12px sans-serif';
        ctx.fillStyle = '#fca5a5'; ctx.fillText('火线 L (220V)', 55, 75);
        ctx.fillStyle = '#bae6fd'; ctx.fillText('零线 N (0V)', 55, 135);
        ctx.fillStyle = '#6ee7b7'; ctx.fillText('地线 E', 55, 192);

        const lx = 340;
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(lx - 50, 85); ctx.lineTo(lx - 50, 275); ctx.lineTo(lx + 50, 275); ctx.lineTo(lx + 50, 145); ctx.stroke();
        ctx.fillStyle = hs === 'ok' ? '#fde047' : '#1e293b'; ctx.strokeStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(lx, 275, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'center'; ctx.fillText(hs === 'ok' ? '灯亮' : '灯不亮', lx, 316);
        ctx.fillStyle = '#fde68a'; ctx.fillText('A', lx - 64, 240); ctx.fillText('B', lx + 64, 240);

        const sx = 570;
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#94a3b8'; ctx.fillRect(sx - 45, 230, 90, 70); ctx.strokeRect(sx - 45, 230, 90, 70);
        ctx.fillStyle = '#f8fafc'; ctx.font = '11px sans-serif';
        ctx.fillText('上:地(E)', sx, 250); ctx.fillText('左:零  右:火', sx, 282);

        const glows = (pt === 'A') || (pt === 'B' && hs === 'n_open');
        const px = pt === 'A' ? lx - 50 : (pt === 'B' ? lx + 50 : sx);
        const py = pt === 'E' ? 235 : 240;
        ctx.fillStyle = glows ? '#ef4444' : '#475569';
        ctx.beginPath(); ctx.arc(px, py - 24, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText(glows ? '🔴 氖管发光！' : '⚫ 氖管不亮', px, py - 44);

        el.querySelector('#m13Insight').innerHTML = hs === 'n_open' && pt === 'B'
          ? '<strong>🚨 纸面仿真分析（零线断路）：</strong>零线断路使正常回路断开，断点负载侧 B 点经完好的灯丝连到火线，对地电压接近 220V，故仿真试电笔测 A、B 均发光而灯不亮。（仅限纸面仿真，切勿在家庭电路带电操作！）'
          : '<strong>🏠 安全用电规范：</strong>开关接在火线与用电器之间，三孔插座遵循「左零右火上接地」；<b>过载和短路是家庭电路电流过大的两种常见原因</b>。（仅限纸面仿真，不布置家庭带电操作）';
      }
    }

    el.querySelectorAll('[data-m13]').forEach(b => b.onclick = () => {
      mode = b.dataset.m13;
      el.querySelectorAll('[data-m13]').forEach(x => x.classList.toggle('active', x.dataset.m13 === mode));
      el.querySelector('#m13HeatCtrl').style.display = mode === 'heater' ? 'flex' : 'none';
      el.querySelector('#m13HomeCtrl').style.display = mode === 'home' ? 'flex' : 'none';
      draw();
    });
    el.querySelectorAll('[data-gear]').forEach(b => b.onclick = () => {
      gear = b.dataset.gear; el.querySelectorAll('[data-gear]').forEach(x => x.classList.toggle('active', x.dataset.gear === gear)); draw();
    });
    el.querySelectorAll('[data-hs]').forEach(b => b.onclick = () => {
      hs = b.dataset.hs; el.querySelectorAll('[data-hs]').forEach(x => x.classList.toggle('active', x.dataset.hs === hs)); draw();
    });
    el.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => {
      pt = b.dataset.pt; el.querySelectorAll('[data-pt]').forEach(x => x.classList.toggle('active', x.dataset.pt === pt)); draw();
    });
    draw();
    return null;
  }

  // ==================== M14: 螺线管磁感线切线对齐 + 电动机/发电机一眼可辨图示 ====================
  function mountM14(el) {
    el.innerHTML = `
      <div class="lab-header">
        <div>
          <h3 style="font-size:16px;font-weight:800;">🧲 M14 通电螺线管安培定则 &amp; 电动机/发电机原理对比</h3>
          <div style="font-size:12px;color:var(--ink-3);">外部磁感线 N→S、内部 S→N，四枚小磁针指向与磁感线切线 100% 一致；双模式图示清晰可辨</div>
        </div>
        <div class="lab-mode-tabs">
          <button class="mode-btn active" data-m14="solenoid">安培定则与磁感线</button>
          <button class="mode-btn" data-m14="motorgen">电动机 vs 发电机</button>
        </div>
      </div>
      <div class="canvas-box"><canvas id="m14Canvas" class="lab-canvas" width="760" height="350"></canvas></div>
      <div id="m14SolCtrl" class="lab-controls">
        <div class="preset-row">
          <span style="font-size:12px;color:var(--ink-3);font-weight:700;align-self:center;">正面线圈电流方向：</span>
          <button class="preset-btn active" data-cur="up">⬆️ 正面向上（左正右负 → 左N右S）</button>
          <button class="preset-btn" data-cur="down">⬇️ 正面向下（左负右正 → 左S右N）</button>
        </div>
      </div>
      <div id="m14MgCtrl" class="lab-controls" style="display:none;">
        <div class="preset-row">
          <button class="preset-btn active" data-mg="motor">⚙️ 电动机（外接直流电源 · 通电受力运动）</button>
          <button class="preset-btn" data-mg="gen">⚡ 发电机（外力转动 + 灵敏电流计 G · 电磁感应）</button>
        </div>
      </div>
      <div class="insight-banner" id="m14Insight"></div>
    `;
    let mode = 'solenoid', curDir = 'up', mg = 'motor', rot = 0, raf = null;
    const canvas = el.querySelector('#m14Canvas'), ctx = canvas.getContext('2d');

    function drawCompass(x, y, angRad) {
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.rotate(angRad);
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(0, -5); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(0, -5); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    function drawSmallTri(x, y, ang, color) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    function draw() {
      const W = canvas.width, H = canvas.height;
      clearLabBg(ctx, W, H, true);
      if (mode === 'solenoid') {
        // 三维右手定则：正面向上 -> 左N右S；正面向下 -> 左S右N
        const leftIsN = curDir === 'up';
        const cx = W / 2, cy = 165, sw = 220, sh = 74;
        const leftFace = cx - sw / 2, rightFace = cx + sw / 2;

        // 1. 中央水平轴线磁感线（保证左右轴线上小磁针切线严格水平！）
        ctx.strokeStyle = 'rgba(56,189,248,0.62)'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(cx - 268, cy); ctx.lineTo(cx + 268, cy); ctx.stroke();
        ctx.setLineDash([]);
        const axisDir = leftIsN ? Math.PI : 0; // leftIsN: 从右端S入、内部向左到左端N、左端外侧向左射出
        drawSmallTri(cx - 172, cy, axisDir, '#38bdf8');
        drawSmallTri(cx + 172, cy, axisDir, '#38bdf8');
        drawSmallTri(cx, cy, axisDir, '#7dd3fc');

        // 2. 上下对称外部闭合磁感线（N极射出，经顶部/底部水平切线弯回S极）
        const extDir = leftIsN ? 0 : Math.PI; // 外部上方/下方切线从 N 指向 S
        [-1, 1].forEach(sign => {
          [98, 134].forEach((archH, idx) => {
            ctx.strokeStyle = idx === 0 ? 'rgba(56,189,248,0.58)' : 'rgba(56,189,248,0.34)';
            ctx.lineWidth = idx === 0 ? 2 : 1.5;
            ctx.beginPath();
            ctx.moveTo(leftFace, cy + sign * 18);
            ctx.bezierCurveTo(leftFace - 78, cy + sign * archH, rightFace + 78, cy + sign * archH, rightFace, cy + sign * 18);
            ctx.stroke();
          });
          // 顶部/底部小磁针处切线箭头
          drawSmallTri(cx - 42, cy + sign * 78, extDir, '#38bdf8');
          drawSmallTri(cx + 42, cy + sign * 78, extDir, '#38bdf8');
        });

        // 螺线管铁芯与正面电流箭头
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.fillRect(leftFace, cy - sh / 2, sw, sh); ctx.strokeRect(leftFace, cy - sh / 2, sw, sh);
        for (let i = 0; i < 7; i++) {
          const wx = leftFace + 18 + i * 30;
          drawArrowMid(ctx, wx, curDir === 'up' ? cy + sh / 2 : cy - sh / 2, wx, curDir === 'up' ? cy - sh / 2 : cy + sh / 2, '#f97316', false, 3.4);
        }

        ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = leftIsN ? '#ef4444' : '#38bdf8'; ctx.fillText(leftIsN ? 'N 极' : 'S 极', leftFace - 28, cy - 22);
        ctx.fillStyle = leftIsN ? '#38bdf8' : '#ef4444'; ctx.fillText(leftIsN ? 'S 极' : 'N 极', rightFace + 28, cy - 22);

        // 4 枚小磁针（严格与所在处磁感线切线一致）
        drawCompass(cx - 225, cy, axisDir);
        drawCompass(cx + 225, cy, axisDir);
        drawCompass(cx, cy - 78, extDir);
        drawCompass(cx, cy + 78, extDir);

        ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText(leftIsN ? '正面向上 → 左 N 右 S（外部 N→S，内部 S→N，红尖为小磁针 N 极）' : '正面向下 → 左 S 右 N（外部 N→S，内部 S→N，红尖为小磁针 N 极）', cx, 330);

        el.querySelector('#m14Insight').innerHTML = `<strong>🧲 安培定则与磁感线切线：</strong>用右手握住螺线管，四指顺着正面电流（${curDir === 'up' ? '向上' : '向下'}），大拇指指 <b>${leftIsN ? '左端 N 极' : '右端 N 极'}</b>。注意左右轴线处磁感线呈水平方向，所有 4 枚小磁针 N 极指向均与该处磁感线切线完全一致！`;
      } else {
        const isMotor = mg === 'motor';
        // 磁极 N (左) 与 S (右) + 内部水平磁感线
        ctx.fillStyle = '#ef4444'; ctx.fillRect(58, 95, 58, 128);
        ctx.fillStyle = '#3b82f6'; ctx.fillRect(352, 95, 58, 128);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('N', 87, 168); ctx.fillText('S', 381, 168);
        // 磁感线 N -> S
        ctx.strokeStyle = 'rgba(56,189,248,0.28)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
        [118, 159, 200].forEach(y => { ctx.beginPath(); ctx.moveTo(118, y); ctx.lineTo(350, y); ctx.stroke(); });
        ctx.setLineDash([]);

        // 旋转线圈
        const ccx = 234, ccy = 159, wProj = Math.max(10, Math.abs(Math.cos(rot)) * 62);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
        ctx.strokeRect(ccx - wProj, ccy - 44, wProj * 2, 88);

        // 线圈引脚下接外部电路（电动机接电源+开关；发电机接灵敏电流计G+外力手摇）
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ccx - 12, ccy + 44); ctx.lineTo(ccx - 12, 292); ctx.lineTo(148, 292);
        ctx.moveTo(ccx + 12, ccy + 44); ctx.lineTo(ccx + 12, 292); ctx.lineTo(320, 292);
        ctx.stroke();

        if (isMotor) {
          // 清晰绘制：直流电源 (+ / -) + 闭合开关 + 线圈电流与安培力方向
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(148, 292); ctx.lineTo(205, 292); ctx.moveTo(260, 292); ctx.lineTo(320, 292); ctx.stroke();
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(212, 274); ctx.lineTo(212, 310); ctx.stroke();
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(228, 282); ctx.lineTo(228, 302); ctx.stroke();
          ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('+ 直流电源 -', 220, 330);
          ctx.fillStyle = '#34d399'; ctx.fillText('开关 S 已闭合', 320, 282);
          // 电流与安培力箭头
          drawVectorArrow(ctx, ccx - wProj, ccy + 24, ccx - wProj, ccy - 24, '#f97316', 'I', 2.5, -12);
          drawVectorArrow(ctx, ccx + wProj, ccy - 24, ccx + wProj, ccy + 24, '#f97316', 'I', 2.5, 12);
          ctx.fillStyle = '#34d399'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('↑ 安培力 F安 驱动旋转', ccx, 74);
        } else {
          // 清晰绘制：无电源 + 外力手摇驱动 + 灵敏电流计 G 指针摆动
          ctx.strokeStyle = '#34d399'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(148, 292); ctx.lineTo(202, 292); ctx.moveTo(266, 292); ctx.lineTo(320, 292); ctx.stroke();
          // Galvanometer G with oscillating needle
          ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(234, 292, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          const deflect = Math.sin(rot) * 0.72;
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(234, 304); ctx.lineTo(234 + Math.sin(deflect) * 22, 304 - Math.cos(deflect) * 22); ctx.stroke();
          ctx.fillStyle = '#34d399'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('G', 234, 286);
          ctx.fillStyle = '#fde68a'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('灵敏电流计（无电源，指针随切割摆动）', 234, 336);
          ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('✋ 外力转动线圈 → 切割磁感线产生感应电流', ccx, 74);
        }

        // Right comparison panel
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(450, 48, 282, 255);
        ctx.fillStyle = isMotor ? '#38bdf8' : '#34d399'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(isMotor ? '⚙️ 电动机原理' : '⚡ 发电机原理', 591, 88);
        ctx.fillStyle = '#e2e8f0'; ctx.font = '13px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(isMotor ? '• 外部器件：接直流电源（通电驱动）' : '• 外部器件：无电源，接灵敏电流计 G', 468, 130);
        ctx.fillText(isMotor ? '• 核心现象：通电导体在磁场中受力' : '• 核心现象：闭合回路切割磁感线', 468, 166);
        ctx.fillText(isMotor ? '• 能量转化：电能 → 机械能' : '• 能量转化：机械能 → 电能', 468, 202);
        ctx.fillStyle = '#94a3b8'; ctx.font = '12px sans-serif';
        ctx.fillText(isMotor ? '• 典型应用：电风扇/电动车/扬声器' : '• 典型应用：动圈式话筒/发电站', 468, 244);

        el.querySelector('#m14Insight').innerHTML = `<strong>⚡ 严谨辨析（看物理现象与能量转化）：</strong><b>电动机</b>是通电导体在磁场中受力运动（电能→机械能，外接电源）；<b>发电机</b>是外力驱动闭合电路部分导体切割磁感线产生感应电流（机械能→电能，灵敏电流计指针偏转）。`;
      }
    }

    function tick() {
      if (mode === 'motorgen') { rot += 0.04; draw(); }
      raf = requestAnimationFrame(tick);
    }
    el.querySelectorAll('[data-m14]').forEach(b => b.onclick = () => {
      mode = b.dataset.m14;
      el.querySelectorAll('[data-m14]').forEach(x => x.classList.toggle('active', x.dataset.m14 === mode));
      el.querySelector('#m14SolCtrl').style.display = mode === 'solenoid' ? 'flex' : 'none';
      el.querySelector('#m14MgCtrl').style.display = mode === 'motorgen' ? 'flex' : 'none';
      draw();
    });
    el.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => {
      curDir = b.dataset.cur; el.querySelectorAll('[data-cur]').forEach(x => x.classList.toggle('active', x.dataset.cur === curDir)); draw();
    });
    el.querySelectorAll('[data-mg]').forEach(b => b.onclick = () => {
      mg = b.dataset.mg; el.querySelectorAll('[data-mg]').forEach(x => x.classList.toggle('active', x.dataset.mg === mg)); draw();
    });
    draw();
    raf = requestAnimationFrame(tick);
    return () => { if (raf) cancelAnimationFrame(raf); };
  }

  // ==================== M15: 2022 课标 21 个必做实验实操规范打卡器（审校严谨版） ====================
  const EXP_21 = [
    { id: 1, type: '测量类', name: '用刻度尺测量长度、用表测量时间', regions: ['gd', 'gz', 'sz'], step: '刻度尺：零刻线对齐或记清始末刻度，视线与刻度线垂直并估读到分度值下一位；停表：使用前先归零，读数先读小盘分钟再读大盘秒数', trap: '刻度尺忘记估读一位或漏写单位；停表漏看小盘是否过半分钟刻度线' },
    { id: 2, type: '测量类', name: '测量物体运动的速度', regions: ['gd', 'gz', 'sz'], step: '斜面保持较小坡度以方便测时间；分别测全段与上半段路程及对应时间', trap: '下半段平均速度误用总速度减上半段，须用 (s总-s上)/(t总-t上)' },
    { id: 3, type: '测量类', name: '用常见温度计测量温度', regions: ['gd', 'gz'], step: '玻璃泡全部浸入被测液体且不碰杯底/杯壁，待液柱示数稳定后再平视读数', trap: '读数时把温度计从液体中取出导致示数变化' },
    { id: 4, type: '测量类', name: '用天平测量固体和液体的质量', regions: ['gd', 'gz', 'sz'], step: '放水平桌面→游码归零→调平衡螺母→左物右码→镊子夹取砝码', trap: '称量过程中误动平衡螺母（称量时只能增减砝码和移游码）' },
    { id: 5, type: '测量类', name: '测量固体和液体的密度', regions: ['gd', 'gz', 'sz'], step: '固体先测质量再排水测体积；液体采用“先称杯与液体总质量，倒出部分至量筒后再称杯与剩余液体总质量”，两次天平示数差即为倒入量筒的液体质量（单位 g/kg）', trap: '固体先测体积再测质量导致沾水偏大；液体全倒入量筒产生挂壁残留误差' },
    { id: 6, type: '测量类', name: '用弹簧测力计测量力', regions: ['gd', 'gz', 'sz'], step: '先看量程分度值并在受力方向上调零，拉动方向与弹簧轴线一致', trap: '未校零直接读数或倒挂测力计漏算外壳自重' },
    { id: 7, type: '测量类', name: '用电流表测量电流', regions: ['gd', 'gz', 'sz'], step: '断开开关连接，串联接入、正进负出，估测并试触选择合适量程', trap: '电流表直接并联在用电器或电源两端造成短路' },
    { id: 8, type: '测量类', name: '用电压表测量电压', regions: ['gd', 'gz', 'sz'], step: '并联在被测元件两端，正进负出，看清所接 0-3V 或 0-15V 量程及分度值', trap: '串联进电路导致用电器不工作或读数看错量程' },
    { id: 9, type: '测量类', name: '用电流表和电压表测量电阻（伏安法）', regions: ['gd', 'gz', 'sz'], step: '断开开关接线，滑片调至合适安全阻值；定值电阻多次求平均减小随机误差，小灯泡记录不同温度下电阻不求平均', trap: '将小灯泡不同亮度（不同温度）下的电阻求平均值' },
    { id: 10, type: '探究类', name: '探究水在沸腾前后温度变化的特点', regions: ['gd', 'gz', 'sz'], step: '加带孔纸板减少散热并用温水缩短加热时间，观察沸腾前后气泡变化与恒温段', trap: '混淆石棉网余热传热与“沸腾不需要吸热”' },
    { id: 11, type: '探究类', name: '探究光的反射定律', regions: ['gd', 'gz'], step: '纸板与平面镜垂直，折转纸板验证三线共面，多次改变入射角验证反射角等于入射角', trap: '规范因果表述推荐“反射角等于入射角”（先有入射光线后有反射光线）' },
    { id: 12, type: '探究类', name: '探究平面镜成像的特点', regions: ['gd', 'gz', 'sz'], step: '用薄透明玻璃板垂直桌面便于确定像的位置，用光屏检验虚像不能承接', trap: '固定观察点，物体沿法线靠近镜面时虚像靠近观察者使视角变大，像本身大小不变' },
    { id: 13, type: '探究类', name: '探究凸透镜成像的规律', regions: ['gd', 'gz', 'sz'], step: '调烛焰、透镜、光屏中心大致在同一高度；分别验证 u>2f、u=2f、f<u<2f、u<f 四段规律', trap: '三心未共线导致像偏离光屏中央；虚像无法用光屏承接需透过透镜观察' },
    { id: 14, type: '探究类', name: '探究滑动摩擦力大小与哪些因素有关', regions: ['gd', 'gz', 'sz'], step: '水平匀速直线拉动木块（二力平衡），严格采用控制变量法改变压力或粗糙程度', trap: '未水平匀速拉动导致拉力与滑动摩擦力不相等，或未控制单一变量' },
    { id: 15, type: '探究类', name: '探究液体压强与哪些因素有关', regions: ['gd', 'gz'], step: '先轻按橡皮膜验气密性，通过 U 型管液面差 Δh（转换法）比较同一静止均匀液体内部压强', trap: '结论遗漏“同种液体”或“同一深度”前提条件' },
    { id: 16, type: '探究类', name: '探究浮力大小与哪些因素有关', regions: ['gd', 'gz', 'sz'], step: '在细线悬挂静止且未触底条件下用称重法 F浮=G-F示 分别改变浸入体积、深度与液体密度', trap: '完全浸没前误把 V排 增大归因为深度增大' },
    { id: 17, type: '探究类', name: '探究杠杆的平衡条件', regions: ['gd', 'gz', 'sz'], step: '实验前调平衡螺母使杠杆水平平衡，挂钩码测多组数据寻找普遍规律', trap: '实验过程中误调平衡螺母；斜拉测力计时仍直接读杠杆刻度作力臂' },
    { id: 18, type: '探究类', name: '探究串、并联电路中电流、电压的特点', regions: ['gd', 'gz', 'sz'], step: '明确串联电路各处电流相等、并联电路各支路两端电压相等；换用不同规格小灯泡多次实验', trap: '只用两只相同规格小灯泡测一次，容易误认“串联分压一定相等”或“并联支路电流一定相等”' },
    { id: 19, type: '探究类', name: '探究电流与电压、电阻的关系（欧姆定律）', regions: ['gd', 'gz', 'sz'], step: '探 I-R 换大电阻后调大滑变阻值保持定值电阻电压不变；因果表述为“导体中的电流与电压成正比、与电阻成反比”', trap: '漏写“电阻一定时”或“电压一定时”控制变量前提，或把因果写反' },
    { id: 20, type: '探究类', name: '探究通电螺线管外部磁场的方向', regions: ['gd', 'gz'], step: '在周围不同位置放小磁针观察 N 极指向，对调电源正负极观察磁场方向反转', trap: '用右手螺旋定则（安培定则）判定，切勿误用左手' },
    { id: 21, type: '探究类', name: '探究导体在磁场中运动时产生感应电流的条件', regions: ['gd', 'gz', 'sz'], step: '闭合电路的一部分导体在磁场中做切割磁感线运动，观察灵敏电流计指针偏转', trap: '导体顺着磁感线平行运动却误认为能产生感应电流' }
  ];

  function mountM15(el, ctx) {
    const EXP_KEY = 'gd_phys_exp21_done';
    let doneMap = {};
    try { doneMap = JSON.parse(localStorage.getItem(EXP_KEY) || '{}'); } catch (e) { doneMap = {}; }
    let filter = (ctx && ctx.region) || 'all';
    let expandedId = 13;

    function render() {
      const list = filter === 'all' ? EXP_21 : EXP_21.filter(e => e.regions.includes(filter));
      const doneCnt = EXP_21.filter(e => doneMap[e.id]).length;
      el.innerHTML = `
        <div class="lab-header">
          <div>
            <h3 style="font-size:16px;font-weight:800;">🧪 M15 2022 新课标 21 个必做实验实操规范打卡器</h3>
            <div style="font-size:12px;color:var(--ink-3);">9 个测量类 + 12 个探究类实验 · 已打卡通关 <b>${doneCnt}/21</b> 项</div>
          </div>
          <div class="lab-mode-tabs">
            <button class="mode-btn ${filter === 'all' ? 'active' : ''}" data-ef="all">全部21项</button>
            <button class="mode-btn ${filter === 'gd' ? 'active' : ''}" data-ef="gd">省卷重点推荐</button>
            <button class="mode-btn ${filter === 'gz' ? 'active' : ''}" data-ef="gz">广州实操推荐</button>
            <button class="mode-btn ${filter === 'sz' ? 'active' : ''}" data-ef="sz">深圳实操推荐</button>
          </div>
        </div>
        <div style="font-size:11px;color:var(--ink-2);background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:7px 10px;margin-bottom:10px;">
          📌 清单依据 2022 版课标 21 个必做实验整理；上方考区筛选为<b>平台重点推荐筛选</b>，各地市当年实操抽考正式范围请以当地教育部门通知为准。
        </div>
        <div class="progress-wrap" style="margin-bottom:12px;">
          <div class="progress-bar"><div class="progress-fill" style="width:${Math.round(doneCnt / 21 * 100)}%;background:#10b981;"></div></div>
          <div class="progress-text" style="color:#059669;">${Math.round(doneCnt / 21 * 100)}%</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px;max-height:420px;overflow-y:auto;padding-right:4px;">
          ${list.map(e => {
            const checked = !!doneMap[e.id];
            const open = expandedId === e.id;
            return `
              <div style="background:${checked ? '#ecfdf5' : '#f8fafc'};border:1.5px solid ${checked ? '#10b981' : '#e2e8f0'};border-radius:10px;padding:10px 12px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div style="cursor:pointer;flex:1;" data-exp-toggle="${e.id}">
                    <span class="pill ${e.type === '测量类' ? 'pill-blue' : 'pill-purple'}" style="margin-bottom:4px;">#${e.id} ${e.type}</span>
                    <div style="font-size:13px;font-weight:800;color:var(--ink);">${e.name}</div>
                  </div>
                  <button class="btn btn-sm ${checked ? 'btn-success' : 'btn-outline'}" data-exp-done="${e.id}">${checked ? '✅ 已通关' : '打卡'}</button>
                </div>
                ${open ? `
                  <div style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:12px;color:var(--ink-2);">
                    <div><b style="color:#059669;">✅ 实操规范要点：</b>${e.step}</div>
                    <div style="margin-top:4px;"><b style="color:#dc2626;">⚠️ 易错提醒：</b>${e.trap}</div>
                  </div>
                ` : `<div style="margin-top:4px;font-size:11px;color:var(--primary);cursor:pointer;" data-exp-toggle="${e.id}">点击展开实操规范与易错提醒 ▾</div>`}
              </div>
            `;
          }).join('')}
        </div>
      `;
      el.querySelectorAll('[data-ef]').forEach(b => b.onclick = () => { filter = b.dataset.ef; render(); });
      el.querySelectorAll('[data-exp-toggle]').forEach(b => b.onclick = () => { expandedId = (expandedId === +b.dataset.expToggle) ? null : +b.dataset.expToggle; render(); });
      el.querySelectorAll('[data-exp-done]').forEach(b => b.onclick = () => {
        const id = +b.dataset.expDone;
        doneMap[id] = !doneMap[id];
        try { localStorage.setItem(EXP_KEY, JSON.stringify(doneMap)); } catch (err) {}
        render();
      });
    }
    render();
    return null;
  }

  const MOUNTERS = {
    m1: mountM1, m2: mountM2, m3: mountM3, m4: mountM4, m5: mountM5,
    m6: mountM6, m7: mountM7, m8: mountM8, m9: mountM9, m10: mountM10,
    m11: mountM11, m12: mountM12, m13: mountM13, m14: mountM14, m15: mountM15
  };

  window.PhysicsLabs = {
    mount(containerEl, moduleId, ctx) {
      unmount();
      if (!containerEl) return;
      const fn = MOUNTERS[moduleId];
      if (!fn) {
        containerEl.innerHTML = `<div class="insight-banner warn">未找到模块 ${moduleId} 的实验室组件。</div>`;
        return;
      }
      activeCleanup = fn(containerEl, ctx || {}) || null;
    },
    unmount,
    _testExports: { computeLensPhysics, CIRCUIT_STATES, EXP_21, supportedModules: Object.keys(MOUNTERS) }
  };
})();
