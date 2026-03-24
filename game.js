// ─────────────────────────────────────────────
//  BODMAS Bus Jam — Game Logic  (fully fixed)
// ─────────────────────────────────────────────

// ── Level data ────────────────────────────────
const LEVELS = [
  {
    name: "Level 1 – Easy Route",
    tip: "Only + and −? Work left to right!",
    expressions: [
      "8 + 3 - 2",
      "12 - 4 + 5",
      "7 + 2 - 6",
      "15 - 7 + 3",
      "4 + 9 - 6"
    ]
  },
  {
    name: "Level 2 – Busy Crossroad",
    tip: "× and ÷ go BEFORE + and −.",
    expressions: [
      "6 + 2 * 4 - 1",
      "18 / 3 + 5",
      "9 - 6 / 3 + 2",
      "3 * 4 + 2 - 5",
      "20 / 4 + 3 * 2"
    ]
  },
  {
    name: "Level 3 – Bracket Bridge",
    tip: "Solve the INSIDE of ( ) first, always.",
    expressions: [
      "(6 + 2) * 3 - 4",
      "7 + (8 / 4) * 5",
      "(9 - 3) + 2 * 4",
      "3 * (5 - 2) + 1",
      "(10 + 2) / 3 - 1"
    ]
  },
  {
    name: "Level 4 – Nested Tunnel",
    tip: "Innermost brackets come first, then work outward.",
    expressions: [
      "2 * (3 + (8 / 4)) - 1",
      "((12 - 4) / 2) + 5",
      "5 + (6 * (7 - 5))",
      "(3 + (2 * 4)) - 5",
      "((9 - 3) / 3) + 4"
    ]
  },
  {
    name: "Level 5 – Master Highway",
    tip: "Orders (^) come AFTER brackets but BEFORE ×, ÷, +, −.",
    expressions: [
      "2 ^ 3 + (6 / 2) * 4 - 1",
      "3 * (2 ^ 2 + (9 - 3))",
      "(2 + 1) ^ 2 + (8 / (4 - 2))",
      "4 ^ 2 - (3 * 2 + 1)",
      "2 ^ 3 * (5 - 3) + 1"
    ]
  }
];

// ── BODMAS operator metadata ───────────────────
const OPERATOR_INFO = {
  "^": { label: "Orders (^)",        code: "O", color: "#ff5d8f", rule: "Orders/Exponent — compute powers first (after brackets)." },
  "/": { label: "Division (÷)",      code: "D", color: "#f94144", rule: "Division — same level as Multiplication; go left to right." },
  "*": { label: "Multiplication (×)", code: "M", color: "#f8961e", rule: "Multiplication — same level as Division; go left to right." },
  "+": { label: "Addition (+)",       code: "A", color: "#43aa8b", rule: "Addition — same level as Subtraction; go left to right." },
  "-": { label: "Subtraction (−)",    code: "S", color: "#3a86ff", rule: "Subtraction — same level as Addition; go left to right." }
};

// Precedence groups (same-group = same priority → pick leftmost)
// Higher index = lower priority
const PRECEDENCE = [
  ["^"],        // highest
  ["/", "*"],   // ×÷ equally
  ["+", "-"]    // +− equally
];

