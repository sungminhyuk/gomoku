// Game State Variables
let board = [];
const boardSize = 10;
let difficulty = 'normal';
let gameMode = 'pvc'; // 'pvc' = player vs computer, 'pvp' = player vs player

let computerColor = 'white';
let currentPlayer = 'black'; // black always goes first
let isGameOver = false;
let moveHistory = []; // Array of {row, col, player}
let stoneCount = 0;

// DOM Elements
const introScreen = document.getElementById('intro-screen');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');

const startGameBtn = document.getElementById('start-game-btn');
const undoBtn = document.getElementById('undo-btn');
const restartBtn = document.getElementById('restart-btn');
const exitBtn = document.getElementById('exit-btn');

const rematchBtn = document.getElementById('rematch-btn');
const goHomeBtn = document.getElementById('go-home-btn');

const gameBoard = document.getElementById('game-board');
const panelPlayer = document.getElementById('panel-player');
const panelComputer = document.getElementById('panel-computer');

const resultTitle = document.getElementById('result-title');
const resultMessage = document.getElementById('result-message');
const statDiff = document.getElementById('stat-diff');
const statStones = document.getElementById('stat-stones');
const resultBox = document.querySelector('.result-box');

// Star points configuration for 10x10 board (for aesthetics, placing 4 dots)
const starPoints = [
  { r: 2, c: 2 },
  { r: 2, c: 7 },
  { r: 7, c: 2 },
  { r: 7, c: 7 }
];

// Sound synthesis helper for futuristic laser/blip game sounds
function playSound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (type === 'place-black') {
      // Deep thud for black stone
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.20, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.18);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } else if (type === 'place-white') {
      // Light bright click for white stone
      osc.type = 'sine';
      osc.frequency.setValueAtTime(900, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.14);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } else if (type === 'win') {
      // Retro success arpeggio
      const now = ctx.currentTime;
      osc.type = 'sawtooth';
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.6);
      
      osc.frequency.setValueAtTime(261.63, now); // C4
      osc.frequency.setValueAtTime(329.63, now + 0.1); // E4
      osc.frequency.setValueAtTime(392.00, now + 0.2); // G4
      osc.frequency.setValueAtTime(523.25, now + 0.3); // C5
      osc.frequency.exponentialRampToValueAtTime(1046.50, now + 0.5); // C6
      
      osc.start();
      osc.stop(now + 0.6);
    } else if (type === 'lose') {
      // Sad descending sound
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(80, ctx.currentTime + 0.5);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } else if (type === 'click') {
      // Interface button click
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1000, ctx.currentTime);
      osc.frequency.setValueAtTime(1500, ctx.currentTime + 0.05);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    }
  } catch (e) {
    console.warn("AudioContext is blocked or not supported on this browser.", e);
  }
}

// Initialize Application Events
window.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
});

function setupEventListeners() {
  startGameBtn.addEventListener('click', () => {
    playSound('click');
    const selectedMode = document.querySelector('input[name="gameMode"]:checked').value;
    const selectedDiff = document.querySelector('input[name="difficulty"]:checked').value;
    const selectedColor = document.querySelector('input[name="playerColor"]:checked').value;
    // Set difficulty for AI mode
    difficulty = selectedDiff;
    // Determine game mode and set colors appropriately
    gameMode = selectedMode;
    // Player's chosen color (black or white) determines first player's color
    playerColor = selectedColor; // 'black' or 'white'
    // For both modes, opponent gets opposite color. In PvC, opponent is AI; in PvP, opponent is second human.
    computerColor = playerColor === 'black' ? 'white' : 'black';
    // No need to set computerColor to null; handleComputerTurn will only run in PvC.
    // Start the game screens
    transitionScreen(introScreen, gameScreen);
    initGame(); 
  });

  undoBtn.addEventListener('click', () => {
    playSound('click');
    performUndo();
  });

  restartBtn.addEventListener('click', () => {
    playSound('click');
    initGame();
  });

  exitBtn.addEventListener('click', () => {
    playSound('click');
    transitionScreen(gameScreen, introScreen);
  });

  rematchBtn.addEventListener('click', () => {
    playSound('click');
    transitionScreen(resultScreen, gameScreen);
    initGame();
  });

  goHomeBtn.addEventListener('click', () => {
    playSound('click');
    transitionScreen(resultScreen, introScreen);
  });
}

// Screen Transition utility with fade animations
function transitionScreen(fromScreen, toScreen) {
  fromScreen.classList.remove('active');
  setTimeout(() => {
    toScreen.classList.add('active');
  }, 200);
}

