(function() {
function expNeed(L) {
  var base = [30,40,55,70,90,110,130,155,180,200];
  if (L <= 10) return base[L-1];
  if (L <= 19) return 240 + (L-11)*40;
  if (L === 20) return 600;
  return 600 + (L-20)*60;
}
function levelInfo(totalExp) {
  var L = 1, rem = Number(totalExp) || 0;
  while (rem >= expNeed(L)) { rem -= expNeed(L); L++; }
  return { level: L, cur: rem, need: expNeed(L) };
}

  const API_URL = "https://script.google.com/macros/s/AKfycbwdXM8CTysHGIllbL6n7s_etoWia3t7PV8b1RWbebOs1yckGAInXOZb5xUi6KLZulQ0/exec";
  const sid = localStorage.getItem("s3_student_id");
  const nick = localStorage.getItem("s3_student_nick") || sid || "";
  let exp = Number(localStorage.getItem("s3_student_exp") || 0);
  let lvl = Number(localStorage.getItem("s3_student_lvl") || 1);

  // 建立頂部懸浮狀態列（含「🏠 返回目錄」與個人 EXP）
  const bar = document.createElement("div");
  bar.id = "s3ExpBar";
  bar.style.cssText = "position:fixed;top:14px;right:14px;z-index:9999;display:flex;align-items:center;gap:8px;";
  bar.innerHTML = `
    <span id="s3ExpPill" style="background:rgba(15,23,42,0.86);color:#fff;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:700;box-shadow:0 3px 10px rgba(0,0,0,0.2);">
      ${sid ? `${nick} · Lv.${levelInfo(exp).level} · ${levelInfo(exp).cur}/${levelInfo(exp).need} EXP` : "未登入（回目錄登入可賺 EXP）"}
    </span>
  `;
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(bar));

  function showToast(text, isLevelUp) {
    const t = document.createElement("div");
    t.textContent = text;
    t.style.cssText = `position:fixed;bottom:24px;right:20px;z-index:10000;padding:12px 18px;border-radius:14px;font-weight:800;font-size:15px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,0.22);background:${isLevelUp ? "linear-gradient(135deg,#f59e0b,#ef4444)" : "#10b981"};transition:opacity 0.4s;`;
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 400); }, isLevelUp ? 3200 : 1800);
  }

  // 供各課題 Quiz 答對時呼叫：awardExp("Ch.7", 10, "7.3 Cone Quiz")
  window.awardExp = async function(chapter, points = 10, detail = "Quiz") {
    const currentSid = localStorage.getItem("s3_student_id");
    if (!currentSid) return;
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        body: JSON.stringify({ action: "addExp", studentId: currentSid, chapter, exp: points, coins: points, detail })
      });
      const data = await res.json();
      if (data.ok) {
        const newLvl = levelInfo(data.exp).level;
        const leveledUp = newLvl > levelInfo(exp).level;
        exp = data.exp;
        lvl = newLvl;
        localStorage.setItem("s3_student_exp", String(exp));
        localStorage.setItem("s3_student_lvl", String(lvl));
        const pill = document.getElementById("s3ExpPill");
        if (pill) { const li = levelInfo(exp); pill.textContent = `${localStorage.getItem("s3_student_nick") || currentSid} · Lv.${li.level} · ${li.cur}/${li.need} EXP`; }
        showToast(leveledUp ? `🎉 恭喜升級 Lv.${lvl}！（+${points} EXP）` : `✨ +${points} EXP！`, leveledUp);
      }
    } catch (e) {}
  };

  // 固定題目每題終身只加一次分（防止重複刷分）
  window.awardOnce = function(key, chapter, points, detail) {
    const sid2 = localStorage.getItem("s3_student_id");
    if (!sid2) return;
    const k = "s3_once_" + sid2;
    let done = {};
    try { done = JSON.parse(localStorage.getItem(k) || "{}"); } catch (e) {}
    const full = chapter + "|" + key;
    if (done[full]) return;
    done[full] = 1;
    localStorage.setItem(k, JSON.stringify(done));
    window.awardExp(chapter, points, detail);
  };
})();