// ── DOM cache ──────────────────────────────────
const dom = {
  playerName:            document.getElementById("playerName"),
  startBtn:              document.getElementById("startBtn"),
  restartBtn:            document.getElementById("restartBtn"),
  hintBtn:               document.getElementById("hintBtn"),
  setupMessage:          document.getElementById("setupMessage"),
  dbStatusPanel:         document.getElementById("dbStatusPanel"),
  dbStatusMessage:       document.getElementById("dbStatusMessage"),
  scoreValue:            document.getElementById("scoreValue"),
  livesValue:            document.getElementById("livesValue"),
  levelValue:            document.getElementById("levelValue"),
  expressionCount:       document.getElementById("expressionCount"),
  streakValue:           document.getElementById("streakValue"),
  progressBar:           document.getElementById("progressBar"),
  progressFill:          document.getElementById("progressFill"),
  localLeaderboard:      document.getElementById("localLeaderboard"),
  levelTitle:            document.getElementById("levelTitle"),
  levelTip:              document.getElementById("levelTip"),
  currentExpressionText: document.getElementById("currentExpressionText"),
  road:                  document.getElementById("road"),
  roadObstacles:         document.getElementById("roadObstacles"),
  expressionLane:        document.getElementById("expressionLane"),
  dispatchZone:          document.getElementById("dispatchZone"),
  statusMessage:         document.getElementById("statusMessage"),
  ruleBadge:             document.getElementById("ruleBadge"),
  ruleBadgeText:         document.getElementById("ruleBadgeText"),
  stepsPanel:            document.getElementById("stepsPanel"),
  nextExpressionBtn:     document.getElementById("nextExpressionBtn"),
  endModal:              document.getElementById("endModal"),
  endTitle:              document.getElementById("endTitle"),
  endSummary:            document.getElementById("endSummary"),
  submitScoreBtn:        document.getElementById("submitScoreBtn"),
  saveLocalBtn:          document.getElementById("saveLocalBtn"),
  closeModalBtn:         document.getElementById("closeModalBtn"),
  submitMessage:         document.getElementById("submitMessage"),
  confettiCanvas:        document.getElementById("confettiCanvas"),
  tutorialModal:         document.getElementById("tutorialModal"),
  tutorialCloseBtn:      document.getElementById("tutorialCloseBtn"),
  tutorialNextBtn:       document.getElementById("tutorialNextBtn"),
  tutorialPrevBtn:       document.getElementById("tutorialPrevBtn"),
  tutorialSlides:        document.querySelectorAll(".tutorial-slide"),
  tutorialDots:          document.querySelectorAll(".tut-dot"),
  tutorialPage:          document.getElementById("tutorialPage")
};

const LOCAL_SCORES_KEY = "bodmas_local_scores";
const TUTORIAL_SEEN_KEY = "bodmas_tutorial_seen";

const state = {
  playerName: "",
  score: 0,
  lives: 3,
  levelIndex: 0,
  expressionIndex: 0,
  currentRawExpression: "",
  tokens: [],
  gameActive: false,
  interactionLocked: false,
  dragTokenId: null,
  stepsHistory: [],
  streak: 0,
  tutorialPage: 0
};

let tokenIdCounter = 0;

// ── Init ───────────────────────────────────────
function init() {
  bindEvents();
  if (dom.endModal) dom.endModal.hidden = true;
  if (dom.tutorialModal) dom.tutorialModal.hidden = true;
  updateHud();
  renderLocalLeaderboard();
  resizeConfettiCanvas();
  window.addEventListener("resize", resizeConfettiCanvas);

  // Show tutorial on first load
  if (!localStorage.getItem(TUTORIAL_SEEN_KEY)) {
    showTutorial();
  }
}

// ── Event binding ──────────────────────────────
function bindEvents() {
  dom.startBtn.addEventListener("click", startGame);
  dom.restartBtn.addEventListener("click", restartGame);
  dom.nextExpressionBtn.addEventListener("click", loadNextExpression);
  dom.submitScoreBtn.addEventListener("click", submitScore);
  dom.saveLocalBtn.addEventListener("click", saveLocalScoreFromState);
  dom.hintBtn.addEventListener("click", showHint);
  dom.closeModalBtn.addEventListener("click", () => { dom.endModal.hidden = true; });

  // Tutorial controls
  if (dom.tutorialCloseBtn) {
    dom.tutorialCloseBtn.addEventListener("click", closeTutorial);
  }
  if (dom.tutorialNextBtn) {
    dom.tutorialNextBtn.onclick = tutorialNext;
  }
  if (dom.tutorialPrevBtn) {
    dom.tutorialPrevBtn.onclick = tutorialPrev;
  }
  if (dom.tutorialDots) {
    dom.tutorialDots.forEach((dot, i) => {
      dot.addEventListener("click", () => goTutorialPage(i));
    });
  }

  // Drag-and-drop dispatch zone
  dom.dispatchZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dom.dispatchZone.classList.add("over");
  });
  dom.dispatchZone.addEventListener("dragleave", () => {
    dom.dispatchZone.classList.remove("over");
  });
  dom.dispatchZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dom.dispatchZone.classList.remove("over");
    const tokenId = e.dataTransfer.getData("text/plain");
    handleOperationSelection(tokenId);
  });
}

