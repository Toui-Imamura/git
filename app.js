// シンプルなオセロ（Reversi）実装
const BOARD_SIZE = 8;
const boardEl = document.getElementById('board');
const turnEl = document.getElementById('turn');
const blackScoreEl = document.getElementById('black-score');
const whiteScoreEl = document.getElementById('white-score');
const messageEl = document.getElementById('message');
const modeSelect = document.getElementById('mode');
const cpuColorSelect = document.getElementById('cpuColor');
const cpuColorLabel = document.getElementById('cpuColorLabel');
const thinkLabel = document.getElementById('thinkLabel');
const thinkTimeInput = document.getElementById('thinkTime');

let board = [];
let turn = 'black'; // 'black' or 'white'
let mode = 'pvp';
let cpuColor = null; // 'black' or 'white' when PVC

// Zobrist hashing for transposition table
const zobrist = (function(){
  const rnd = () => (Math.floor(Math.random()*2**32) >>> 0);
  const table = [];
  for(let r=0;r<BOARD_SIZE;r++){
    table[r]=[];
    for(let c=0;c<BOARD_SIZE;c++){
      table[r][c] = {black: rnd(), white: rnd()};
    }
  }
  return table;
})();
let currentHash = 0;

function computeHash(){
  let h=0;
  for(let r=0;r<BOARD_SIZE;r++) for(let c=0;c<BOARD_SIZE;c++){
    const v = board[r][c];
    if(v==='black') h ^= zobrist[r][c].black;
    else if(v==='white') h ^= zobrist[r][c].white;
  }
  currentHash = h >>> 0;
}

const tt = new Map(); // transposition table: hash -> {depth,value,move}

function initBoard(){
  board = Array.from({length:BOARD_SIZE},()=>Array(BOARD_SIZE).fill(null));
  board[3][3] = 'white';
  board[3][4] = 'black';
  board[4][3] = 'black';
  board[4][4] = 'white';
}

function render(){
  boardEl.innerHTML = '';
  const valid = getValidMoves(turn);
  for(let r=0;r<BOARD_SIZE;r++){
    for(let c=0;c<BOARD_SIZE;c++){
      const cell = document.createElement('div');
      cell.className = 'cell';
      const val = board[r][c];
      if(val === 'black') cell.classList.add('black');
      else if(val === 'white') cell.classList.add('white');
      else cell.classList.add('empty');

      if(valid.some(p=>p[0]===r && p[1]===c)) cell.classList.add('valid');

      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.addEventListener('click', onCellClick);
      boardEl.appendChild(cell);
    }
  }
  updateScores();
  turnEl.textContent = turn === 'black' ? '黒' : '白';

  // If mode is PVC and it's CPU's turn, trigger AI move
  if(mode === 'pvc' && cpuColor === turn){
    const think = Number(thinkTimeInput.value) || 1200;
    messageEl.textContent = 'CPU が思考中...';
    setTimeout(()=>computeAndPlayAI(think), 50);
  }
}

function onCellClick(e){
  const r = Number(e.currentTarget.dataset.r);
  const c = Number(e.currentTarget.dataset.c);
  const valid = getValidMoves(turn);
  if(!valid.some(p=>p[0]===r && p[1]===c)) return;
  placePiece(r,c,turn);
  const next = turn === 'black' ? 'white' : 'black';
  turn = next;
  if(getValidMoves(turn).length === 0){
    if(getValidMoves(opposite(turn)).length === 0){
      // 両者パス → 終了
      showResult();
      render();
      return;
    }
    messageEl.textContent = (turn==='black'?'黒':'白') + ' は打てる場所がありません。自動でパスします。';
    setTimeout(()=>{ messageEl.textContent=''; turn = opposite(turn); render(); }, 900);
    return;
  }
  messageEl.textContent = '';
  render();
}

function opposite(t){ return t==='black'?'white':'black'; }

function placePiece(r,c,color){
  const flips = collectFlips(r,c,color);
  if(flips.length===0) return false;
  board[r][c] = color;
  for(const [fr,fc] of flips) board[fr][fc] = color;
  return true;
}

