let deck = [];
let userCards = [];
let dealerCards = [];
let floorCards = [];

let userRevealed = []; // 내 패 공개 여부 (사용자가 틀려서 공개된 경우 포함)
let userHit = [];      // 딜러가 맞춘 패 여부
let dealerRevealed = [];

let attempts = 0;
let timeline = [];
let turn = "user";
let dealerAccuracy = 0.4;

let selectedPos = null;
let selectedValue = null;
let selectedColor = null;

// 초기화
function initGame() {
  deck = [];
  for (let i = 0; i <= 13; i++) {
    deck.push({ color: "white", value: i });
    deck.push({ color: "black", value: i });
  }
  deck.push({ color: "white", value: "J" });
  deck.push({ color: "black", value: "J" });

  shuffle(deck);

  // 사용자, 딜러, 바닥패 분배
  userCards = deck.slice(0, 6);
  dealerCards = deck.slice(6, 12);
  floorCards = deck.slice(12);

  // 상태 배열 초기화
  userRevealed = new Array(userCards.length).fill(false);
  userHit = new Array(userCards.length).fill(false);
  dealerRevealed = new Array(dealerCards.length).fill(false);

  // 정렬
  sortWithManyFlags(userCards, [userRevealed, userHit]);
  sortWithManyFlags(dealerCards, [dealerRevealed]);

  // 기본값 초기화
  attempts = 0;
  updateScore();

  // 턴 시작: 사용자
  turn = "user";
  renderAll();
  addTimeline("🔄 사용자 턴 시작");

  // 내 턴 시작할 때도 바닥패를 가져오기
  startTurn();
}

function setDifficulty() {
  const level = document.getElementById("difficulty").value;
  if (level === "easy") {
    dealerAccuracy = 0.2; // 딜러가 잘 못 맞춤
  } else if (level === "normal") {
    dealerAccuracy = 0.4; // 기본값
  } else if (level === "hard") {
    dealerAccuracy = 0.7; // 딜러가 잘 맞춤
  }
  announce(`난이도: ${level} (딜러 정확도 ${dealerAccuracy * 100}%)`);
}

// 카드 정렬 규칙
function sortRule(a, b) {
  if (a.value === "J" && b.value !== "J") return 1;
  if (b.value === "J" && a.value !== "J") return -1;
  if (a.value === "J" && b.value === "J") {
    if (a.color === "black" && b.color === "white") return -1;
    if (a.color === "white" && b.color === "black") return 1;
    return 0;
  }
  if (a.value === b.value) {
    if (a.color === "black" && b.color === "white") return -1;
    if (a.color === "white" && b.color === "black") return 1;
    return 0;
  }
  return a.value - b.value;
}