// ── Tutorial ───────────────────────────────────
function showTutorial() {
  goTutorialPage(0);
  dom.tutorialModal.hidden = false;
}

function closeTutorial() {
  dom.tutorialModal.hidden = true;
  localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
}

function goTutorialPage(idx) {
  state.tutorialPage = idx;
  dom.tutorialSlides.forEach((slide, i) => {
    slide.hidden = i !== idx;
  });
  dom.tutorialDots.forEach((dot, i) => {
    dot.classList.toggle("active", i === idx);
  });
  if (dom.tutorialPage) {
    dom.tutorialPage.textContent = `${idx + 1} / ${dom.tutorialSlides.length}`;
  }
  if (dom.tutorialPrevBtn) dom.tutorialPrevBtn.disabled = idx === 0;
  if (dom.tutorialNextBtn) {
    const isLast = idx === dom.tutorialSlides.length - 1;
    dom.tutorialNextBtn.textContent = isLast ? "Play!" : "Next →";
    if (isLast) {
      dom.tutorialNextBtn.onclick = closeTutorial;
    } else {
      dom.tutorialNextBtn.onclick = tutorialNext;
    }
  }
}

function tutorialNext() {
  if (state.tutorialPage < dom.tutorialSlides.length - 1) {
    goTutorialPage(state.tutorialPage + 1);
  }
}

function tutorialPrev() {
  if (state.tutorialPage > 0) {
    goTutorialPage(state.tutorialPage - 1);
  }
}

// ── Game control ───────────────────────────────
function startGame() {
  const name = dom.playerName.value.trim();
  if (!/^[a-zA-Z0-9 ]{1,20}$/.test(name)) {
    dom.setupMessage.textContent = "Use 1–20 letters, numbers, or spaces.";
    return;
  }
  state.playerName   = name;
  state.score        = 0;
  state.lives        = 3;
  state.levelIndex   = 0;
  state.expressionIndex = 0;
  state.gameActive   = true;
  state.stepsHistory = [];
  state.streak       = 0;

  dom.setupMessage.textContent = "";
  hideDbStatus();
  dom.endModal.hidden = true;
  dom.submitMessage.textContent = "";
  dom.restartBtn.disabled = false;
  dom.nextExpressionBtn.hidden = true;
  dom.hintBtn.disabled = false;

  updateStatus("Pick the correct operator bus following BODMAS order.", false);
  loadExpression();
}

function restartGame() {
  if (!state.playerName) {
    dom.setupMessage.textContent = "Enter a player name and press Start Game.";
    return;
  }
  state.gameActive = false;
  startGame();
}

// ── BODMAS logic (FIXED) ───────────────────────

/**
 * Find the innermost bracket pair that still contains an operator.
 */
function getInnermostRange(tokens) {
  let maxDepth = 0;
  let depth = 0;
  const stack = [];
  const ranges = [];

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].value === "(") {
      stack.push(i);
      depth++;
      maxDepth = Math.max(maxDepth, depth);
    } else if (tokens[i].value === ")") {
      const start = stack.pop();
      if (typeof start === "number") ranges.push({ start, end: i, depth });
      depth = Math.max(0, depth - 1);
    }
  }

  const deepest = ranges
    .filter(r => r.depth === maxDepth)
    .sort((a, b) => a.start - b.start);

  for (const r of deepest) {
    const hasOp = tokens.slice(r.start + 1, r.end).some(t => t.type === "operator");
    if (hasOp) return r;
  }
  return null;
}