function collectFlips(r,c,color){
  if(board[r][c] !== null) return [];
  const dirs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  const flips = [];
  for(const [dr,dc] of dirs){
    let rr = r+dr, cc = c+dc;
    const line = [];
    while(rr>=0 && rr<BOARD_SIZE && cc>=0 && cc<BOARD_SIZE && board[rr][cc] === opposite(color)){
      line.push([rr,cc]);
      rr += dr; cc += dc;
    }
    if(line.length>0 && rr>=0 && rr<BOARD_SIZE && cc>=0 && cc<BOARD_SIZE && board[rr][cc] === color){
      flips.push(...line);
    }
  }
  return flips;
}

function getValidMoves(color){
  const moves = [];
  for(let r=0;r<BOARD_SIZE;r++) for(let c=0;c<BOARD_SIZE;c++){
    if(board[r][c] === null && collectFlips(r,c,color).length>0) moves.push([r,c]);
  }
  return moves;
}

function updateScores(){
  let b=0,w=0;
  for(let r=0;r<BOARD_SIZE;r++) for(let c=0;c<BOARD_SIZE;c++){
    if(board[r][c]==='black') b++;
    if(board[r][c]==='white') w++;
  }
  blackScoreEl.textContent = b;
  whiteScoreEl.textContent = w;
}

function showResult(){
  const b = Number(blackScoreEl.textContent);
  const w = Number(whiteScoreEl.textContent);
  if(b>w) messageEl.textContent = `ゲーム終了 — 黒の勝ち (${b} : ${w})`;
  else if(w>b) messageEl.textContent = `ゲーム終了 — 白の勝ち (${b} : ${w})`;
  else messageEl.textContent = `ゲーム終了 — 引き分け (${b} : ${w})`;
}

document.getElementById('restart').addEventListener('click', ()=>{ initBoard(); turn='black'; messageEl.textContent=''; render(); });
document.getElementById('pass').addEventListener('click', ()=>{
  if(getValidMoves(turn).length>0){ messageEl.textContent = '打てる場所があります。パスできません。'; setTimeout(()=>messageEl.textContent='',900); return; }
  turn = opposite(turn);
  render();
});

modeSelect.addEventListener('change', (e)=>{
  mode = e.target.value;
  cpuColorLabel.style.display = mode === 'pvc' ? '' : 'none';
  thinkLabel.style.display = mode === 'pvc' ? '' : 'none';
  if(mode === 'pvp') cpuColor = null;
  render();
});
cpuColorSelect.addEventListener('change', e=>{ cpuColor = e.target.value; render(); });

// Initialize CPU defaults
cpuColor = cpuColorSelect ? cpuColorSelect.value : null;

// --- AI implementation ---
function computeAndPlayAI(thinkMillis){
  // iterative deepening with alpha-beta
  computeHash();
  const start = Date.now();
  const timeLimit = start + Math.max(100, thinkMillis);
  let bestMove = null;
  let bestDepthReached = 0;
  for(let depth=2; depth<=8; depth++){
    const res = negamaxRoot(depth, timeLimit);
    if(res && Date.now() < timeLimit){
      bestMove = res.move;
      bestDepthReached = depth;
    } else {
      break;
    }
    // small pause to yield UI
  }
  if(bestMove){
    placePiece(bestMove[0], bestMove[1], turn);
    turn = opposite(turn);
    messageEl.textContent = '';
    render();
  } else {
    // no move — pass
    turn = opposite(turn);
    messageEl.textContent = '';
    render();
  }
}

// Positional weights for evaluation (corners high, adjacent negative, edges positive)
const POS_WEIGHTS = [
  [120,-20,20,5,5,20,-20,120],
  [-20,-40,-5,-5,-5,-5,-40,-20],
  [20,-5,15,3,3,15,-5,20],
  [5,-5,3,3,3,3,-5,5],
  [5,-5,3,3,3,3,-5,5],
  [20,-5,15,3,3,15,-5,20],
  [-20,-40,-5,-5,-5,-5,-40,-20],
  [120,-20,20,5,5,20,-20,120]
];

