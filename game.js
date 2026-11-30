(() => {
  "use strict";

  const bug = document.getElementById("bug");
  const maze = document.getElementById("maze");
  const mazeBoard = document.getElementById("mazeBoard");
  const mazeBug = document.getElementById("mazeBug");
  const scoreEl = document.getElementById("score");
  const highEl = document.getElementById("high");
  const livesEl = document.getElementById("lives");
  const delayEl = document.getElementById("delay");
  const instructions = document.getElementById("instructions");
  const restartBtn = document.getElementById("restartBtn");
  const modeButtons = [...document.querySelectorAll(".mode-option")];

  const HOME_ROW = ["F", "J", "D", "K", "S", "L", "A", "G", "H"];
  const TOP_ROW = ["E", "I", "R", "U", "T", "Y", "W", "O", "Q", "P"];
  const BOTTOM_ROW = ["C", "M", "V", "N", "X", "Z", "B"];

  const baseDelay = 2500;
  const minDelay = 650;
  const speedGrowth = 1.07;
  const startSize = 140;
  const minSize = 56;

  let score = 0;
  let highScore = Number(localStorage.getItem("ktb_high") || 0);
  let misses = 0;
  let hitSinceMove = false;
  let gameOver = false;
  let mode = "killthebug";
  let currentLetter = "";
  let timer;
  let mazeX = 0;
  let mazeY = 0;

  highEl.textContent = highScore;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function getDelay() {
    return Math.max(minDelay, Math.round(baseDelay / Math.pow(speedGrowth, score)));
  }

  function getBugSize() {
    return Math.max(minSize, Math.round(startSize / Math.pow(1.07, score)));
  }

  function updateHud() {
    scoreEl.textContent = score;
    if (score > highScore) {
      highScore = score;
      localStorage.setItem("ktb_high", highScore);
      highEl.textContent = highScore;
    }
    const left = Math.max(0, 3 - misses);
    livesEl.textContent = "❤️".repeat(left) + "🖤".repeat(misses);
    delayEl.textContent = getDelay();
  }

  function confinedPosition(size) {
    const margin = 12;
    const topSafe = mode === "killthebug" || mode === "typebug" ? 82 : 8;
    const bottomSafe = 52;
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const maxX = Math.max(margin, width - size - margin);
    const maxY = Math.max(topSafe, height - size - bottomSafe);
    return {
      x: clamp(margin + Math.random() * (maxX - margin), margin, maxX),
      y: clamp(topSafe + Math.random() * (maxY - topSafe), topSafe, maxY)
    };
  }

  function pickTypingLetter() {
    let pool = HOME_ROW;
    if (score >= 12) pool = [...HOME_ROW, ...TOP_ROW, ...BOTTOM_ROW];
    else if (score >= 5) pool = [...HOME_ROW, ...TOP_ROW];

    let next = pool[Math.floor(Math.random() * pool.length)];
    if (next === currentLetter && pool.length > 1) {
      next = pool[(pool.indexOf(next) + 1) % pool.length];
    }
    currentLetter = next;
  }

  function renderBug() {
    if (gameOver) return;
    if (mode === "typebug") {
      bug.innerHTML = `<div>👾</div><div class="key-tag">${currentLetter}</div>`;
    } else {
      bug.textContent = "👾";
    }
  }

  function popConfetti(x, y, big = false) {
    const pieces = big ? ["🎉", "✨", "🎊", "💥", "🌟", "🎈"] : ["🎉", "✨", "🎊", "💥"];
    pieces.forEach((ch, i) => {
      const c = document.createElement("span");
      c.textContent = ch;
      c.style.cssText = `position:fixed;left:${x}px;top:${y}px;font-size:${big ? 38 : 22}px;pointer-events:none;z-index:100000;transition:transform ${big ? 1.5 : 0.75}s ease-out,opacity ${big ? 1.5 : 0.75}s ease-out`;
      document.body.appendChild(c);
      const angle = i / pieces.length * Math.PI * 2;
      const spread = big ? 75 : 28;
      requestAnimationFrame(() => {
        c.style.transform = `translate(${Math.cos(angle) * spread}px,${Math.sin(angle) * spread - 25}px) scale(1.3)`;
        c.style.opacity = "0";
      });
      setTimeout(() => c.remove(), big ? 1550 : 800);
    });
  }

  function moveBugNow() {
    if (mode === "bugmaze") return;
    const size = getBugSize();
    bug.style.fontSize = size + "px";
    const pos = confinedPosition(size);
    bug.style.left = pos.x + "px";
    bug.style.top = pos.y + "px";
    hitSinceMove = false;
    if (mode === "typebug") {
      pickTypingLetter();
      renderBug();
    }
  }

  function endGame() {
    gameOver = true;
    clearTimeout(timer);
    const rect = bug.getBoundingClientRect();
    bug.style.display = "grid";
    bug.style.width = "170px";
    bug.style.height = "170px";
    bug.innerHTML = `<div>🏆</div><div style="position:absolute;bottom:-34px;font-size:24px;color:#dc2626;text-shadow:2px 2px 0 #0f172a">GAME OVER</div>`;
    bug.style.left = clamp(rect.left, 12, window.innerWidth - 182) + "px";
    bug.style.top = clamp(rect.top, 82, window.innerHeight - 220) + "px";
    popConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2, true);
  }

  function scheduleNextMove() {
    if (gameOver || mode === "bugmaze") return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!hitSinceMove) {
        misses++;
        updateHud();
        if (misses >= 3) {
          endGame();
          return;
        }
      }
      moveBugNow();
      scheduleNextMove();
    }, getDelay());
  }

  function registerHit(x, y) {
    if (gameOver) return;
    hitSinceMove = true;
    score++;
    popConfetti(x, y, false);
    updateHud();
    moveBugNow();
    scheduleNextMove();
  }

  function resetMaze() {
    mazeX = 0;
    mazeY = 0;
    mazeBug.style.left = mazeX + "px";
    mazeBug.style.top = mazeY + "px";
  }

  function placeMazeBug() {
    const maxX = Math.max(0, mazeBoard.clientWidth - mazeBug.offsetWidth);
    const maxY = Math.max(0, mazeBoard.clientHeight - mazeBug.offsetHeight);
    const x = 12 + Math.random() * (maxX - 24);
    const y = 12 + Math.random() * (maxY - 24);
    mazeX = clamp(x, 0, maxX);
    mazeY = clamp(y, 0, maxY);
    mazeBug.style.left = mazeX + "px";
    mazeBug.style.top = mazeY + "px";
  }

  function setMode(nextMode) {
    mode = nextMode;
    modeButtons.forEach(button => button.classList.toggle("active", button.dataset.mode === mode));
    initGame();
  }

  function initGame() {
    clearTimeout(timer);
    score = 0;
    misses = 0;
    hitSinceMove = false;
    gameOver = false;

    const mazeActive = mode === "bugmaze";
    maze.style.display = mazeActive ? "grid" : "none";
    bug.style.display = mazeActive ? "none" : "grid";

    if (mazeActive) {
      instructions.innerHTML = "<strong>BUG MAZE:</strong> Use the arrow keys or WASD to catch the 👾. Each catch moves it to a new spot.";
      resetMaze();
      placeMazeBug();
    } else {
      instructions.innerHTML = mode === "typebug"
        ? "<strong>TYPEBUG:</strong> Press the letter shown on the bug. It starts with home-row keys and adds more letters as you score."
        : "<strong>KILL THE BUG:</strong> Click or tap the moving 👾. Three missed rounds end the game.";
      bug.style.width = startSize + "px";
      bug.style.height = startSize + "px";
      bug.style.fontSize = startSize + "px";
      bug.style.transform = "none";
      bug.style.opacity = "1";
      bug.style.left = "90px";
      bug.style.top = "110px";
      if (mode === "typebug") pickTypingLetter();
      renderBug();
      scheduleNextMove();
    }
    updateHud();
  }

  bug.addEventListener("click", event => {
    if (mode === "killthebug") registerHit(event.clientX, event.clientY);
  });

  window.addEventListener("keydown", event => {
    if (gameOver) return;

    if (mode === "typebug") {
      if (event.key.toUpperCase() === currentLetter) {
        const rect = bug.getBoundingClientRect();
        registerHit(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
      return;
    }

    if (mode === "bugmaze") {
      const key = event.key.toLowerCase();
      const boardRect = mazeBoard.getBoundingClientRect();
      const maxX = Math.max(0, boardRect.width - mazeBug.offsetWidth);
      const maxY = Math.max(0, boardRect.height - mazeBug.offsetHeight);
      const step = 18;
      if (key === "arrowleft" || key === "a") mazeX -= step;
      else if (key === "arrowright" || key === "d") mazeX += step;
      else if (key === "arrowup" || key === "w") mazeY -= step;
      else if (key === "arrowdown" || key === "s") mazeY += step;
      else return;

      event.prevent.preventDefault;
      mazeX = clamp(mazeX, 0, maxX);
      mazeY = clamp(mazeY, 0, maxY);
      mazeBug.style.left = mazeX + "px";
      mazeBug.style.top = mazeY + "px";

      const distance = Math.hypot(mazeX - mazeBug.offsetLeft, mazeY - mazeBug.offsetTop);
    }
  });

  modeButtons.forEach(button => button.addEventListener("click", () => setMode(button.dataset.mode)));
  restartBtn.addEventListener("click", () => initGame());

  window.addEventListener("resize", () => {
    if (mode === "bugmaze") placeMazeBug();
    else if (!gameOver) moveBugNow();
  });

  initGame();
})();