/**
 * Find the next operator to resolve within [start, end] (inclusive).
 * Respects BODMAS: higher-priority groups first; within the same group, leftmost wins.
 */
function findOperatorByPriority(tokens, start, end) {
  for (const group of PRECEDENCE) {
    // Scan left-to-right, pick first match in this group
    for (let i = start; i <= end; i++) {
      const t = tokens[i];
      if (t && t.type === "operator" && group.includes(t.value)) {
        return { token: t, index: i };
      }
    }
  }
  return null;
}

/**
 * Determine the next operation the player must select.
 */
function findNextOperation(tokens) {
  const range = getInnermostRange(tokens);
  if (range) {
    const op = findOperatorByPriority(tokens, range.start + 1, range.end - 1);
    if (op) {
      return {
        ...op,
        inBracket: true,
        reason: `"${op.token.value}" is inside brackets — brackets go first!`,
        ruleText: OPERATOR_INFO[op.token.value].rule
      };
    }
  }

  const op = findOperatorByPriority(tokens, 0, tokens.length - 1);
  if (!op) return null;

  return {
    ...op,
    inBracket: false,
    reason: `${OPERATOR_INFO[op.token.value].label} comes next in BODMAS order (left→right for same priority).`,
    ruleText: OPERATOR_INFO[op.token.value].rule
  };
}

function applyOperation(tokens, opIndex) {
  const left  = Number(tokens[opIndex - 1].value);
  const right = Number(tokens[opIndex + 1].value);
  const op    = tokens[opIndex].value;

  let result;
  switch (op) {
    case "^": result = left ** right; break;
    case "/": result = left / right;  break;
    case "*": result = left * right;  break;
    case "+": result = left + right;  break;
    default:  result = left - right;
  }

  const rounded = Number.isInteger(result) ? result : Number(result.toFixed(2));
  const next = [...tokens];
  next.splice(opIndex - 1, 3, {
    id: String(tokenIdCounter++),
    value: String(rounded),
    type: "number"
  });

  return {
    tokens: cleanupSolvedBrackets(next),
    stepText: `${left} ${op === "*" ? "×" : op === "/" ? "÷" : op} ${right} = ${rounded}`
  };
}

function cleanupSolvedBrackets(tokens) {
  const cleaned = [...tokens];
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < cleaned.length - 2; i++) {
      if (cleaned[i].value === "(" && cleaned[i+1].type === "number" && cleaned[i+2].value === ")") {
        cleaned.splice(i, 3, cleaned[i + 1]);
        changed = true;
        break;
      }
    }
  }
  return cleaned;
}

function isExpressionSolved(tokens) {
  return tokens.filter(t => t.type === "operator").length === 0;
}

// ── Expression loading ─────────────────────────
function loadExpression() {
  const level = LEVELS[state.levelIndex];
  const expression = level.expressions[state.expressionIndex];

  state.currentRawExpression = expression;
  state.tokens = tokenizeExpression(expression);
  state.stepsHistory = [];
  state.interactionLocked = false;

  dom.levelTitle.textContent = level.name;
  if (dom.levelTip) dom.levelTip.textContent = "💡 " + level.tip;
  dom.currentExpressionText.textContent = `Expression: ${renderExpressionText(state.tokens)}`;
  dom.stepsPanel.innerHTML = "";
  updateRuleBadge(null);
  renderRoadObstacles();
  renderTokens();
  updateHud();
  updateProgressBar();
}

function loadNextExpression() {
  if (!state.gameActive) return;
  dom.nextExpressionBtn.hidden = true;
  state.expressionIndex++;

  if (state.expressionIndex >= LEVELS[state.levelIndex].expressions.length) {
    state.levelIndex++;
    state.expressionIndex = 0;
    state.score += 150;
    burstConfetti();

    if (state.levelIndex >= LEVELS.length) {
      finishGame(true);
      return;
    }
    state.lives = Math.min(5, state.lives + 1);
    updateStatus(`🎉 Level complete! Bonus 150 pts. Next level unlocked!`, false);
  }
  loadExpression();
}