// Game Initialization
function initGame() {
  // Initialize board and state
  board = Array(boardSize).fill(null).map(() => Array(boardSize).fill(0));
  moveHistory = [];
  isGameOver = false;
  stoneCount = 0;
  // Start with the player who selected the color (first human)
  currentPlayer = playerColor;
  
  undoBtn.disabled = true;
  
  // Render clean board
  renderBoard();
  updateTurnPanels();
  
  // If computer mode and computer is BLACK, computer goes first
  if (gameMode === 'pvc' && computerColor === 'black') {
    handleComputerTurn();
  }

}

// Render the 10x10 board structure
function renderBoard() {
  gameBoard.innerHTML = '';
  
  for (let r = 0; r < boardSize; r++) {
    for (let c = 0; c < boardSize; c++) {
      const cell = document.createElement('div');
      cell.classList.add('board-cell');
      cell.dataset.row = r;
      cell.dataset.col = c;
      
      // Star points aesthetics - FIX: use a child <span> to avoid ::before conflict
      const isStarPoint = starPoints.some(pt => pt.r === r && pt.c === c);
      if (isStarPoint) {
        const dot = document.createElement('span');
        dot.classList.add('star-dot');
        cell.appendChild(dot);
      }
      
      // Add preview element on hover
      const preview = document.createElement('div');
      preview.classList.add('stone-preview');
      cell.appendChild(preview);
      
      // Interaction
      cell.addEventListener('click', () => handleCellClick(r, c));
      
      gameBoard.appendChild(cell);
    }
  }
}

// Handle player board interactions
function handleCellClick(row, col) {
  // Ignore clicks if game over or if it's not the player's turn
  if (isGameOver) return;
  if (gameMode === 'pvc' && currentPlayer === computerColor) return;
  if (board[row][col] !== 0) return; // Cell already taken

  // Place stone for the current player
  placeStone(row, col, currentPlayer);

  if (isGameOver) return;

  // Switch turn
  currentPlayer = currentPlayer === 'black' ? 'white' : 'black';
  updateTurnPanels();
  // If in player vs computer mode and it's now computer's turn, trigger AI
  if (gameMode === 'pvc' && currentPlayer === computerColor) {
    handleComputerTurn();
  }
}

// Place a stone on board and trigger win checks
function placeStone(row, col, color) {
  board[row][col] = color;
  stoneCount++;
  moveHistory.push({ row, col, player: color });
  
  // Update DOM Cell
  const cellIndex = row * boardSize + col;
  const cell = gameBoard.children[cellIndex];
  cell.classList.add('taken');
  
  // Remove hover preview
  const preview = cell.querySelector('.stone-preview');
  if (preview) preview.remove();
  
  // Create stone element
  const stone = document.createElement('div');
  stone.classList.add('stone', color);
  cell.appendChild(stone);
  
  // Create ripple shockwave effect
  createRipple(cell, color);
  
  // Sound feedback
  playSound(`place-${color}`);
  
  // Enable undo if player has placed a stone
  if (color === playerColor) {
    undoBtn.disabled = false;
  }
  
  // Win validation
  const winCombination = checkWin(row, col, color);
        if (winCombination) {
          highlightWin(winCombination);
          if (gameMode === 'pvc') {
            // For PvC, determine win/lose based on who placed the stone
            endGame(color === playerColor ? 'win' : 'lose');
          } else {
            // For PvP, pass the winning color to endGame for custom message
            endGame('win', color);
          }
          return;
        } // Draw validation (board full)
  
  if (stoneCount === boardSize * boardSize) {
    endGame('draw');
  }
}

// Visual Wave Effect
function createRipple(cell, color) {
  const ripple = document.createElement('div');
  ripple.classList.add('wave-effect', color);
  ripple.style.left = '50%';
  ripple.style.top = '50%';
  cell.appendChild(ripple);
  
  ripple.addEventListener('animationend', () => {
    ripple.remove();
  });
}

// Win highlight animation triggers - FIX: use CSS filter (gold glow) instead of currentColor
function highlightWin(combo) {
  combo.forEach(pt => {
    const idx = pt.row * boardSize + pt.col;
    const cell = gameBoard.children[idx];
    const stone = cell.querySelector('.stone');
    if (stone) {
      stone.classList.add('winning-stone');
    }
  });
}

