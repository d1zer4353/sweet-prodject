
const API = "https://YOUR-RENDER-API";

let user_id = 1;
let bet = 1;
let spinning = false;
let turboMode = false;

const bets = [0.2,0.4,0.75,1,2,5,10];

const SYMBOL_TO_FILE = {
  "🍉": "assets/symbols/watermelon.png",
  "🍓": "assets/symbols/strawberry.png",
  "🍇": "assets/symbols/grape.png",
  "🍌": "assets/symbols/banana.png",
  "🍎": "assets/symbols/apple.png",
  "💎": "assets/symbols/diamond.png",
  "🍭": "assets/symbols/wild.png",
  "⭐": "assets/symbols/scatter.png"
};

const SYMBOL_POOL = Object.keys(SYMBOL_TO_FILE);
const strips = Array.from({length:6}, (_, i) => document.getElementById(`reel${i}`));

function createBetButtons(){
  const c = document.getElementById("bets");
  bets.forEach(b=>{
    const btn = document.createElement("button");
    btn.innerText = b;
    btn.className = "betbtn" + (b === bet ? " active" : "");
    btn.onclick = ()=>{
      bet = b;
      document.querySelectorAll(".betbtn").forEach(x=>x.classList.remove("active"));
      btn.classList.add("active");
    };
    c.appendChild(btn);
  });
}

function ensureTurboButton(){
  let turboBtn = document.getElementById("turboBtn");
  if (!turboBtn) {
    const controls = document.querySelector(".buttons") || document.body;
    turboBtn = document.createElement("button");
    turboBtn.id = "turboBtn";
    turboBtn.className = "turbo-btn";
    turboBtn.textContent = "TURBO OFF";
    turboBtn.onclick = toggleTurbo;
    controls.appendChild(turboBtn);
  }
  renderTurboButton();
}

function renderTurboButton(){
  const turboBtn = document.getElementById("turboBtn");
  if (!turboBtn) return;
  turboBtn.textContent = turboMode ? "TURBO ON" : "TURBO OFF";
  turboBtn.classList.toggle("active", turboMode);
}

function toggleTurbo(){
  turboMode = !turboMode;
  renderTurboButton();
}

function symbolNode(sym, hit=false){
  const d = document.createElement("div");
  d.className = "symbol" + (hit ? " tumble-hit" : "");
  const img = document.createElement("img");
  img.src = SYMBOL_TO_FILE[sym] || SYMBOL_TO_FILE["🍉"];
  img.alt = sym;
  d.appendChild(img);
  return d;
}

function randomSym(){
  return SYMBOL_POOL[Math.floor(Math.random() * SYMBOL_POOL.length)];
}

function initReels(){
  for(let x=0; x<6; x++){
    const strip = strips[x];
    strip.innerHTML = "";
    for(let i=0; i<12; i++){
      strip.appendChild(symbolNode(randomSym()));
    }
  }
}

async function spin(){
  if(spinning) return;
  spinning = true;

  let data;
  try{
    const r = await fetch(API + "/spin?user_id=" + user_id + "&bet=" + bet);
    data = await r.json();
  }catch(e){
    alert("Ошибка API");
    spinning = false;
    return;
  }

  if(data.error){
    alert(data.error);
    spinning = false;
    return;
  }

  if (Array.isArray(data.tumbles) && data.tumbles.length) {
    for (let i = 0; i < data.tumbles.length; i++) {
      const t = data.tumbles[i];
      await animateReelsToGrid(t.grid);

      if (t.winning && t.winning.length) {
        highlightWinning(t.grid, t.winning);
        await sleep(turboMode ? 180 : 650);
      }
    }
  } else {
    await animateReelsToGrid(data.grid);
  }

  updateHud(data);

  if (data.jackpot_hit) {
    showJackpotScreen(data.jackpot_win);
  }

  if ((data.total_win || 0) >= bet * 20) {
    checkBigWin(data.total_win || 0);
  }

  spinning = false;
}

function checkBigWin(win){
  if(win >= bet * 100) showWinScreen("EPIC WIN", win);
  else if(win >= bet * 50) showWinScreen("MEGA WIN", win);
  else if(win >= bet * 20) showWinScreen("BIG WIN", win);
}

function showWinScreen(type, amount){
  const overlay=document.createElement("div");
  overlay.className="win-overlay";
  overlay.innerHTML=`<div class="win-box"><div class="win-type">${type}</div><div class="win-amount">$${amount.toFixed(2)}</div></div>`;
  document.body.appendChild(overlay);
  setTimeout(()=>overlay.remove(),2200);
}

function showJackpotScreen(amount){
  const overlay = document.createElement("div");
  overlay.className = "jackpot-overlay";
  overlay.innerHTML = `
    <div class="jackpot-box">
      <div class="jackpot-title">JACKPOT</div>
      <div class="jackpot-amount">$${amount.toFixed(2)}</div>
      <div class="jackpot-sub">Progressive Jackpot Won</div>
    </div>
  `;
  document.body.appendChild(overlay);
  setTimeout(()=>overlay.remove(), 2600);
}