function finishGame(won) {
  state.gameActive = false;
  state.interactionLocked = true;
  dom.endTitle.textContent = won ? "🏆 You Cleared All Routes!" : "💥 Bus Jam Crash!";
  const totalLevels = state.levelIndex + (won ? 0 : 1);
  dom.endSummary.innerHTML =
    `<strong>${state.playerName}</strong><br>
     Final Score: <strong>${state.score}</strong><br>
     Level Reached: <strong>${Math.min(totalLevels, LEVELS.length)}</strong><br>
     Best Streak: <strong>${state.streak}× combo</strong>`;
  dom.endModal.hidden = false;
  dom.submitMessage.textContent = "";
  if (won) burstConfetti();
}

// ── Tokeniser ──────────────────────────────────
function tokenizeExpression(expression) {
  const parts = expression.match(/\d+(?:\.\d+)?|[()+\-*/^]/g) || [];
  let opSeed = 0;
  return parts.map(part => {
    const token = { id: String(tokenIdCounter++), value: part, type: "number" };
    if (part === "(" || part === ")") {
      token.type = "bracket";
    } else if (OPERATOR_INFO[part]) {
      token.type = "operator";
      token.operatorCode = OPERATOR_INFO[part].code;
      token.operatorColor = OPERATOR_INFO[part].color;
      token.lane = (opSeed % 3) + 1;
      opSeed++;
    }
    return token;
  });
}

function renderExpressionText(tokens) {
  return tokens.map(t => {
    if (t.value === "*") return "×";
    if (t.value === "/") return "÷";
    return t.value;
  }).join(" ");
}

// ── Render ─────────────────────────────────────
function renderTokens() {
  dom.expressionLane.innerHTML = "";
  document.querySelectorAll("[data-op-buses]").forEach(c => (c.innerHTML = ""));

  state.tokens.forEach(token => {
    const el = document.createElement("div");
    el.classList.add("token");
    el.dataset.tokenId = token.id;

    if (token.type === "number") {
      el.classList.add("number");
      el.innerHTML = `<span class="token-head"><span>NUM</span></span><span class="token-symbol">${token.value}</span>`;
      dom.expressionLane.appendChild(el);

    } else if (token.type === "bracket") {
      el.classList.add("bracket");
      el.innerHTML = `<span class="token-head"><span>GATE</span></span><span class="token-symbol">${token.value}</span>`;
      dom.expressionLane.appendChild(el);

    } else if (token.type === "operator") {
      const info = OPERATOR_INFO[token.value];
      const symDisplay = token.value === "*" ? "×" : token.value === "/" ? "÷" : token.value;
      const tokenIdx = state.tokens.findIndex(t => t.id === token.id);
      const leftVal  = tokenIdx > 0 ? renderExpressionText([state.tokens[tokenIdx - 1]]) : "?";
      const rightVal = tokenIdx < state.tokens.length - 1 ? renderExpressionText([state.tokens[tokenIdx + 1]]) : "?";

      el.classList.add("operator", `operator-${token.operatorCode}`, "op-bus");
      el.draggable = true;
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", `${info.label} operator bus`);
      el.innerHTML =
        `<span class="token-head"><span>${info.label}</span></span>` +
        `<span class="token-symbol">${leftVal} <em>${symDisplay}</em> ${rightVal}</span>`;

      el.addEventListener("click", () => handleOperationSelection(token.id));
      el.addEventListener("dragstart", e => {
        state.dragTokenId = token.id;
        e.dataTransfer.setData("text/plain", token.id);
        el.classList.add("dragging");
      });
      el.addEventListener("dragend", () => {
        state.dragTokenId = null;
        el.classList.remove("dragging");
      });

      const container = document.querySelector(`[data-op-buses="${token.lane}"]`);
      if (container) container.appendChild(el);
    }
  });
}

