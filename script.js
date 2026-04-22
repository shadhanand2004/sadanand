// ============================================================
//  FLYING BIRD GAME - script.js  (SUPER EASY MODE)
// ============================================================

const canvas  = document.getElementById('gameCanvas');
const ctx     = canvas.getContext('2d');
const uiScreen     = document.getElementById('ui-screen');
const gameTitle    = document.getElementById('game-title');
const scoreDisplay = document.getElementById('score-display');
const startBtn     = document.getElementById('start-btn');

// ── Asset references ─────────────────────────────────────────
let birdImg    = null;
let pipeImg    = null;
let bgmAudio   = null;
let crashAudio = null;

// ── SUPER EASY MODE Game constants ───────────────────────────
const GRAVITY        = 0.15;    // (Was 0.22) Extremely gentle float
const JUMP_FORCE     = -4.5;    // (Was -6.0) Softer, highly controlled jump
const PIPE_SPEED     = 1.0;     // (Was 1.6) Very slow moving pipes
const PIPE_SPAWN_MS  = 3200;    // (Was 2400) Lots of breathing room between pipes
const PIPE_WIDTH     = 55;
const PIPE_GAP       = 260;     // (Was 220) Massive gap to fly through
const BIRD_SIZE      = 40;
const GROUND_HEIGHT  = 60;

// ── Game state ───────────────────────────────────────────────
let gameState  = 'idle';
let score      = 0;
let highScore  = 0;
let lastTime   = 0;
let spawnTimer = 0;
let animId     = null;

// ── Bird object ──────────────────────────────────────────────
const bird = {
    x: 80,
    y: canvas.height / 2,
    vy: 0,
    rotation: 0,
    flapAngle: 0,

    reset() {
        this.x         = 80;
        this.y         = canvas.height / 2;
        this.vy        = 0;
        this.rotation  = 0;
        this.flapAngle = 0;
    },

    jump() {
        this.vy = JUMP_FORCE;
    },

    update() {
        this.vy += GRAVITY;
        this.y  += this.vy;

        // Prevent flying out of the top of the screen (No instant death on ceiling)
        if (this.y < BIRD_SIZE / 2) {
            this.y = BIRD_SIZE / 2;
            this.vy = 0; // Bounce off ceiling smoothly
        }

        this.rotation  = Math.min(Math.max(this.vy * 3, -30), 90);
        this.flapAngle += 0.22;
    },

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate((this.rotation * Math.PI) / 180);

        if (birdImg) {
            ctx.drawImage(birdImg, -BIRD_SIZE / 2, -BIRD_SIZE / 2, BIRD_SIZE, BIRD_SIZE);
        } else {
            const flap = Math.sin(this.flapAngle) * 6;
            // Body
            ctx.fillStyle = '#f9ca24';
            ctx.beginPath();
            ctx.ellipse(0, 0, 20, 15, 0, 0, Math.PI * 2);
            ctx.fill();
            // Wing
            ctx.fillStyle = '#f0932b';
            ctx.beginPath();
            ctx.ellipse(-4, flap, 12, 7, -0.4, 0, Math.PI * 2);
            ctx.fill();
            // Eye white
            ctx.fillStyle = 'white';
            ctx.beginPath();
            ctx.arc(10, -4, 5, 0, Math.PI * 2);
            ctx.fill();
            // Pupil
            ctx.fillStyle = 'black';
            ctx.beginPath();
            ctx.arc(11, -4, 2.5, 0, Math.PI * 2);
            ctx.fill();
            // Beak
            ctx.fillStyle = '#e55039';
            ctx.beginPath();
            ctx.moveTo(18, 0);
            ctx.lineTo(26, -3);
            ctx.lineTo(26,  3);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    },

    getHitbox() {
        // Super-forgiving hitbox (12px smaller on each side)
        const r = BIRD_SIZE / 2 - 12;
        return { x: this.x - r, y: this.y - r, w: r * 2, h: r * 2 };
    }
};

// ── Pipes ────────────────────────────────────────────────────
let pipes =[];

