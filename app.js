"use strict";

/* ---- Card model ---------------------------------------------------------- */

// Suits in conventional display order, with symbol + color.
const SUITS = [
  { key: "S", symbol: "♠", color: "black", name: "spades" },
  { key: "H", symbol: "♥", color: "red", name: "hearts" },
  { key: "D", symbol: "♦", color: "red", name: "diamonds" },
  { key: "C", symbol: "♣", color: "black", name: "clubs" },
];

// Ranks high-to-low for display. `points` is the high-card value (0 for spot cards).
const RANKS = [
  { key: "A", label: "A", points: 4 },
  { key: "K", label: "K", points: 3 },
  { key: "Q", label: "Q", points: 2 },
  { key: "J", label: "J", points: 1 },
  { key: "T", label: "10", points: 0 },
  { key: "9", label: "9", points: 0 },
  { key: "8", label: "8", points: 0 },
  { key: "7", label: "7", points: 0 },
  { key: "6", label: "6", points: 0 },
  { key: "5", label: "5", points: 0 },
  { key: "4", label: "4", points: 0 },
  { key: "3", label: "3", points: 0 },
  { key: "2", label: "2", points: 0 },
];

function buildDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  return deck;
}

// Fisher-Yates shuffle (in place).
function shuffle(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Deal 13 cards, grouped by suit, each suit sorted high-to-low.
function dealHand() {
  const cards = shuffle(buildDeck()).slice(0, 13);
  const bySuit = SUITS.map((suit) => ({
    suit,
    cards: cards
      .filter((c) => c.suit.key === suit.key)
      .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank)),
  }));
  const hcp = cards.reduce((sum, c) => sum + c.rank.points, 0);
  return { bySuit, hcp };
}

/* ---- HCP breakdown ------------------------------------------------------- */

// Build a string like "♠A (4) + ♥K (3) + ♣J (1) = 8" from the honor cards.
function breakdownText(bySuit, hcp) {
  const honors = [];
  for (const group of bySuit) {
    for (const c of group.cards) {
      if (c.rank.points > 0) {
        honors.push(`${c.suit.symbol}${c.rank.label} (${c.rank.points})`);
      }
    }
  }
  if (honors.length === 0) return "No honor cards — a flat 0.";
  return `${honors.join(" + ")} = ${hcp}`;
}

/* ---- Rendering ----------------------------------------------------------- */

const handEl = document.getElementById("hand");

function renderHand(bySuit, { showHonors = false } = {}) {
  handEl.innerHTML = "";
  for (const group of bySuit) {
    const row = document.createElement("div");
    row.className = "suit-row";

    const label = document.createElement("span");
    label.className = `suit-label ${group.suit.color}`;
    label.textContent = group.suit.symbol;
    row.appendChild(label);

    if (group.cards.length === 0) {
      const voidEl = document.createElement("span");
      voidEl.className = "card void";
      voidEl.textContent = "void";
      row.appendChild(voidEl);
    } else {
      for (const c of group.cards) {
        const card = document.createElement("div");
        card.className = `card ${c.suit.color}`;
        if (showHonors && c.rank.points > 0) card.classList.add("honor");

        const rank = document.createElement("span");
        rank.className = "rank";
        rank.textContent = c.rank.label;

        const pip = document.createElement("span");
        pip.className = "pip";
        pip.textContent = c.suit.symbol;

        card.append(rank, pip);
        row.appendChild(card);
      }
    }
    handEl.appendChild(row);
  }
}

/* ---- Session state + stats ----------------------------------------------- */

const BEST_KEY = "bridgeHcp.bestStreak";

const stats = {
  streak: 0,
  best: readBest(),
  hands: 0,
  correct: 0,
};

function readBest() {
  const raw = Number(localStorage.getItem(BEST_KEY));
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

function saveBest() {
  try {
    localStorage.setItem(BEST_KEY, String(stats.best));
  } catch (_) {
    /* localStorage may be unavailable (private mode / file://); ignore. */
  }
}

const els = {
  streak: document.getElementById("stat-streak"),
  best: document.getElementById("stat-best"),
  accuracy: document.getElementById("stat-accuracy"),
  hands: document.getElementById("stat-hands"),
};

function renderStats() {
  els.streak.textContent = stats.streak;
  els.best.textContent = stats.best;
  els.hands.textContent = stats.hands;
  els.accuracy.textContent =
    stats.hands === 0 ? "—" : `${Math.round((stats.correct / stats.hands) * 100)}%`;
}

/* ---- Game flow ----------------------------------------------------------- */

const guessInput = document.getElementById("guess");
const form = document.getElementById("guess-form");
const checkBtn = document.getElementById("check-btn");
const nextBtn = document.getElementById("next-btn");
const resultEl = document.getElementById("result");
const breakdownEl = document.getElementById("breakdown");

let current = null; // { bySuit, hcp }
let answered = false;

function newHand() {
  current = dealHand();
  answered = false;
  renderHand(current.bySuit, { showHonors: false });
  resultEl.textContent = "";
  resultEl.className = "result";
  breakdownEl.textContent = "";
  guessInput.value = "";
  guessInput.disabled = false;
  checkBtn.hidden = false;
  nextBtn.hidden = true;
  guessInput.focus();
}

function checkGuess() {
  if (answered || current === null) return;

  const raw = guessInput.value.trim();
  if (raw === "") {
    resultEl.textContent = "Enter a number first.";
    resultEl.className = "result";
    guessInput.focus();
    return;
  }
  const guess = Number(raw);

  answered = true;
  stats.hands += 1;
  const correct = guess === current.hcp;
  if (correct) {
    stats.correct += 1;
    stats.streak += 1;
    if (stats.streak > stats.best) {
      stats.best = stats.streak;
      saveBest();
    }
    resultEl.textContent = `✓ Correct — ${current.hcp} points`;
    resultEl.className = "result good";
  } else {
    stats.streak = 0;
    resultEl.textContent = `✗ You said ${guess} — it was ${current.hcp}`;
    resultEl.className = "result bad";
  }

  breakdownEl.textContent = breakdownText(current.bySuit, current.hcp);
  renderHand(current.bySuit, { showHonors: true });
  renderStats();

  guessInput.disabled = true;
  checkBtn.hidden = true;
  nextBtn.hidden = false;
  nextBtn.focus();
}

/* ---- Events -------------------------------------------------------------- */

form.addEventListener("submit", (e) => {
  e.preventDefault();
  // While a hand is revealed, the form's Enter acts as "next hand".
  if (answered) {
    newHand();
  } else {
    checkGuess();
  }
});

nextBtn.addEventListener("click", newHand);

// "N" deals a new hand once the current one is answered.
document.addEventListener("keydown", (e) => {
  if (answered && (e.key === "n" || e.key === "N")) {
    newHand();
  }
});

/* ---- Boot ---------------------------------------------------------------- */

renderStats();
newHand();