function renderRoadObstacles() {
  if (!dom.roadObstacles) return;
  dom.roadObstacles.innerHTML = "";
  const count = Math.min(6, state.levelIndex + 3);
  for (let i = 0; i < count; i++) {
    const obs = document.createElement("span");
    obs.className = "road-obstacle";
    obs.style.setProperty("--lane-top", `${18 + (i % 3) * 24}%`);
    obs.style.setProperty("--x", `${8 + (i % 2) * 28}px`);
    obs.style.setProperty("--dur", `${1.1 + (i % 3) * 0.4}s`);
    obs.style.setProperty("--delay", `${(i * 0.55) % 2.8}s`);
    dom.roadObstacles.appendChild(obs);
  }
}

// ── Select handler (FIXED – no wrong-lane gate) ─
function handleOperationSelection(tokenId) {
  if (!state.gameActive || state.interactionLocked) return;

  const expected = findNextOperation(state.tokens);
  if (!expected) return;

  const clickedIndex = state.tokens.findIndex(t => t.id === tokenId);
  if (clickedIndex < 0) return;

  const clickedToken = state.tokens[clickedIndex];
  if (clickedToken.type !== "operator") return;        // can only pick operators

  const tokenEl = document.querySelector(`[data-token-id="${tokenId}"]`);

  // ── WRONG answer ──────────────────────────────
  if (clickedToken.id !== expected.token.id) {
    if (tokenEl) {
      tokenEl.classList.add("wrong");
      setTimeout(() => tokenEl.classList.remove("wrong"), 450);
    }
    triggerObstacleCrash();
    if (dom.road) {
      dom.road.classList.add("crash-flash");
      setTimeout(() => dom.road.classList.remove("crash-flash"), 500);
    }

    state.lives--;
    state.score = Math.max(0, state.score - 10);
    state.streak = 0;
    updateHud();
    updateStatus(`💥 Crash! ${expected.reason}`, true);
    showRuleBadge(expected);

    if (state.lives <= 0) {
      // Brief pause so player sees the message, then end
      state.interactionLocked = true;
      setTimeout(() => finishGame(false), 900);
    }
    return;
  }

  // ── CORRECT answer ────────────────────────────
  state.interactionLocked = true;
  state.streak++;
  const streakBonus = state.streak > 2 ? state.streak * 5 : 0;
  state.score += 20 + state.levelIndex * 6 + streakBonus;
  updateStatus("✅ Perfect! Dispatching the priority bus…", false);
  showRuleBadge(expected);

  if (tokenEl) tokenEl.classList.add("active-glow");

  setTimeout(() => {
    if (tokenEl) {
      tokenEl.classList.remove("active-glow");
      tokenEl.classList.add("drive-off", "solve-pop");
    }

    setTimeout(() => {
      const result = applyOperation(state.tokens, clickedIndex);
      state.tokens = result.tokens;
      state.stepsHistory.push(result.stepText);
      renderStep(result.stepText);
      updateStatus(
        streakBonus > 0
          ? `🔥 ${state.streak}× Streak! ${result.stepText}  (+${streakBonus} bonus)`
          : `✅ ${result.stepText}`,
        false
      );

      state.interactionLocked = false;
      dom.currentExpressionText.textContent = `Expression: ${renderExpressionText(state.tokens)}`;
      updateHud();
      renderTokens();

      if (isExpressionSolved(state.tokens)) {
        const finalValue = state.tokens[0]?.value ?? "?";
        updateStatus(`🎉 Solved! Final answer = ${finalValue}`, false);
        dom.nextExpressionBtn.hidden = false;
        burstConfetti();
        state.interactionLocked = true;
        updateRuleBadge(null);
      }
    }, 270);
  }, 420);
}