function spawnPipe() {
    const minTop  = 50;
    // Safety check to ensure pipes render nicely on smaller screens
    let maxTop  = canvas.height - GROUND_HEIGHT - PIPE_GAP - 50;
    if (maxTop <= minTop) maxTop = minTop + 20; 

    const topH    = Math.floor(Math.random() * (maxTop - minTop + 1)) + minTop;
    const bottomY = topH + PIPE_GAP;

    pipes.push({
        x: canvas.width + PIPE_WIDTH,
        topH,
        bottomY,
        bottomH: canvas.height - GROUND_HEIGHT - bottomY,
        passed: false
    });
}

function updatePipes(dt) {
    spawnTimer += dt;
    if (spawnTimer >= PIPE_SPAWN_MS) {
        spawnPipe();
        spawnTimer = 0;
    }

    pipes.forEach(p => { p.x -= PIPE_SPEED; });

    pipes.forEach(p => {
        if (!p.passed && p.x + PIPE_WIDTH < bird.x) {
            p.passed = true;
            score++;
        }
    });

    pipes = pipes.filter(p => p.x + PIPE_WIDTH > -10);
}

function drawPipe(p) {
    if (pipeImg) {
        ctx.save();
        ctx.translate(p.x + PIPE_WIDTH / 2, p.topH / 2);
        ctx.scale(1, -1);
        ctx.drawImage(pipeImg, -PIPE_WIDTH / 2, -p.topH / 2, PIPE_WIDTH, p.topH);
        ctx.restore();
        ctx.drawImage(pipeImg, p.x, p.bottomY, PIPE_WIDTH, p.bottomH);
    } else {
        const grad = ctx.createLinearGradient(p.x, 0, p.x + PIPE_WIDTH, 0);
        grad.addColorStop(0,   '#27ae60');
        grad.addColorStop(0.4, '#2ecc71');
        grad.addColorStop(1,   '#1e8449');
        ctx.fillStyle = grad;

        ctx.fillRect(p.x,     0,          PIPE_WIDTH,      p.topH - 14);
        ctx.fillRect(p.x - 5, p.topH - 14, PIPE_WIDTH + 10, 14);
        ctx.fillRect(p.x - 5, p.bottomY,   PIPE_WIDTH + 10, 14);
        ctx.fillRect(p.x,     p.bottomY + 14, PIPE_WIDTH,   p.bottomH - 14);

        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(p.x + 6, 0,          10, p.topH);
        ctx.fillRect(p.x + 6, p.bottomY,  10, p.bottomH);
    }
}

// ── Background ───────────────────────────────────────────────
let cloudOffset = 0;
const clouds =[
    { x: 60,  y: 80,  r: 30 },
    { x: 200, y: 50,  r: 24 },
    { x: 320, y: 110, r: 20 },
    { x: 100, y: 160, r: 18 },
];

function drawBackground() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height - GROUND_HEIGHT);
    skyGrad.addColorStop(0, '#70c5ce');
    skyGrad.addColorStop(1, '#b3ecff');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height - GROUND_HEIGHT);

    cloudOffset = (cloudOffset + 0.18) % (canvas.width + 80);
    clouds.forEach(c => {
        const cx = (c.x - cloudOffset + canvas.width + 80) % (canvas.width + 80) - 40;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(cx,           c.y,      c.r,       0, Math.PI * 2);
        ctx.arc(cx + c.r,     c.y - 8,  c.r * 0.7, 0, Math.PI * 2);
        ctx.arc(cx - c.r,     c.y - 5,  c.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
    });

    const groundY = canvas.height - GROUND_HEIGHT;
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(0, groundY, canvas.width, GROUND_HEIGHT);
    ctx.fillStyle = '#5dbb63';
    ctx.fillRect(0, groundY, canvas.width, 12);

    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth   = 1;
    for (let x = 0; x < canvas.width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x,      groundY + 12);
        ctx.lineTo(x + 10, groundY + GROUND_HEIGHT);
        ctx.stroke();
    }
}