function evaluate(color){
  // weighted positional + mobility
  let score = 0;
  let myCount=0, oppCount=0;
  for(let r=0;r<BOARD_SIZE;r++) for(let c=0;c<BOARD_SIZE;c++){
    const v = board[r][c];
    if(v===color){ score += POS_WEIGHTS[r][c]; myCount++; }
    else if(v===opposite(color)){ score -= POS_WEIGHTS[r][c]; oppCount++; }
  }
  const myMoves = getValidMoves(color).length;
  const oppMoves = getValidMoves(opposite(color)).length;
  if(myMoves+oppMoves>0) score += 8 * (myMoves - oppMoves);
  // coin parity at end
  if(myCount+oppCount > 48) score += 2*(myCount - oppCount);
  return score;
}

function negamaxRoot(depth, timeLimit){
  let best = -Infinity;
  let bestMove = null;
  const moves = getValidMoves(turn);
  if(moves.length===0) return null;
  // move ordering
  moves.sort((a,b)=>collectFlips(a[0],a[1],turn).length - collectFlips(b[0],b[1],turn).length);
  for(const m of moves){
    if(Date.now() > timeLimit) break;
    // apply move
    const snapshot = snapshotBoard(m[0],m[1],turn);
    const val = -negamax(opposite(turn), depth-1, -Infinity, Infinity, timeLimit);
    restoreSnapshot(snapshot);
    if(val > best){ best = val; bestMove = m; }
  }
  return {move: bestMove, value: best};
}

function snapshotBoard(r,c,color){
  // returns minimal snapshot to undo: placed pos and flipped squares
  const flips = collectFlips(r,c,color);
  const placed = [r,c];
  const changed = flips.map(x=>[x[0],x[1]]);
  // apply
  board[r][c] = color;
  for(const [fr,fc] of flips) board[fr][fc] = color;
  return {r,c,color,flips};
}

function restoreSnapshot(snap){
  // restore by undoing placed and flips
  const {r,c,color,flips} = snap;
  board[r][c] = null;
  const opp = opposite(color);
  for(const [fr,fc] of flips) board[fr][fc] = opp;
}

function negamax(color, depth, alpha, beta, timeLimit){
  if(Date.now() > timeLimit) return 0; // timeout
  computeHash();
  const entry = tt.get(currentHash);
  if(entry && entry.depth >= depth) return entry.value;
  if(depth===0){
    const evalv = evaluate(color);
    tt.set(currentHash, {depth:depth, value:evalv});
    return evalv;
  }
  const moves = getValidMoves(color);
  if(moves.length===0){
    // pass or end
    const opponentMoves = getValidMoves(opposite(color));
    if(opponentMoves.length===0){
      // game end
      const b=Number(blackScoreEl.textContent), w=Number(whiteScoreEl.textContent);
      const finalScore = (color==='black'? b-w : w-b);
      return finalScore>0 ? 10000 : (finalScore<0 ? -10000 : 0);
    }
    const val = -negamax(opposite(color), depth-1, -beta, -alpha, timeLimit);
    tt.set(currentHash, {depth:depth, value:val});
    return val;
  }
  let best = -Infinity;
  // order moves by flips and positional value
  moves.sort((a,b)=>{
    const va = POS_WEIGHTS[a[0]][a[1]] + collectFlips(a[0],a[1],color).length*5;
    const vb = POS_WEIGHTS[b[0]][b[1]] + collectFlips(b[0],b[1],color).length*5;
    return vb - va;
  });
  for(const m of moves){
    if(Date.now() > timeLimit) break;
    const snap = snapshotBoard(m[0],m[1],color);
    const val = -negamax(opposite(color), depth-1, -beta, -alpha, timeLimit);
    restoreSnapshot(snap);
    if(val > best) best = val;
    if(best > alpha) alpha = best;
    if(alpha >= beta) break; // cutoff
  }
  tt.set(currentHash, {depth:depth, value:best});
  return best;
}

function start(){ initBoard(); render(); }
start();