// Update player turn headers
function updateTurnPanels() {
  // Update active panel based on current player
  if (currentPlayer === 'black') {
    panelPlayer.classList.add('active');
    panelComputer.classList.remove('active');
  } else {
    panelComputer.classList.add('active');
    panelPlayer.classList.remove('active');
  }

  // Update labels for PvP mode
  if (gameMode === 'pvp') {
    panelPlayer.querySelector('.player-label').textContent = 'PLAYER 1';
    panelComputer.querySelector('.player-label').textContent = 'PLAYER 2';
    // Set avatars for PvP mode
    panelPlayer.querySelector('.avatar').textContent = 'PLAYER';
    panelComputer.querySelector('.avatar').textContent = 'PLAYER';
  } else {
    panelPlayer.querySelector('.player-label').textContent = 'PLAYER';
    panelComputer.querySelector('.player-label').textContent = 'COMPUTER';
    // Set avatars for PvC mode
    panelPlayer.querySelector('.avatar').textContent = 'P';
    panelComputer.querySelector('.avatar').textContent = 'AI';
  }

  // Set status text
  if (gameMode === 'pvc') {
    panelPlayer.querySelector('.player-status').textContent = "YOUR TURN";
    panelComputer.querySelector('.player-status').textContent = "WAITING";
  } else {
    if (currentPlayer === 'black') {
      panelPlayer.querySelector('.player-status').textContent = "YOUR TURN (BLACK)";
      panelComputer.querySelector('.player-status').textContent = "WAITING (WHITE)";
    } else {
      panelPlayer.querySelector('.player-status').textContent = "WAITING (BLACK)";
      panelComputer.querySelector('.player-status').textContent = "YOUR TURN (WHITE)";
    }
  }

  // Update live hover previews on empty board cells for the current player
  const previews = gameBoard.querySelectorAll('.stone-preview');
  previews.forEach(p => {
    p.className = `stone-preview ${currentPlayer}`;
  });
}

// Gomoku Line Evaluator
function checkWin(row, col, color) {
  const directions = [
    { dr: 0, dc: 1 },  // Horizontal
    { dr: 1, dc: 0 },  // Vertical
    { dr: 1, dc: 1 },  // Diagonal Down-Right
    { dr: 1, dc: -1 }  // Diagonal Down-Left
  ];
  
  for (const { dr, dc } of directions) {
    let count = 1;
    const winStones = [{ row, col }];
    
    // Positive direction
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < boardSize && c >= 0 && c < boardSize && board[r][c] === color) {
      count++;
      winStones.push({ row: r, col: c });
      r += dr;
      c += dc;
    }
    
    // Negative direction
    r = row - dr;
    c = col - dc;
    while (r >= 0 && r < boardSize && c >= 0 && c < boardSize && board[r][c] === color) {
      count++;
      winStones.push({ row: r, col: c });
      r -= dr;
      c -= dc;
    }
    
    if (count >= 5) {
      return winStones;
    }
  }
  return null;
}

// Perform Undo: rollbacks last player and computer move
function performUndo() {
  if (moveHistory.length < 2 || isGameOver) return;
  
  // Revert Computer Move
  const compMove = moveHistory.pop();
  board[compMove.row][compMove.col] = 0;
  clearCellDOM(compMove.row, compMove.col);
  stoneCount--;
  
  // Revert Player Move
  const playMove = moveHistory.pop();
  board[playMove.row][playMove.col] = 0;
  clearCellDOM(playMove.row, playMove.col);
  stoneCount--;
  
  // Ensure player's turn
  currentPlayer = playerColor;
  updateTurnPanels();
  
  // Check if we can still undo
  if (moveHistory.length < 2) {
    undoBtn.disabled = true;
  }
}

// Clear a single cell on board DOM
function clearCellDOM(row, col) {
  const idx = row * boardSize + col;
  const cell = gameBoard.children[idx];
  cell.classList.remove('taken');
  
  const stone = cell.querySelector('.stone');
  if (stone) stone.remove();
  
  // Restore hover preview element
  const preview = document.createElement('div');
  preview.classList.add('stone-preview', playerColor);
  cell.appendChild(preview);
}

// Game End flow: handles screens and status display
function endGame(outcome, winnerColor = null) {
  isGameOver = true;
  undoBtn.disabled = true;
  
  // Wait 1.5 seconds for player to admire the winning alignment before showing result page
  setTimeout(() => {
    resultBox.className = 'result-box'; // reset classes
    
    if (gameMode === 'pvp' && outcome === 'win' && winnerColor) {
      // Determine which player won based on color (black = player 1, white = player 2)
      const winnerLabel = winnerColor === 'black' ? 'PLAYER 1' : 'PLAYER 2';
      playSound('win');
      resultTitle.textContent = `${winnerLabel} WINS!`;
      resultMessage.textContent = `축하합니다! ${winnerLabel}가 승리했습니다.`;
      resultBox.classList.add('win');
    } else if (outcome === 'win') {
      playSound('win');
      resultTitle.textContent = "YOU WIN!";
      resultMessage.textContent = "축하합니다! 인공지능을 상대로 완벽한 승리를 거두었습니다.";
      resultBox.classList.add('win');
    } else if (outcome === 'lose') {
      playSound('lose');
      resultTitle.textContent = "AI WINS!";
      resultMessage.textContent = "아쉽습니다! 인공지능이 먼저 오목을 완성했습니다. 다시 도전해 보세요.";
      resultBox.classList.add('lose');
    } else {
      playSound('click');
      resultTitle.textContent = "DRAW GAME";
      resultMessage.textContent = "보드가 가득 찼습니다! 승부를 가리지 못했습니다. 한 판 더 해볼까요?";
      resultBox.classList.add('draw');
    }
    
    // Update stats on result screen
    statDiff.textContent = difficulty.toUpperCase();
    statStones.textContent = `${stoneCount}개`;
    
    transitionScreen(gameScreen, resultScreen);
  }, 1200);
}

