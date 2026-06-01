/**
 * 行动代号 — 大屏版游戏逻辑
 */

const COLOR = {
  RED: "red",
  BLUE: "blue",
  NEUTRAL: "neutral",
  ASSASSIN: "assassin",
};

/** @type {string[]} */
let wordPool = [];

/** @type {{ word: string, color: string, revealed: boolean }[]} */
let cells = [];

/** @type {'red'|'blue'} */
let firstTeam = COLOR.RED;

/** @type {Set<string>} */
let usedWords = new Set();

let keyPreviewOn = false;

const TURN_TIMER_SECONDS = 40;
let turnTimerInterval = null;
let turnTimerRemaining = TURN_TIMER_SECONDS;

const boardEl = document.getElementById("board");
const firstTeamEl = document.getElementById("first-team");
const countRedEl = document.getElementById("count-red");
const countBlueEl = document.getElementById("count-blue");
const countNeutralEl = document.getElementById("count-neutral");
const btnNewGame = document.getElementById("btn-new-game");
const btnToggleKey = document.getElementById("btn-toggle-key");
const btnShowKeyOverlay = document.getElementById("btn-show-key-overlay");
const keyOverlay = document.getElementById("key-overlay");
const keyGridEl = document.getElementById("key-grid");
const btnCloseKeyOverlay = document.getElementById("btn-close-key-overlay");
const modalEl = document.getElementById("modal");
const modalTitleEl = document.getElementById("modal-title");
const modalTextEl = document.getElementById("modal-text");
const btnModalClose = document.getElementById("btn-modal-close");
const btnModalNewGame = document.getElementById("btn-modal-new-game");
const turnTimerEl = document.getElementById("turn-timer");
const turnTimerValueEl = document.getElementById("turn-timer-value");

// ── 工具 ──
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickWords(n) {
  const available = getAvailableWords();
  if (available.length < n) {
    if (available.length > 0) {
      console.warn(`词汇不足，仅有 ${available.length} 个可用词汇，将重新开始计数`);
    }
    usedWords.clear();
    return shuffle(wordPool).slice(0, n);
  }
  return available.slice(0, n);
}

function getAvailableWords() {
  return shuffle(wordPool).filter(w => !usedWords.has(w));
}

function buildColorArray(first) {
  const firstCount = 9;
  const secondCount = 8;
  const colors = [];
  const firstColor = first === COLOR.RED ? COLOR.RED : COLOR.BLUE;
  const secondColor = first === COLOR.RED ? COLOR.BLUE : COLOR.RED;

  for (let i = 0; i < firstCount; i++) colors.push(firstColor);
  for (let i = 0; i < secondCount; i++) colors.push(secondColor);
  for (let i = 0; i < 7; i++) colors.push(COLOR.NEUTRAL);
  colors.push(COLOR.ASSASSIN);

  return shuffle(colors);
}

// ── 游戏 ──
function newGame() {
  resetTurnTimerDisplay();
  hideModal();
  keyPreviewOn = false;
  btnToggleKey.classList.remove("active");
  btnToggleKey.textContent = "密钥预览（房主）";

  firstTeam = Math.random() < 0.5 ? COLOR.RED : COLOR.BLUE;
  const words = pickWords(25);
  words.forEach(w => usedWords.add(w));
  const colors = buildColorArray(firstTeam);

  cells = words.map((word, i) => ({
    word,
    color: colors[i],
    revealed: false,
  }));

  render();
}

function remaining(color) {
  return cells.filter((c) => c.color === color && !c.revealed).length;
}

function renderStats() {
  const firstLabel =
    firstTeam === COLOR.RED
      ? '<strong class="tag-red">红队</strong>'
      : '<strong class="tag-blue">蓝队</strong>';
  firstTeamEl.innerHTML = `先手：${firstLabel}（9 词）`;

  countRedEl.textContent = remaining(COLOR.RED);
  countBlueEl.textContent = remaining(COLOR.BLUE);
  countNeutralEl.textContent = remaining(COLOR.NEUTRAL);
}

function renderBoard() {
  boardEl.innerHTML = "";
  boardEl.classList.toggle("key-preview", keyPreviewOn);

  cells.forEach((cell, index) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "cell";
    el.textContent = cell.word;
    el.dataset.index = String(index);

    if (cell.revealed) {
      el.classList.add("revealed", cell.color);
    } else {
      el.classList.add("hidden", cell.color);
    }

    el.addEventListener("click", () => onCellClick(index));
    boardEl.appendChild(el);
  });

  renderStats();
}

function renderKeyOverlay() {
  keyGridEl.innerHTML = "";
  cells.forEach((cell) => {
    const el = document.createElement("div");
    el.className = `key-cell ${cell.color}`;
    el.title = cell.word;
    keyGridEl.appendChild(el);
  });
}

