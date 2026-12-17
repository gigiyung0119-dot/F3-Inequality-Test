// ===== 老師面板設定 =====
const TEACHER_ID = "3D34";   // 老師帳號（Miss Yung）

// 【第 2 步執行一次】自動建立 3D01-3D34、隨機 4 位數 PIN 及所有預留欄位
function initClass3D() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sSheet = ss.getSheetByName("Students");
  if (!sSheet) {
    sSheet = ss.insertSheet("Students");
    sSheet.appendRow([
      "StudentID", "PIN", "Nickname", "EXP", "Level",
      "Coins", "Avatar", "Inventory", "LastActive",
      "Pet", "Streak", "Badges", "ExtraData"
    ]);
  }
  let lSheet = ss.getSheetByName("Logs");
  if (!lSheet) {
    lSheet = ss.insertSheet("Logs");
    lSheet.appendRow(["Timestamp", "StudentID", "Chapter", "Action", "EarnedEXP", "EarnedCoins"]);
  }

  for (let i = 1; i <= 34; i++) {
    const sid = "3D" + String(i).padStart(2, "0");
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    sSheet.appendRow([
      sid, pin, "", 0, 1, 0, "default", "[]", "",
      '{"type":"egg","stage":1,"exp":0}', 0, "[]", "{}"
    ]);
  }
}

// 【網站登入、改 Nickname、答題加 EXP、老師面板】
function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sSheet = ss.getSheetByName("Students");
  const lSheet = ss.getSheetByName("Logs");
  const action = data.action;
  const sid = String(data.studentId || "").trim().toUpperCase();
  const rows = sSheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() === sid) {
      const rowNum = i + 1;

      if (action === "login") {
        if (String(rows[i][1]) === String(data.pin || "").trim()) {
          sSheet.getRange(rowNum, 9).setValue(new Date());
          return jsonResp({
            ok: true, studentId: sid, nickname: String(rows[i][2] || ""),
            exp: Number(rows[i][3]), level: Number(rows[i][4]),
            coins: Number(rows[i][5]), avatar: String(rows[i][6] || "default")
          });
        }
        return jsonResp({ ok: false, msg: "PIN 不正確，請向老師查詢。" });
      }

      // ★ 新增：老師面板（只有 TEACHER_ID + 正確 PIN 才回傳全班資料，絕不回傳 PIN）
      if (action === "teacherList") {
        if (sid !== TEACHER_ID || String(rows[i][1]) !== String(data.pin || "").trim()) {
          return jsonResp({ ok: false, msg: "只限老師帳號登入，或 PIN 不正確。" });
        }
        return jsonResp(buildTeacherList(rows, ss));
      }

      if (action === "setNickname") {
        const nick = String(data.nickname || "").trim().slice(0, 16);
        sSheet.getRange(rowNum, 3).setValue(nick);
        return jsonResp({ ok: true, nickname: nick });
      }

      if (action === "addExp") {
        const earnedExp = Number(data.exp || 10);
        const earnedCoins = Number(data.coins || earnedExp);
        const newExp = Number(rows[i][3]) + earnedExp;
        const newLvl = calcLevel(newExp);
        const newCoins = Number(rows[i][5]) + earnedCoins;
        sSheet.getRange(rowNum, 4).setValue(newExp);
        sSheet.getRange(rowNum, 5).setValue(newLvl);
        sSheet.getRange(rowNum, 6).setValue(newCoins);
        sSheet.getRange(rowNum, 9).setValue(new Date());
        lSheet.appendRow([new Date(), sid, String(data.chapter || "Ch.7"), String(data.detail || "Quiz"), earnedExp, earnedCoins]);
        return jsonResp({ ok: true, exp: newExp, level: newLvl, coins: newCoins });
      }
    }
  }
  return jsonResp({ ok: false, msg: "找不到此學號，請輸入 3D01 至 3D34。" });
}

// ★ 新增：整理老師面板資料
function buildTeacherList(sRows, ss) {
  const lRows = ss.getSheetByName("Logs").getDataRange().getValues();
  const chMap = {}, weekMap = {};
  const chSet = new Set();
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  for (let i = 1; i < lRows.length; i++) {
    const s = String(lRows[i][1]).toUpperCase();
    const ch = String(lRows[i][2] || "Other");
    const pts = Number(lRows[i][4] || 0);
    chSet.add(ch);
    if (!chMap[s]) chMap[s] = {};
    chMap[s][ch] = (chMap[s][ch] || 0) + pts;
    const ts = lRows[i][0];
    if (ts instanceof Date && ts.getTime() >= weekAgo) weekMap[s] = (weekMap[s] || 0) + pts;
  }
  const students = [];
  for (let i = 1; i < sRows.length; i++) {
    const s = String(sRows[i][0]).toUpperCase();
    if (s === TEACHER_ID) continue;   // 不顯示老師自己
    const la = sRows[i][8];
    students.push({
      studentId: s,
      nickname: String(sRows[i][2] || ""),
      exp: Number(sRows[i][3] || 0),
      level: Number(sRows[i][4] || 1),
      lastActive: la instanceof Date ? la.toISOString() : (la ? String(la) : ""),
      weekExp: weekMap[s] || 0,
      chapters: chMap[s] || {}
    });
  }
  return { ok: true, chapters: Array.from(chSet), students: students };
}

// 【排行榜讀取總 EXP 及各課 EXP，絕不回傳 PIN】
function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sRows = ss.getSheetByName("Students").getDataRange().getValues();
  const lRows = ss.getSheetByName("Logs").getDataRange().getValues();

  const chMap = {};
  const chaptersSet = new Set();
  for (let i = 1; i < lRows.length; i++) {
    const sid = String(lRows[i][1]).toUpperCase();
    const ch = String(lRows[i][2] || "Other");
    const pts = Number(lRows[i][4] || 0);
    chaptersSet.add(ch);
    if (!chMap[sid]) chMap[sid] = {};
    chMap[sid][ch] = (chMap[sid][ch] || 0) + pts;
  }

  const list = [];
  for (let i = 1; i < sRows.length; i++) {
    const sid = String(sRows[i][0]).toUpperCase();
    list.push({
      studentId: sid,
      nickname: String(sRows[i][2] || sid),
      exp: Number(sRows[i][3] || 0),
      level: Number(sRows[i][4] || 1),
      chapters: chMap[sid] || {}
    });
  }
  return jsonResp({ ok: true, chapters: Array.from(chaptersSet), leaderboard: list });
}
function expNeed(L) {
  const base = [30,40,55,70,90,110,130,155,180,200];
  if (L <= 10) return base[L-1];
  if (L <= 19) return 240 + (L-11)*40;
  if (L === 20) return 600;
  return 600 + (L-20)*60;
}
function calcLevel(totalExp) {
  let L = 1, rem = Number(totalExp) || 0;
  while (rem >= expNeed(L)) { rem -= expNeed(L); L++; }
  return L;
}

function jsonResp(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
