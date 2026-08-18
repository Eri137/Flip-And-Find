const SYMBOL_POOL = [
  "🍕", "🎮", "🚀", "🐙", "🌈", "🎧", "🍩", "🦊",
  "🐳", "🎲", "🍉", "🌵", "🎸", "🛸", "🍔", "🦄",
  "🎯", "🐸", "🍪", "🚁", "🦋", "🍎", "🧩", "🥑",
  "🍄", "🐢", "🎃", "🍦", "🚲", "⚡", "🐝", "🎈",
];

const DIFFICULTIES = {
  easy: { size: 4, pairs: 8 },
  medium: { size: 6, pairs: 18 },
  hard: { size: 8, pairs: 32 },
};

let state = {
  difficulty: "easy",
  gridSize: 4,
  cards: [],
  flipped: [],
  matchedCount: 0,
  moves: 0,
  timerInterval: null,
  seconds: 0,
  locked: false,
};

const cardElements = new Map();

const boardEl = document.getElementById("board");
const movesEl = document.getElementById("moves");
const timerEl = document.getElementById("timer");
const bestEl = document.getElementById("best");
const restartBtn = document.getElementById("restart");
const winOverlay = document.getElementById("winOverlay");
const winStats = document.getElementById("winStats");
const playAgainBtn = document.getElementById("playAgain");
const difficultyEl = document.getElementById("difficulty");

// Fisher-Yates shuffle
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function buildDeck(pairCount) {
  const symbols = SYMBOL_POOL.slice(0, pairCount);
  const pairs = [...symbols, ...symbols];
  return shuffle(pairs).map((symbol, index) => ({
    id: index,
    symbol,
    isFlipped: false,
    isMatched: false,
    isMismatched: false,
  }));
}

// Build the board's DOM once per game. After this, we only ever toggle
// classes on these same elements — never recreate them — so CSS
// transitions/animations have something to animate *from*.
function createBoard() {
  boardEl.innerHTML = "";
  boardEl.dataset.size = state.gridSize;
  cardElements.clear();

  state.cards.forEach((card) => {
    const cardEl = document.createElement("div");
    cardEl.className = "card";
    cardEl.innerHTML = `
      <div class="card-inner">
        <div class="card-face card-back"></div>
        <div class="card-face card-front">${card.symbol}</div>
      </div>
    `;

    cardEl.addEventListener("click", () => handleCardClick(card.id));
    boardEl.appendChild(cardEl);
    cardElements.set(card.id, cardEl);
  });
}

// Sync one card's element to match its current state. This is the only
// place that touches a card's classList after createBoard() runs.
function updateCardEl(card) {
  const el = cardElements.get(card.id);
  if (!el) return;
  el.classList.toggle("flipped", card.isFlipped);
  el.classList.toggle("matched", card.isMatched);
  el.classList.toggle("shake", card.isMismatched);
}

function handleCardClick(id) {
  if (state.locked) return;

  const card = state.cards.find((c) => c.id === id);
  if (!card || card.isFlipped || card.isMatched) return;

  if (state.timerInterval === null) startTimer();

  card.isFlipped = true;
  state.flipped.push(card);
  updateCardEl(card);

  if (state.flipped.length === 2) {
    state.moves++;
    movesEl.textContent = state.moves;
    checkForMatch();
  }
}

function checkForMatch() {
  const [first, second] = state.flipped;

  if (first.symbol === second.symbol) {
    first.isMatched = true;
    second.isMatched = true;
    state.matchedCount += 2;
    state.flipped = [];
    updateCardEl(first);
    updateCardEl(second);

    if (state.matchedCount === state.cards.length) {
      endGame();
    }
  } else {
    state.locked = true;
    first.isMismatched = true;
    second.isMismatched = true;
    updateCardEl(first);
    updateCardEl(second);

    setTimeout(() => {
      first.isFlipped = false;
      second.isFlipped = false;
      first.isMismatched = false;
      second.isMismatched = false;
      state.flipped = [];
      state.locked = false;
      updateCardEl(first);
      updateCardEl(second);
    }, 750);
  }
}

function startTimer() {
  state.seconds = 0;
  state.timerInterval = setInterval(() => {
    state.seconds++;
    timerEl.textContent = `${state.seconds}s`;
  }, 1000);
}

function stopTimer() {
  clearInterval(state.timerInterval);
  state.timerInterval = null;
}

function endGame() {
  stopTimer();
  maybeSaveBest();
  winStats.textContent = `${state.moves} moves, ${state.seconds} seconds.`;
  winOverlay.classList.add("show");
  fireConfetti();
}

function fireConfetti() {
  const canvas = document.getElementById("confettiCanvas");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#4f46e5", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4"];
  const particles = Array.from({ length: 160 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.4,
    size: 5 + Math.random() * 5,
    color: colors[Math.floor(Math.random() * colors.length)],
    speedY: 2 + Math.random() * 3,
    speedX: -2 + Math.random() * 4,
    rotation: Math.random() * 360,
    spin: -8 + Math.random() * 16,
  }));

  let frame = 0;
  const totalFrames = 220;

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((p) => {
      p.x += p.speedX;
      p.y += p.speedY;
      p.rotation += p.spin;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    frame++;
    if (frame < totalFrames) {
      requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  tick();
}

function bestKey() {
  return `memoryMatchBest_${state.difficulty}`;
}

function loadBest() {
  const raw = localStorage.getItem(bestKey());
  return raw ? JSON.parse(raw) : null;
}

function saveBest(data) {
  localStorage.setItem(bestKey(), JSON.stringify(data));
}

function maybeSaveBest() {
  const best = loadBest();
  if (!best || state.moves < best.moves) {
    saveBest({ moves: state.moves, seconds: state.seconds });
  }
  displayBest();
}

function displayBest() {
  const best = loadBest();
  bestEl.textContent = best ? `${best.moves} moves / ${best.seconds}s` : "--";
}

function resetGame(difficulty = state.difficulty) {
  stopTimer();

  const config = DIFFICULTIES[difficulty];
  state = {
    difficulty,
    gridSize: config.size,
    cards: buildDeck(config.pairs),
    flipped: [],
    matchedCount: 0,
    moves: 0,
    timerInterval: null,
    seconds: 0,
    locked: false,
  };

  movesEl.textContent = "0";
  timerEl.textContent = "0s";
  winOverlay.classList.remove("show");
  createBoard();
  displayBest();
}

restartBtn.addEventListener("click", () => resetGame());
playAgainBtn.addEventListener("click", () => resetGame());

difficultyEl.addEventListener("click", (event) => {
  const btn = event.target.closest(".diff-btn");
  if (!btn) return;

  difficultyEl.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  resetGame(btn.dataset.difficulty);
});

resetGame();