function render() {
  renderBoard();
  renderKeyOverlay();
}

function onCellClick(index) {
  const cell = cells[index];
  if (cell.revealed) return;

  cell.revealed = true;
  renderBoard();

  if (cell.color === COLOR.ASSASSIN) {
    showModal("刺客！", "猜中了黑色词，本局结束。点击「新一局」重新开始。");
    return;
  }

  const redLeft = remaining(COLOR.RED);
  const blueLeft = remaining(COLOR.BLUE);

  if (redLeft === 0) {
    showModal("红队获胜！", "红队已找出全部词语。");
  } else if (blueLeft === 0) {
    showModal("蓝队获胜！", "蓝队已找出全部词语。");
  }
}

// ── 回合倒计时 ──
function updateTurnTimerDisplay() {
  turnTimerValueEl.textContent = String(turnTimerRemaining);
  turnTimerEl.classList.toggle("warning", turnTimerRemaining > 0 && turnTimerRemaining <= 10);
  turnTimerEl.classList.toggle("expired", turnTimerRemaining === 0);
}

function stopTurnTimer() {
  if (turnTimerInterval !== null) {
    clearInterval(turnTimerInterval);
    turnTimerInterval = null;
  }
  turnTimerEl.classList.remove("running", "warning", "expired");
}

function resetTurnTimerDisplay() {
  stopTurnTimer();
  turnTimerRemaining = TURN_TIMER_SECONDS;
  turnTimerValueEl.textContent = String(TURN_TIMER_SECONDS);
}

function startTurnTimer() {
  stopTurnTimer();
  turnTimerRemaining = TURN_TIMER_SECONDS;
  turnTimerEl.classList.add("running");
  updateTurnTimerDisplay();

  turnTimerInterval = setInterval(() => {
    turnTimerRemaining -= 1;
    updateTurnTimerDisplay();

    if (turnTimerRemaining <= 0) {
      stopTurnTimer();
      turnTimerEl.classList.add("expired");
      turnTimerValueEl.textContent = "时间到";
    }
  }, 1000);
}

// ── UI 事件 ──
function showModal(title, text) {
  modalTitleEl.textContent = title;
  modalTextEl.textContent = text;
  modalEl.classList.add("visible");
}

function hideModal() {
  modalEl.classList.remove("visible");
}

btnNewGame.addEventListener("click", newGame);

turnTimerEl.addEventListener("click", startTurnTimer);

btnToggleKey.addEventListener("click", () => {
  keyPreviewOn = !keyPreviewOn;
  btnToggleKey.classList.toggle("active", keyPreviewOn);
  btnToggleKey.textContent = keyPreviewOn
    ? "关闭密钥预览"
    : "密钥预览（房主）";
  renderBoard();
});

btnShowKeyOverlay.addEventListener("click", () => {
  keyOverlay.classList.add("visible");
});

btnCloseKeyOverlay.addEventListener("click", () => {
  keyOverlay.classList.remove("visible");
});

keyOverlay.addEventListener("click", (e) => {
  if (e.target === keyOverlay) keyOverlay.classList.remove("visible");
});

btnModalClose.addEventListener("click", hideModal);
btnModalNewGame.addEventListener("click", () => {
  hideModal();
  newGame();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    keyOverlay.classList.remove("visible");
    hideModal();
  }
  if (e.key === "k" || e.key === "K") {
    btnToggleKey.click();
  }
  if (e.key === "n" || e.key === "N") {
    if (e.ctrlKey || e.metaKey) return;
    newGame();
  }
});

// ── 启动 ──
async function init() {
  try {
    const res = await fetch("words.json");
    const data = await res.json();
    wordPool = [...new Set(
      data.words
        .map((w) => w.trim())
        .filter((w) => w.length >= 2)
    )];
  } catch {
    wordPool = [
      "苹果", "银行", "北京", "火车", "月亮", "太阳", "熊猫", "凤凰",
      "孔子", "长城", "饺子", "火锅", "春节", "医生", "警察", "老师",
      "国王", "公主", "机器人", "恐龙", "鲸鱼", "玫瑰", "竹子", "葡萄",
      "面包", "蛋糕", "眼镜", "钥匙", "学校", "医院", "飞机", "汽车",
      "火箭", "彩虹", "游泳", "跳舞", "电影", "博物馆", "工厂", "黄金",
      "蜂蜜", "温泉", "爱情", "梦想", "比赛", "金牌", "舞台", "合同",
      "密码", "考试", "拳击", "钓鱼", "指南针", "城堡", "琵琶", "二胡",
      "旗袍", "雨伞", "香水", "牙膏", "创可贴",
    ];
  }

  if (wordPool.length < 25) {
    alert("词库不足 25 个词，请检查 words.json");
    return;
  }

  newGame();
}

init();