// 카드와 여러 플래그 배열을 함께 정렬
function sortWithManyFlags(cards, flagsList) {
  // J를 따로 분리
  const jokers = [];
  const nonJokers = [];

  cards.forEach((c, i) => {
    if (c.value === "J") {
      jokers.push({ card: c, flags: flagsList.map(arr => arr[i]) });
    } else {
      nonJokers.push({ card: c, flags: flagsList.map(arr => arr[i]) });
    }
  });

  // 일반 카드만 정렬
  nonJokers.sort((a, b) => {
    if (a.card.value === b.card.value) {
      if (a.card.color === "black" && b.card.color === "white") return -1;
      if (a.card.color === "white" && b.card.color === "black") return 1;
      return 0;
    }
    return a.card.value - b.card.value;
  });

  // J를 랜덤 위치에 삽입
  jokers.forEach(joker => {
    const pos = Math.floor(Math.random() * (nonJokers.length + 1));
    nonJokers.splice(pos, 0, joker);
  });

  // 결과를 다시 cards와 flagsList에 반영
  for (let i = 0; i < nonJokers.length; i++) {
    cards[i] = nonJokers[i].card;
    for (let k = 0; k < flagsList.length; k++) {
      flagsList[k][i] = nonJokers[i].flags[k];
    }
  }
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

// 턴 시작
function startTurn() {
  if (floorCards.length > 0) {
    const card = floorCards.pop();
    if (turn === "user") {
      userCards.push(card);
      userRevealed.push(false);
      userHit.push(false);
      sortWithManyFlags(userCards, [userRevealed, userHit]);
      announce("사용자가 바닥에서 카드를 가져왔습니다.");
      addTimeline("📥 사용자 바닥에서 카드 가져옴");
    } else {
      dealerCards.push(card);
      dealerRevealed.push(false);
      sortWithManyFlags(dealerCards, [dealerRevealed]);
      announce("딜러가 바닥에서 카드를 가져왔습니다.");
      addTimeline("📥 딜러 바닥에서 카드 가져옴");
    }
  }
  renderAll();
}

// 사용자 추측
function makeGuess() {
  if (turn !== "user") {
    announce("지금은 딜러 턴입니다.");
    return;
  }
  if (selectedPos === null || selectedValue === null || selectedColor === null) {
    announce("카드 위치, 숫자, 색깔을 모두 선택하세요.");
    return;
  }

  attempts++;
  updateScore();

  const card = dealerCards[selectedPos];
  const isCorrect =
    card.color === selectedColor &&
    card.value.toString().toUpperCase() === selectedValue.toUpperCase();

  const board = document.getElementById("dealer-board");
  const cardDiv = board.children[selectedPos];

  if (isCorrect) {
    dealerRevealed[selectedPos] = true;
    announce(`정답! 딜러 ${selectedPos}번 패 공개`);
    flash(cardDiv, "flash-green");
    addTimeline(`🎯 사용자: 딜러 ${selectedPos}번 (${card.color} ${card.value}) 맞춤`);
  } else {
    announce("틀렸습니다! 내 패 하나 공개 후 딜러 턴으로 넘어갑니다.");
    flash(cardDiv, "flash-red");
    addTimeline("❌ 사용자: 딜러 패 추측 실패");
    revealRandom(userRevealed); // 틀려서 공개된 패 → 빨간색 표시
    turn = "dealer";
    addTimeline("🔄 딜러 턴 시작");
    startTurn();
    setTimeout(dealerTurn, 400);
  }

  renderAll();
  checkGameEnd();

  selectedPos = null;
  selectedValue = null;
  selectedColor = null;
}

// 딜러 턴
function dealerTurn() {
  if (turn !== "dealer") return;

  const hiddenUser = getHiddenIndices(userRevealed);
  if (hiddenUser.length === 0) return;

  const pos = hiddenUser[Math.floor(Math.random() * hiddenUser.length)];
  const card = userCards[pos];

  let guessColor, guessValue;
  if (Math.random() < dealerAccuracy) {
    guessColor = card.color;
    guessValue = card.value.toString();
  } else {
    guessColor = Math.random() < 0.5 ? "white" : "black";
    guessValue = Math.random() < 0.07 ? "J" : String(Math.floor(Math.random() * 14));
  }

  const isCorrect =
    card.color === guessColor &&
    card.value.toString().toUpperCase() === guessValue.toUpperCase();

  if (isCorrect) {
    userRevealed[pos] = true;
    userHit[pos] = true;
    announce(`딜러가 사용자 ${pos}번 패(${card.color} ${card.value})를 맞췄습니다.`);
    addTimeline(`🎯 딜러: 사용자 ${pos}번 (${card.color} ${card.value}) 맞춤`);
  } else {
    announce("딜러가 틀렸습니다. 사용자 턴으로 넘어갑니다.");
    addTimeline("❌ 딜러: 사용자 패 추측 실패");
  }

  turn = "user";
  addTimeline("🔄 사용자 턴 시작");

  // 사용자 턴 시작 시 바닥패 가져오기
  startTurn();

  renderAll();
  checkGameEnd();
}

// 보드 렌더링
function renderBoard(containerId, cards, flags) {
  const board = document.getElementById(containerId);
  board.innerHTML = "";

  cards.forEach((card, idx) => {
    const div = document.createElement("div");
    div.classList.add("card", card.color);

    if (containerId === "dealer-board") {
      div.onclick = () => {
        selectedPos = idx;
        Array.from(board.children).forEach(c => c.classList.remove("selected"));
        div.classList.add("selected");
      };
      div.textContent = flags[idx] ? card.value : "?";
    } else if (containerId === "user-board") {
      div.classList.add("open", card.color);
      div.textContent = card.value;

      // 색상 표시 구분
      div.classList.remove("user-reveal", "dealer-hit");
      if (userRevealed[idx] && !userHit[idx]) {
        div.classList.add("user-reveal"); // 빨간색: 사용자가 틀려서 공개된 패
      }
      if (userHit[idx]) {
        div.classList.add("dealer-hit");  // 파란색: 딜러가 맞춘 패
      }
    }

    board.appendChild(div);
  });
}

// 숫자/색 버튼
function initInputButtons() {
  const numDiv = document.getElementById("number-buttons");
  numDiv.innerHTML = "";

  // 첫 줄: 0~7
  const row1 = document.createElement("div");
  row1.classList.add("button-row");
  for (let i = 0; i <= 7; i++) {
    const btn = document.createElement("button");
    btn.textContent = i;
    btn.onclick = () => {
      selectedValue = i.toString();
      clearSelection(numDiv);   // 전체 숫자 버튼에서 선택 해제
      btn.classList.add("selected");
    };
    row1.appendChild(btn);
  }
  numDiv.appendChild(row1);

  // 둘째 줄: 8~13 + J
  const row2 = document.createElement("div");
  row2.classList.add("button-row");
  for (let i = 8; i <= 13; i++) {
    const btn = document.createElement("button");
    btn.textContent = i;
    btn.onclick = () => {
      selectedValue = i.toString();
      clearSelection(numDiv);   // 전체 숫자 버튼에서 선택 해제
      btn.classList.add("selected");
    };
    row2.appendChild(btn);
  }
  const jBtn = document.createElement("button");
  jBtn.textContent = "J";
  jBtn.onclick = () => {
    selectedValue = "J";
    clearSelection(numDiv);     // 전체 숫자 버튼에서 선택 해제
    jBtn.classList.add("selected");
  };
  row2.appendChild(jBtn);

  numDiv.appendChild(row2);

  // 색 버튼은 그대로
  const colorDiv = document.getElementById("color-buttons");
  colorDiv.innerHTML = "";
  ["white", "black"].forEach(c => {
    const btn = document.createElement("button");
    btn.textContent = c;
    btn.onclick = () => {
      selectedColor = c;
      clearSelection(colorDiv); // 색 버튼 그룹만 초기화
      btn.classList.add("selected");
    };
    colorDiv.appendChild(btn);
  });
}

function clearSelection(container) {
  // container 안의 모든 버튼에서 selected 제거
  Array.from(container.querySelectorAll("button")).forEach(b => b.classList.remove("selected"));
}

function getHiddenIndices(flags) {
  return flags.map((r, i) => (r ? null : i)).filter(i => i !== null);
}

function revealRandom(flags) {
  const hidden = getHiddenIndices(flags);
  if (hidden.length === 0) return;
  const idx = hidden[Math.floor(Math.random() * hidden.length)];
  flags[idx] = true;
}

function flash(el, className) {
  if (!el) return;
  el.classList.add(className);
  setTimeout(() => el.classList.remove(className), 500);
}

function renderAll() {
  renderBoard("user-board", userCards, userRevealed);
  renderBoard("dealer-board", dealerCards, dealerRevealed);
  renderFloor();
  updateTimeline();
  initInputButtons();
}

function renderFloor() {
  const board = document.getElementById("floor-board");
  board.innerHTML = "";

  // 첫 줄: 9장
  const row1 = document.createElement("div");
  row1.classList.add("floor-row");
  for (let i = 0; i < Math.min(9, floorCards.length); i++) {
    const card = floorCards[i];
    const div = document.createElement("div");
    div.classList.add("card", card.color);
    div.textContent = "?";
    row1.appendChild(div);
  }
  board.appendChild(row1);

  // 둘째 줄: 나머지 8장
  const row2 = document.createElement("div");
  row2.classList.add("floor-row");
  for (let i = 9; i < Math.min(17, floorCards.length); i++) {
    const card = floorCards[i];
    const div = document.createElement("div");
    div.classList.add("card", card.color);
    div.textContent = "?";
    row2.appendChild(div);
  }
  board.appendChild(row2);
}

function announce(text) {
  const msg = document.getElementById("message");
  msg.textContent = text;
}

function updateScore() {
  document.getElementById("score").textContent = `시도 횟수: ${attempts}`;
}

function checkGameEnd() {
  const userAllRevealed = userRevealed.filter(x => x).length === userCards.length;
  const dealerAllRevealed = dealerRevealed.filter(x => x).length === dealerCards.length;

  if (dealerAllRevealed && userAllRevealed) {
    announce("양측 모두 공개되었습니다. 무승부!");
    addTimeline(`⚖️ 무승부 - 시도 ${attempts}`);
    return true;
  } else if (dealerAllRevealed) {
    announce(`🎉 사용자 승리! 딜러 패를 모두 맞췄습니다. (시도 ${attempts})`);
    addTimeline(`🏆 사용자 승리 - 시도 ${attempts}`);
    return true;
  } else if (userAllRevealed) {
    announce(`💥 딜러 승리! 사용자의 모든 패가 공개되었습니다. (시도 ${attempts})`);
    addTimeline(`🏆 딜러 승리 - 시도 ${attempts}`);
    return true;
  }
  return false;
}

function addTimeline(event) {
  const time = new Date().toLocaleTimeString();
  timeline.push(`[${time}] ${event}`);
  updateTimeline();
}

function updateTimeline() {
  const timelineDiv = document.getElementById("timeline");
  timelineDiv.innerHTML = timeline.slice().reverse().map(e => `<div>${e}</div>`).join("");
}

window.onload = () => {
  initGame();
  initInputButtons();
};