// ── HUD ──────────────────────────────────────────────────────
function drawHUD() {
    ctx.textAlign   = 'center';
    ctx.font        = 'bold 36px Arial';
    ctx.strokeStyle = 'black';
    ctx.lineWidth   = 3;
    ctx.strokeText(score, canvas.width / 2, 60);
    ctx.fillStyle = 'white';
    ctx.fillText(score,   canvas.width / 2, 60);

    ctx.font      = 'bold 13px Arial';
    ctx.fillStyle = '#f1c40f'; // Gold color to fit the super easy theme
    ctx.textAlign = 'right';
    ctx.fillText('🌟 SUPER EASY MODE', canvas.width - 8, 22);
}

// ── Collision ────────────────────────────────────────────────
function checkCollisions() {
    const hb = bird.getHitbox();

    // Removed ceiling collision - only die if touching the ground now!
    if (bird.y + BIRD_SIZE / 2 >= canvas.height - GROUND_HEIGHT) {
        return true;
    }

    for (const p of pipes) {
        if (hb.x < p.x + PIPE_WIDTH && hb.x + hb.w > p.x) {
            if (hb.y < p.topH || hb.y + hb.h > p.bottomY) {
                return true;
            }
        }
    }
    return false;
}

// ── Game lifecycle ───────────────────────────────────────────
function startGame() {
    score      = 0;
    pipes      =[];
    spawnTimer = 0;
    bird.reset();
    gameState  = 'running';
    lastTime   = performance.now();

    uiScreen.style.display = 'none';

    if (bgmAudio) {
        bgmAudio.currentTime = 0;
        bgmAudio.loop = true;
        bgmAudio.play().catch(() => {});
    }

    if (animId) cancelAnimationFrame(animId);
    animId = requestAnimationFrame(gameLoop);
}

function killGame() {
    gameState = 'dead';

    if (bgmAudio)   bgmAudio.pause();
    if (crashAudio) { crashAudio.currentTime = 0; crashAudio.play().catch(() => {}); }

    if (score > highScore) highScore = score;

    gameTitle.textContent  = '💀 Game Over';
    scoreDisplay.innerHTML =
        `Score: <strong>${score}</strong><br>Best: <strong>${highScore}</strong>`;
    startBtn.textContent   = '▶ Play Again';
    uiScreen.style.display = 'flex';
}

// ── Game loop ────────────────────────────────────────────────
function gameLoop(timestamp) {
    const dt = timestamp - lastTime;
    lastTime  = timestamp;

    if (gameState !== 'running') return;

    bird.update();
    updatePipes(dt);

    if (checkCollisions()) { killGame(); return; }

    drawBackground();
    pipes.forEach(drawPipe);
    bird.draw();
    drawHUD();

    animId = requestAnimationFrame(gameLoop);
}

// ── Input ────────────────────────────────────────────────────
function handleFlap() {
    if (gameState === 'running') bird.jump();
}

document.addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); handleFlap(); }
});
canvas.addEventListener('click',      ()  => handleFlap());
canvas.addEventListener('touchstart', e  => { e.preventDefault(); handleFlap(); }, { passive: false });
startBtn.addEventListener('click', startGame);

// ── File uploads ─────────────────────────────────────────────
function loadImageFile(input, cb) {
    input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) return;
        const img = new Image();
        img.onload = () => cb(img);
        img.src    = URL.createObjectURL(file);
    });
}
function loadAudioFile(input, cb) {
    input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) return;
        cb(new Audio(URL.createObjectURL(file)));
    });
}

loadImageFile(document.getElementById('bird-upload'),  img => { birdImg    = img; });
loadImageFile(document.getElementById('pipe-upload'),  img => { pipeImg    = img; });
loadAudioFile(document.getElementById('bgm-upload'),   aud => { bgmAudio   = aud; });
loadAudioFile(document.getElementById('crash-upload'), aud => { crashAudio = aud; });

// ── Idle preview ─────────────────────────────────────────────
(function idlePreview() {
    drawBackground();
    bird.draw();
})();