// Computer Turn Handling
function handleComputerTurn() {
  if (isGameOver) return;
  
  if (gameMode === 'pvc') {
    // Visual Thinking delay for computer
    setTimeout(() => {
      const move = computeBestMove();
      if (move) {
        placeStone(move.row, move.col, computerColor);
        
        if (!isGameOver) {
          currentPlayer = playerColor;
          updateTurnPanels();
        }
      }
    }, 600); // 600ms latency feels natural
  }

}

// AI Core: Windows heuristic calculation
function computeBestMove() {
  const emptyCells = [];
  
  // 1. Gather all empty cells
  for (let r = 0; r < boardSize; r++) {
    for (let c = 0; c < boardSize; c++) {
      if (board[r][c] === 0) {
        emptyCells.push({ row: r, col: c });
      }
    }
  }
  
  if (emptyCells.length === 0) return null;
  
  // 2. Handle Difficulty Level Deviations
  if (difficulty === 'easy') {
    // Easy mode: 40% chance of a completely random move
    if (Math.random() < 0.4) {
      return emptyCells[Math.floor(Math.random() * emptyCells.length)];
    }
  }
  
  // Normal / Hard heuristic algorithms
  let bestScore = -Infinity;
  let bestMoves = [];
  
  // Defense weight definition: Hard is much more defensive than Normal
  const defenseWeight = difficulty === 'hard' ? 1.4 : 1.1;
  
  for (const cell of emptyCells) {
    const { row, col } = cell;
    
    // Evaluate if placing computer stone
    const attackScore = evaluateSpotScore(row, col, computerColor);
    
    // Evaluate if placing player stone (for blocking)
    const defenseScore = evaluateSpotScore(row, col, playerColor);
    
    // Total utility score of cell
    const score = attackScore + (defenseScore * defenseWeight);
    
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [cell];
    } else if (score === bestScore) {
      bestMoves.push(cell);
    }
  }
  
  // Pick one of the equally best moves
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

// Evaluate a cell by inspecting all possible five-in-a-row lines passing through it
// FIX: oppColor now derived from global playerColor/computerColor (no more hardcoded names)
function evaluateSpotScore(row, col, targetColor) {
  let score = 0;
  const oppColor = targetColor === playerColor ? computerColor : playerColor;
  
  const directions = [
    { dr: 0, dc: 1 },  // Horizontal
    { dr: 1, dc: 0 },  // Vertical
    { dr: 1, dc: 1 },  // Diagonal Down-Right
    { dr: 1, dc: -1 }  // Diagonal Down-Left
  ];
  
  // Check 5-stone window configurations that cover (row, col)
  for (const { dr, dc } of directions) {
    // A 5-stone window can start up to 4 spaces backward in the direction
    for (let offset = -4; offset <= 0; offset++) {
      let validWindow = true;
      let targetCount = 0;
      let emptyCount = 0;
      
      // Verify all 5 slots inside this window
      for (let i = 0; i < 5; i++) {
        const checkRow = row + (offset + i) * dr;
        const checkCol = col + (offset + i) * dc;
        
        // Boundaries validation
        if (checkRow < 0 || checkRow >= boardSize || checkCol < 0 || checkCol >= boardSize) {
          validWindow = false;
          break;
        }
        
        const cellState = board[checkRow][checkCol];
        
        if (checkRow === row && checkCol === col) {
          // This is the active candidate cell, count it as the placed stone
          targetCount++;
        } else if (cellState === targetColor) {
          targetCount++;
        } else if (cellState === 0) {
          emptyCount++;
        } else if (cellState === oppColor) {
          // Blocked window, invalid for five-in-a-row
          validWindow = false;
          break;
        }
      }
      
      if (validWindow) {
        // Score calculation for this 5-stone window based on targetCount
        // (Since it already includes the candidate stone, targetCount ranges from 1 to 5)
        switch (targetCount) {
          case 5:
            score += 100000; // Immediate win (5-in-a-row)
            break;
          case 4:
            score += 8000;  // Open/Close 4-in-a-row (high priority next-step win)
            break;
          case 3:
            score += 800;   // Creating a 3-in-a-row (open double-threes setup)
            break;
          case 2:
            score += 80;    // Potential line setup
            break;
          case 1:
            score += 10;    // Single piece baseline
            break;
        }
      }
    }
  }
  
  return score;
}