function updateHud(data){
  const balanceView = document.getElementById("balanceView");
  const jackpotView = document.getElementById("jackpotView");
  const freeSpinsView = document.getElementById("freeSpinsView");

  if (balanceView) balanceView.textContent = `$${Number(data.balance || 0).toFixed(2)}`;
  if (jackpotView && data.jackpot !== undefined) jackpotView.textContent = `$${Number(data.jackpot).toFixed(2)}`;
  if (freeSpinsView && data.free_spins !== undefined) freeSpinsView.textContent = `${data.free_spins}`;

  const balance = document.getElementById("balance");
  const jackpot = document.getElementById("jackpot");
  const freeSpins = document.getElementById("freeSpins");
  if (balance) balance.innerText = "Balance: " + data.balance;
  if (jackpot && data.jackpot !== undefined) jackpot.innerText = "Jackpot: " + data.jackpot;
  if (freeSpins && data.free_spins !== undefined) freeSpins.innerText = "Free Spins: " + data.free_spins;
}

function highlightWinning(grid, winning){
  const set = new Set(winning.map(([y,x]) => `${y}:${x}`));
  for(let x=0; x<6; x++){
    const strip = strips[x];
    strip.innerHTML = "";
    for(let y=0; y<5; y++){
      strip.appendChild(symbolNode(grid[y][x], set.has(`${y}:${x}`)));
    }
  }
}

async function animateReelsToGrid(grid){
  const rowHeight = 78;
  const promises = [];
  const baseDuration = turboMode ? 180 : 450;
  const stepDuration = turboMode ? 35 : 90;

  for(let x=0; x<6; x++){
    const strip = strips[x];
    strip.innerHTML = "";
    for(let i=0; i<10; i++) strip.appendChild(symbolNode(randomSym()));
    for(let y=0; y<5; y++) strip.appendChild(symbolNode(grid[y][x]));

    strip.style.transition = "none";
    strip.style.transform = "translateY(0px)";
    void strip.offsetHeight;

    const totalItems = strip.children.length;
    const finalOffset = -((totalItems - 5) * rowHeight);
    const duration = baseDuration + x * stepDuration;

    const p = new Promise(resolve=>{
      requestAnimationFrame(()=>{
        strip.style.transition = `transform ${duration}ms cubic-bezier(.12,.8,.18,1)`;
        strip.style.transform = `translateY(${finalOffset}px)`;
        setTimeout(resolve, duration + 20);
      });
    });
    promises.push(p);
  }
  await Promise.all(promises);
}

function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }

createBetButtons();
ensureTurboButton();
initReels();



/* Visual polish JS patch */

function ensureParticles(){
  if (document.querySelector(".floating-particles")) return;

  const wrap = document.createElement("div");
  wrap.className = "floating-particles";

  const colors = ["#62e7ff", "#ff6acb", "#f4c86a", "#2fe08c"];
  for(let i=0;i<18;i++){
    const p = document.createElement("div");
    p.className = "particle";
    p.style.left = `${Math.random()*100}%`;
    p.style.bottom = `${-10 - Math.random()*40}px`;
    p.style.background = colors[i % colors.length];
    p.style.animationDuration = `${10 + Math.random()*14}s`;
    p.style.animationDelay = `${Math.random()*8}s`;
    p.style.opacity = `${0.08 + Math.random()*0.12}`;
    const size = 5 + Math.random()*8;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
}

function addSpinButtonFeedback(){
  const spinBtn = Array.from(document.querySelectorAll("button")).find(
    b => (b.textContent || "").trim().toUpperCase() === "SPIN"
  );
  if (!spinBtn) return;

  if (spinBtn.dataset.polishBound === "1") return;
  spinBtn.dataset.polishBound = "1";

  spinBtn.addEventListener("click", ()=>{
    spinBtn.classList.remove("spin-press");
    void spinBtn.offsetWidth;
    spinBtn.classList.add("spin-press");
  });
}

function setReelSpinningState(isSpinning){
  const strips = document.querySelectorAll(".reel-strip");
  strips.forEach(s => s.classList.toggle("spinning", !!isSpinning));
}

function flashWinningCells(winning){
  if (!Array.isArray(winning) || !winning.length) return;

  const set = new Set(winning.map(([y,x]) => `${y}:${x}`));
  const strips = Array.from({length: 6}, (_, i) => document.getElementById(`reel${i}`));

  for(let x=0;x<6;x++){
    const strip = strips[x];
    if (!strip) continue;
    const cells = strip.querySelectorAll(".symbol");
    cells.forEach((cell, y)=>{
      cell.classList.toggle("win-line-flash", set.has(`${y}:${x}`));
    });
  }

  setTimeout(()=>{
    document.querySelectorAll(".win-line-flash").forEach(el=>el.classList.remove("win-line-flash"));
  }, 900);
}

(function initVisualPolish(){
  ensureParticles();
  addSpinButtonFeedback();
})();
