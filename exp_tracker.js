(function() {
  const API_URL = "https://script.google.com/macros/s/AKfycbwdXM8CTysHGIllbL6n7s_etoWia3t7PV8b1RWbebOs1yckGAInXOZb5xUi6KLZulQ0/exec";
  const sid = localStorage.getItem("s3_student_id");
  const nick = localStorage.getItem("s3_student_nick") || sid || "";
  let exp = Number(localStorage.getItem("s3_student_exp") || 0);
  let lvl = Number(localStorage.getItem("s3_student_lvl") || 1);

  // 建立頂部懸浮狀態列（含「🏠 返回目錄」與個人 EXP）
  const bar = document.createElement("div");
  bar.id = "s3ExpBar";
  bar.style.cssText = "position:fixed;top:12px;left:12px;z-index:9999;display:flex;align-items:center;gap:8px;flex-wrap:wrap;";
  bar.innerHTML = `
    <a href="index.html" style="background:#4f46e5;color:#fff;padding:7px 13px;border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;box-shadow:0 3px 10px rgba(0,0,0,0.2);">🏠 返回目錄</a>
    <span id="s3ExpPill" style="background:rgba(15,23,42,0.86);color:#fff;padding:7px 13px;border-radius:999px;font-size:13px;font-weight:700;box-shadow:0 3px 10px rgba(0,0,0,0.2);">
      ${sid ? `${nick} · Lv.${lvl} · ${exp} EXP` : "未登入（回目錄登入可賺 EXP）"}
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
        const leveledUp = data.level > lvl;
        exp = data.exp;
        lvl = data.level;
        localStorage.setItem("s3_student_exp", String(exp));
        localStorage.setItem("s3_student_lvl", String(lvl));
        const pill = document.getElementById("s3ExpPill");
        if (pill) pill.textContent = `${localStorage.getItem("s3_student_nick") || currentSid} · Lv.${lvl} · ${exp} EXP`;
        showToast(leveledUp ? `🎉 恭喜升級 Lv.${lvl}！（+${points} EXP）` : `✨ +${points} EXP！`, leveledUp);
      }
    } catch (e) {}
  };
})();
