(function() {
  const API_URL = "https://script.google.com/macros/s/AKfycbwdXM8CTysHGIllbL6n7s_etoWia3t7PV8b1RWbebOs1yckGAInXOZb5xUi6KLZulQ0/exec";

  // ===== EXP 設定（想改數值只需改這裡）=====
  const BASE_EXP = { 1: 10, 2: 15, 3: 20, 4: 25, dse: 25 };
  const SET_SIZE = 5;          // 每組題數
  const FULL_PCT = 0.8;        // 答對率 >= 80%（5題中4題）全額
  const HALF_PCT = 0.6;        // 答對率 >= 60%（5題中3題）一半
  const DAILY_CAP_SETS = 2;    // 同一類型、同一 Level，每日 EXP 上限 = 全額 × 2

  function expNeed(L) {
    const base = [30,40,55,70,90,110,130,155,180,200];
    if (L <= 10) return base[L-1];
    if (L <= 19) return 240 + (L-11)*40;
    if (L === 20) return 600;
    return 600 + (L-20)*60;
  }
  function levelInfo(totalExp) {
    let L = 1, rem = Number(totalExp) || 0;
    while (rem >= expNeed(L)) { rem -= expNeed(L); L++; }
    return { level: L, cur: rem, need: expNeed(L) };
  }
  window.levelInfo = window.levelInfo || levelInfo;

  const sid = localStorage.getItem("s3_student_id");
  const nick = localStorage.getItem("s3_student_nick") || sid || "";
  let exp = Number(localStorage.getItem("s3_student_exp") || 0);

  // ===== 右上角狀態列 =====
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;top:14px;right:14px;z-index:9999;display:flex;align-items:center;gap:6px;";
  function pillText() {
    if (!sid) return "未登入（回目錄登入可賺 EXP）";
    const li = levelInfo(exp);
    return `${localStorage.getItem("s3_student_nick") || sid} · Lv.${li.level} · ${li.cur}/${li.need} EXP`;
  }
  bar.innerHTML = `
    <span id="s3ExpPill" style="background:rgba(15,23,42,0.86);color:#fff;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:700;box-shadow:0 3px 10px rgba(0,0,0,0.2);">${pillText()}</span>
    <button id="s3RuleBtn" style="background:#fff;color:#4f46e5;border:1px solid #c7d2fe;width:34px;height:34px;border-radius:50%;font-size:16px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,0.15);" title="EXP 規則">ℹ️</button>`;

  // ===== 規則視窗 =====
  const modal = document.createElement("div");
  modal.style.cssText = "display:none;position:fixed;inset:0;z-index:10001;background:rgba(15,23,42,0.55);align-items:center;justify-content:center;padding:16px;";
  modal.innerHTML = `
    <div style="background:#fff;border-radius:18px;max-width:460px;width:100%;max-height:85vh;overflow:auto;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.3);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang HK','Microsoft JhengHei',sans-serif;color:#1e293b;line-height:1.65;">
      <div style="font-size:19px;font-weight:800;margin-bottom:10px;">📜 EXP 計分規則</div>
      <ol style="padding-left:20px;font-size:14px;">
        <li>每 <b>5 題</b>為一組，<b>完成整組</b>才計 EXP。</li>
        <li>答對 <b>4–5 題</b>：全額 EXP；答對 <b>3 題</b>：一半；答對 <b>2 題或以下</b>：沒有 EXP。</li>
        <li>每題以<b>第一次作答</b>為準（答錯後再答對，仍算答錯）。</li>
        <li>全額 EXP：Level 1 = <b>10</b>、Level 2 = <b>15</b>、Level 3 = <b>20</b>、Level 4 = <b>25</b>、DSE 題 = <b>25</b>。</li>
        <li>同一類型、同一 Level，<b>每日最多</b>可得「全額 × 2」的 EXP（Level 1 上限 20、Level 2 上限 30、Level 3 上限 40、Level 4 及 DSE 上限 50），達上限後仍可練習但不再加 EXP（每日零時重新計算）。</li>
        <li>詞彙題（Ch.3 Vocab 每 5 題一組、Ch.7 詞彙配對遊戲每 10 題一組），全額 <b>5</b> EXP（每日上限 10）。</li>
        <li>固定題組（Ch.7 Vocab Quiz、DSE Test）每組只按<b>最佳成績</b>計一次，重做只補差額。</li>
        <li>要先在目錄頁<b>登入</b>，答題才有 EXP。</li>
      </ol>
      <button id="s3RuleClose" style="margin-top:12px;width:100%;background:#4f46e5;color:#fff;border:none;padding:11px;border-radius:12px;font-size:15px;font-weight:700;cursor:pointer;">知道了</button>
    </div>`;
  modal.addEventListener("click", e => { if (e.target === modal) modal.style.display = "none"; });

  // ===== 本組進度小標籤 =====
  const chip = document.createElement("div");
  chip.style.cssText = "display:none;position:fixed;bottom:22px;left:16px;z-index:9998;background:#fff;color:#334155;border:1px solid #c7d2fe;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,0.15);";

  document.addEventListener("DOMContentLoaded", () => {
    document.body.appendChild(bar);
    document.body.appendChild(modal);
    document.body.appendChild(chip);
    document.getElementById("s3RuleBtn").onclick = () => { modal.style.display = "flex"; };
    document.getElementById("s3RuleClose").onclick = () => { modal.style.display = "none"; };
  });

  let toastEl = null, toastTimer = null;
  function showToast(text, kind) {
    if (toastEl) toastEl.remove();
    const colors = { up: "linear-gradient(135deg,#f59e0b,#ef4444)", ok: "#10b981", none: "#64748b" };
    toastEl = document.createElement("div");
    toastEl.innerHTML = text;
    toastEl.style.cssText = `position:fixed;bottom:80px;left:50%;transform:translateX(-50%);max-width:92vw;z-index:10000;padding:12px 18px;border-radius:14px;font-weight:700;font-size:14px;line-height:1.5;text-align:center;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,0.25);background:${colors[kind] || colors.ok};`;
    document.body.appendChild(toastEl);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) { toastEl.remove(); toastEl = null; } }, kind === "up" ? 4500 : 3800);
  }

  // ===== 寫入 EXP =====
  async function sendExp(chapter, points, detail) {
    const curSid = localStorage.getItem("s3_student_id");
    if (!curSid || points <= 0) return null;
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        body: JSON.stringify({ action: "addExp", studentId: curSid, chapter, exp: points, coins: points, detail })
      });
      const data = await res.json();
      if (!data.ok) return null;
      const oldLvl = levelInfo(exp).level;
      exp = data.exp;
      localStorage.setItem("s3_student_exp", String(exp));
      localStorage.setItem("s3_student_lvl", String(levelInfo(exp).level));
      const pill = document.getElementById("s3ExpPill");
      if (pill) pill.textContent = pillText();
      return { leveledUp: levelInfo(exp).level > oldLvl, level: levelInfo(exp).level };
    } catch (e) { return null; }
  }

  // ===== 每日 / 最佳成績紀錄（存在本機瀏覽器）=====
  function hkDate() { return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10); }
  function loadJson(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }

  // ===== 獎勵視窗與特效 =====
  const css = document.createElement("style");
  css.textContent = `
  @keyframes s3Pop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.06);opacity:1}100%{transform:scale(1)}}
  @keyframes s3Bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
  @keyframes s3Shine{0%{background-position:-200% 0}100%{background-position:200% 0}}
  @keyframes s3Star{0%{transform:scale(0) rotate(-90deg)}80%{transform:scale(1.25) rotate(8deg)}100%{transform:scale(1) rotate(0)}}
  .s3r-card{animation:s3Pop .45s ease both}
  .s3r-emoji{animation:s3Bounce 1s ease-in-out 3}
  .s3r-dot{display:inline-block;font-size:26px;margin:0 3px}
  .s3r-dot.on{animation:s3Star .4s ease both}
  .s3r-up{background:linear-gradient(90deg,#f59e0b,#ef4444,#8b5cf6,#f59e0b);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:s3Shine 2s linear infinite}
  @media (prefers-reduced-motion:reduce){.s3r-card,.s3r-emoji,.s3r-dot.on,.s3r-up{animation:none}}`;
  document.head.appendChild(css);

  function confetti(count, duration) {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas");
    cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10003;";
    cv.width = innerWidth; cv.height = innerHeight;
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    const colors = ["#f59e0b","#ef4444","#10b981","#3b82f6","#8b5cf6","#ec4899","#facc15"];
    const ps = Array.from({length: count}, () => ({
      x: cv.width / 2 + (Math.random() - .5) * 120, y: cv.height * 0.55,
      vx: (Math.random() - .5) * 16, vy: -Math.random() * 15 - 5,
      w: 6 + Math.random() * 7, h: 8 + Math.random() * 8,
      r: Math.random() * 6, vr: (Math.random() - .5) * .4,
      c: colors[Math.floor(Math.random() * colors.length)]
    }));
    const t0 = performance.now();
    (function frame(now) {
      const el = now - t0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(p => {
        p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vx *= .99;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - el / duration);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (el < duration) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  function tierOf(correct, total) {
    const pct = correct / total;
    if (pct >= 1) return { key: "perfect", emoji: "🏆", title: "全對！太厲害了！", sub: "Perfect！整組零錯誤，你係今日嘅數學之星！", color: "#f59e0b" };
    if (pct >= FULL_PCT) return { key: "great", emoji: "🌟", title: "好叻呀！", sub: "只錯一題，表現非常出色，繼續保持！", color: "#10b981" };
    if (pct >= HALF_PCT) return { key: "good", emoji: "👍", title: "唔錯喎！", sub: "掌握到基本概念，再細心啲就可以拎滿分 EXP！", color: "#3b82f6" };
    return { key: "try", emoji: "💪", title: "加油，唔好放棄！", sub: "先睇返提示同步驟，再做多一組，一定會進步！", color: "#64748b" };
  }

  function showResult(r) {
    const tier = tierOf(r.correct, r.total);
    const old = document.getElementById("s3Result"); if (old) old.remove();
    const ov = document.createElement("div");
    ov.id = "s3Result";
    ov.style.cssText = "position:fixed;inset:0;z-index:10002;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang HK','Microsoft JhengHei',sans-serif;";
    const dots = Array.from({length: r.total}, (_, i) => `<span class="s3r-dot ${i < r.correct ? "on" : ""}" style="${i < r.correct ? "animation-delay:" + (0.15 * i + 0.3) + "s" : "opacity:.28;filter:grayscale(1)"}">⭐</span>`).join("");
    const old0 = r.hasExp ? levelInfo(r.oldExp) : null;
    const expBlock = r.hasExp ? `
      <div style="font-size:34px;font-weight:900;color:${tier.color};margin:6px 0 2px;">+<span id="s3rNum">0</span> EXP</div>
      ${r.note ? `<div style="font-size:12px;color:#92400e;background:#fffbeb;border-radius:8px;padding:4px 8px;margin-bottom:6px;">${r.note}</div>` : ""}
      <div style="font-size:13px;font-weight:700;color:#475569;margin-top:8px;"><span id="s3rLv">Lv.${old0.level}</span> · <span id="s3rTxt">${old0.cur}/${old0.need}</span></div>
      <div style="height:14px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin:6px 0 4px;">
        <div id="s3rBar" style="height:100%;width:${Math.round(old0.cur / old0.need * 100)}%;background:linear-gradient(90deg,#6366f1,#ec4899);border-radius:999px;transition:width .9s ease;"></div>
      </div>` : `<div style="font-size:14px;color:#64748b;margin:10px 0;">${r.msg || ""}</div>`;
    ov.innerHTML = `
      <div class="s3r-card" style="background:#fff;border-radius:22px;max-width:380px;width:100%;padding:24px 22px 20px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.35);border-top:6px solid ${tier.color};">
        ${r.levelUp ? `<div class="s3r-up" style="font-size:30px;font-weight:900;letter-spacing:1px;">LEVEL UP!</div><div style="font-size:15px;font-weight:800;color:#7c3aed;">🎉 升到 Lv.${r.newLevel}！</div>` : ""}
        <div class="s3r-emoji" style="font-size:58px;line-height:1.2;">${tier.emoji}</div>
        <div style="font-size:22px;font-weight:900;color:${tier.color};">${tier.title}</div>
        <div style="font-size:13px;color:#475569;margin:4px 0 8px;">${tier.sub}</div>
        <div>${dots}</div>
        <div style="font-size:14px;font-weight:800;color:#334155;margin-top:2px;">答對 ${r.correct} / ${r.total}</div>
        ${expBlock}
        <button id="s3rOk" style="margin-top:12px;width:100%;background:${tier.color};color:#fff;border:none;padding:12px;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;">繼續！</button>
      </div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.addEventListener("click", ev => { if (ev.target === ov) close(); });
    document.getElementById("s3rOk").onclick = close;

    if (r.hasExp) {
      const num = document.getElementById("s3rNum"), t0 = performance.now(), dur = 900;
      (function tick(now) {
        const k = Math.min(1, (now - t0) / dur);
        num.textContent = Math.round(r.pts * k);
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
      const bar = document.getElementById("s3rBar"), lv = document.getElementById("s3rLv"), tx = document.getElementById("s3rTxt");
      const ni = levelInfo(r.newExp);
      setTimeout(() => {
        if (r.levelUp) {
          bar.style.width = "100%";
          setTimeout(() => {
            bar.style.transition = "none"; bar.style.width = "0%"; void bar.offsetWidth;
            bar.style.transition = "width .9s ease";
            lv.textContent = "Lv." + ni.level; tx.textContent = ni.cur + "/" + ni.need;
            bar.style.width = Math.round(ni.cur / ni.need * 100) + "%";
          }, 1000);
        } else {
          tx.textContent = ni.cur + "/" + ni.need;
          bar.style.width = Math.round(ni.cur / ni.need * 100) + "%";
        }
      }, 450);
    }
    if (r.levelUp) { confetti(240, 3600); setTimeout(() => confetti(120, 2600), 700); }
    else if (tier.key === "perfect" && r.hasExp) confetti(170, 3000);
    else if (tier.key === "great" && r.hasExp) confetti(80, 2400);
  }

  // ===== 結算一組 =====
  // cfg: { type, chapter, level, label, correct, total, fixed }
  async function settle(cfg) {
    const pct = cfg.correct / cfg.total;
    const ratio = pct >= FULL_PCT ? 1 : (pct >= HALF_PCT ? 0.5 : 0);
    const base = cfg.base || BASE_EXP[cfg.level] || BASE_EXP[1];
    let pts = Math.round(base * ratio);
    const curSid = localStorage.getItem("s3_student_id");
    const res = { correct: cfg.correct, total: cfg.total, pts: 0, hasExp: false };

    if (!curSid) { res.msg = "登入後作答才可獲得 EXP！請回目錄頁登入。"; return showResult(res); }
    if (pts === 0) { res.msg = `需答對至少 ${Math.ceil(HALF_PCT * cfg.total)} 題才有 EXP，再試一組吧！`; return showResult(res); }

    let note = "";
    if (cfg.fixed) {
      const key = "s3_best_" + curSid;
      const best = loadJson(key, {});
      const prev = best[cfg.type] || 0;
      if (pts > prev) { best[cfg.type] = pts; localStorage.setItem(key, JSON.stringify(best)); pts = pts - prev; note = prev ? "補回最佳成績差額" : ""; }
      else { res.msg = `此固定題組已取得 ${prev} EXP（只計最佳成績），今次不再加分。`; return showResult(res); }
    } else {
      const key = "s3_daily_" + curSid;
      let d = loadJson(key, {});
      if (d.date !== hkDate() || !d.earned) d = { date: hkDate(), earned: {} };
      const cap = base * DAILY_CAP_SETS;
      const got = d.earned[cfg.type] || 0;
      const remain = cap - got;
      if (remain <= 0) { res.msg = `今日此類型（同一 Level）已達 EXP 上限 ${cap}，明天再來賺！仍然可以練習。`; return showResult(res); }
      if (pts > remain) { pts = remain; note = `此類型今日已達上限 ${cap} EXP`; }
      else if (got + pts >= cap) note = `此類型今日已達上限 ${cap} EXP`;
      d.earned[cfg.type] = got + pts;
      localStorage.setItem(key, JSON.stringify(d));
    }

    const oldExp = exp;
    const r = await sendExp(cfg.chapter, pts, `${cfg.label} ${cfg.correct}/${cfg.total}`);
    if (!r) { res.msg = "連線失敗，EXP 未能儲存，請稍後再試。"; return showResult(res); }
    showResult({ correct: cfg.correct, total: cfg.total, pts, note, hasExp: true, oldExp, newExp: exp, levelUp: r.leveledUp, newLevel: r.level });
  }
  window.SetEXP = window.SetEXP || {};
  window.SetEXP.settle = settle;

  // ===== 逐題記錄（每 5 題一組）=====
  const progress = {}, lastToken = {};
  // cfg: { type, token, ok, chapter, level, label }
  window.SetEXP.record = function(cfg) {
    if (lastToken[cfg.type] === cfg.token) return;
    lastToken[cfg.type] = cfg.token;
    const p = progress[cfg.type] || (progress[cfg.type] = { n: 0, c: 0 });
    p.n++; if (cfg.ok) p.c++;
    chip.style.display = "block";
    chip.textContent = `📊 ${cfg.label}｜本組 ${p.n}/${SET_SIZE}｜答對 ${p.c}`;
    if (p.n >= SET_SIZE) {
      const done = { type: cfg.type, chapter: cfg.chapter, level: cfg.level, base: cfg.base, label: cfg.label, correct: p.c, total: SET_SIZE, fixed: false };
      progress[cfg.type] = { n: 0, c: 0 };
      settle(done);
    }
  };
})();