// ── Hint ───────────────────────────────────────
function showHint() {
  if (!state.gameActive || state.interactionLocked) return;
  const expected = findNextOperation(state.tokens);
  if (!expected) return;

  const targetEl = document.querySelector(`[data-token-id="${expected.token.id}"]`);
  if (targetEl) {
    targetEl.classList.add("hint-glow");
    setTimeout(() => targetEl.classList.remove("hint-glow"), 2200);
  }
  updateStatus(`💡 Hint: ${expected.reason}`, false);
  showRuleBadge(expected);
  // Small score penalty for using hint
  state.score = Math.max(0, state.score - 5);
  state.streak = 0;
  updateHud();
}

// ── Rule badge ─────────────────────────────────
function showRuleBadge(opInfo) {
  if (!dom.ruleBadge || !dom.ruleBadgeText) return;
  if (!opInfo) { dom.ruleBadge.hidden = true; return; }
  dom.ruleBadgeText.textContent = opInfo.ruleText;
  dom.ruleBadge.style.borderColor = OPERATOR_INFO[opInfo.token.value].color;
  dom.ruleBadge.hidden = false;
}

function updateRuleBadge(opInfo) {
  if (!dom.ruleBadge) return;
  if (!opInfo) { dom.ruleBadge.hidden = true; return; }
  showRuleBadge(opInfo);
}

// ── Crash effect ───────────────────────────────
function triggerObstacleCrash() {
  if (!dom.roadObstacles) return;
  dom.roadObstacles.querySelectorAll(".road-obstacle").forEach(obs => {
    obs.classList.add("crash");
    setTimeout(() => obs.classList.remove("crash"), 450);
  });
}

// ── Step panel ─────────────────────────────────
function renderStep(text) {
  const p = document.createElement("p");
  p.className = "step-item";
  p.textContent = `Step ${state.stepsHistory.length}: ${text}`;
  dom.stepsPanel.appendChild(p);
  dom.stepsPanel.scrollTop = dom.stepsPanel.scrollHeight;
}

// ── HUD ────────────────────────────────────────
function updateHud() {
  dom.scoreValue.textContent = state.score;
  dom.livesValue.textContent = Math.max(0, state.lives);
  dom.levelValue.textContent = state.levelIndex + 1;
  if (dom.streakValue) dom.streakValue.textContent = state.streak + "×";

  const level = LEVELS[state.levelIndex];
  const total = level ? level.expressions.length : 0;
  dom.expressionCount.textContent = `${Math.min(state.expressionIndex + 1, total)} / ${total}`;

  // Hearts for lives
  const maxLives = 5;
  let hearts = "";
  for (let i = 0; i < maxLives; i++) {
    hearts += i < state.lives ? "❤️" : "🖤";
  }
  dom.livesValue.textContent = hearts;
}

function updateProgressBar() {
  if (!dom.progressFill) return;
  const totalExpressions = LEVELS.reduce((s, l) => s + l.expressions.length, 0);
  let done = 0;
  for (let li = 0; li < state.levelIndex; li++) done += LEVELS[li].expressions.length;
  done += state.expressionIndex;
  const pct = Math.round((done / totalExpressions) * 100);
  dom.progressFill.style.width = `${pct}%`;
  dom.progressFill.textContent = `${pct}%`;
}

function updateStatus(msg, isError) {
  dom.statusMessage.textContent = msg;
  dom.statusMessage.classList.toggle("status-error", isError);
  dom.statusMessage.classList.toggle("status-ok", !isError);
}

// ── DB status helpers ──────────────────────────
function showDbStatus(msg) {
  if (!dom.dbStatusPanel) return;
  dom.dbStatusMessage.textContent = msg;
  dom.dbStatusPanel.hidden = false;
}
function hideDbStatus() {
  if (!dom.dbStatusPanel) return;
  dom.dbStatusPanel.hidden = true;
  dom.dbStatusMessage.textContent = "No database errors.";
}

// ── Score persistence ──────────────────────────
async function submitScore() {
  if (!state.playerName) return;
  dom.submitScoreBtn.disabled = true;
  dom.submitMessage.textContent = "Submitting score…";
  hideDbStatus();

  const entry = {
    name: state.playerName,
    score: state.score,
    level: Math.min(state.levelIndex + 1, LEVELS.length),
    createdAt: new Date().toISOString()
  };

  try {
    const response = await fetch("save_score.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry)
    });

    // 501 = Live Server (no PHP), 404 = file missing → fall back gracefully
    if (response.status === 501 || response.status === 404 || response.status === 405) {
      throw new Error("php_unavailable");
    }

    const text = await response.text();
    let data = null;
    try { data = JSON.parse(text); } catch (_) {}

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || `Server error (HTTP ${response.status})`);
    }

    dom.submitMessage.textContent = "✅ Score submitted to server leaderboard!";
    persistLocalScore(entry);
    renderLocalLeaderboard();

  } catch (err) {
    // Always save locally regardless of error
    persistLocalScore(entry);
    renderLocalLeaderboard();

    if (err.message === "php_unavailable") {
      // Friendly message — no PHP running, that's fine
      dom.submitMessage.textContent =
        "💾 Saved locally! (PHP server not running — open leaderboard.html to see scores)";
    } else {
      // Network or other error
      dom.submitMessage.textContent =
        `⚠️ Server unavailable — score saved locally instead. Open leaderboard.html to view.`;
    }
  } finally {
    dom.submitScoreBtn.disabled = false;
  }
}

function saveLocalScoreFromState() {
  if (!state.playerName) {
    dom.submitMessage.textContent = "Enter a player name and finish a game first.";
    return;
  }
  persistLocalScore({ name: state.playerName, score: state.score, level: Math.min(state.levelIndex + 1, LEVELS.length), createdAt: new Date().toISOString() });
  renderLocalLeaderboard();
  dom.submitMessage.textContent = "✅ Saved to local leaderboard.";
}

function getLocalScores() {
  try { const raw = localStorage.getItem(LOCAL_SCORES_KEY); return Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : []; }
  catch (_) { return []; }
}

function persistLocalScore(entry) {
  const scores = getLocalScores();
  scores.push(entry);
  scores.sort((a, b) => Number(b.score) - Number(a.score) || String(b.createdAt).localeCompare(String(a.createdAt)));
  localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(scores.slice(0, 20)));
}

function renderLocalLeaderboard() {
  if (!dom.localLeaderboard) return;
  const scores = getLocalScores().slice(0, 10);
  if (!scores.length) {
    dom.localLeaderboard.innerHTML = "<li>No local scores yet — finish a game to see your score here.</li>";
    return;
  }
  dom.localLeaderboard.innerHTML = scores
    .map((e, i) => `<li><span class="lb-rank">#${i + 1}</span> ${e.name} — <strong>${e.score} pts</strong> (Level ${e.level})</li>`)
    .join("");
}

// ── Confetti ───────────────────────────────────
function resizeConfettiCanvas() {
  const c = dom.confettiCanvas;
  c.width  = window.innerWidth;
  c.height = window.innerHeight;
}

function burstConfetti() {
  const canvas = dom.confettiCanvas;
  const ctx = canvas.getContext("2d");
  const colors = ["#ff6b6b", "#ffd60a", "#3a86ff", "#43aa8b", "#f8961e", "#ff5d8f", "#a7c957"];
  const pieces = Array.from({ length: 110 }, () => ({
    x:      Math.random() * canvas.width,
    y:      -20 - Math.random() * 120,
    size:   5 + Math.random() * 9,
    speedY: 2.5 + Math.random() * 4,
    speedX: -2 + Math.random() * 4,
    rot:    Math.random() * 360,
    rotV:   -3 + Math.random() * 6,
    color:  colors[Math.floor(Math.random() * colors.length)]
  }));

  let frame = 0;
  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      p.x += p.speedX;
      p.y += p.speedY;
      p.rot += p.rotV;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    frame++;
    if (frame < 90) requestAnimationFrame(animate);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  animate();
}

// ── Start ──────────────────────────────────────
init();
