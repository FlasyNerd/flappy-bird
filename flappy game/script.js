// =============================================
// == GLOBAL STATE
// =============================================
let isGuest = false;
let isGuestUpgrading = false; // Flag for when a guest is signing up

// =============================================
// == GAME VARIABLES (Loaded by Guest or User)
// =============================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let gameState = 'menu';
let score = 0;
let highScore = 0;
let coins = 0;
let shieldCount = 0;

// --- Skin & Music Data ---
let ownedSkins = ['classic'];
let currentSkin = 'classic';
// customSkins will hold: [{ path: '...', name: '...', image: Image() }]
let customSkins = [];
// customMusicTracks will hold: [{ path: '...', name: '...' }]
let customMusicTracks = [];
let currentMusic = null; // Will hold path of current track
// -------------------------

let soundEnabled = true;
let musicEnabled = false;
let audioContext;
let backgroundMusic;
let customSkinImage = null; // This is now ONLY for the single guest skin

let difficulty = 'normal';
let background = 'day';
let achievements = {
    firstFlight: { name: 'First Flight', description: 'Play your first game', unlocked: false },
    tenPoints: { name: 'Getting Started', description: 'Score 10 points', unlocked: false },
    fiftyPoints: { name: 'Skilled Flapper', description: 'Score 50 points', unlocked: false },
    hundredPoints: { name: 'Master Flapper', description: 'Score 100 points', unlocked: false },
    firstCoin: { name: 'Coin Collector', description: 'Collect your first coin', unlocked: false },
    hundredCoins: { name: 'Richie Rich', description: 'Collect 100 coins', unlocked: false },
    firstSkin: { name: 'Fashionable', description: 'Buy your first skin', unlocked: false },
    allSkins: { name: 'Skin Enthusiast', description: 'Buy all skins', unlocked: false },
    shieldUser: { name: 'Shields Up!', description: 'Use a shield', unlocked: false },
    powerUp: { name: 'Power Overwhelming', description: 'Collect an in-game power-up', unlocked: false }
};

let unlockedAchievements = [];

let activePowerups = {
    shield: false,
    double: false
};

// Game objects
let bird = { x: 100, y: 300, width: 40, height: 40, velocity: 0, gravity: 0.15, jump: -4.5 };
let pipes = [];
let collectibles = [];
let particles = [];
let frameCount = 0;
let pipeFrequency = 180;
let gapSize = 180;
let collectionRadius = 80;

const difficultySettings = {
    easy: { gravity: 0.12, jump: -4, gap: 200, speed: 1.5 },
    normal: { gravity: 0.15, jump: -4.5, gap: 180, speed: 2 },
    hard: { gravity: 0.2, jump: -5, gap: 150, speed: 2.5 }
};

const backgrounds = {
    day: { sky: ['#87CEEB', '#87CEEB'], cloud: '#FFFFFF' },
    night: { sky: ['#0a1128', '#1e3a5f'], cloud: '#4a5568' },
    sunset: { sky: ['#FF6B6B', '#FFA07A'], cloud: '#FFE0B2' }
};

// Built-in skins
const birdSkins = {
    classic: { color: '#FFD700', accent: '#FF6347' },
    eagle: { color: '#8B4513', accent: '#FFF' },
    parrot: { color: '#00FF00', accent: '#FF0000' },
    owl: { color: '#A0522D', accent: '#FFE4B5' }
};

// =============================================
// == INITIALIZATION & AUTH FLOW
// =============================================

window.onload = function() {
    checkLoginStatus(); // Check for existing session first
    addAuthListeners();
    // Init audio context on first user interaction (see below)
}

document.body.addEventListener('click', () => { initAudio(); initMusic(); }, { once: true });
document.body.addEventListener('keydown', () => { initAudio(); initMusic(); }, { once: true });

async function checkLoginStatus() {
    try {
        const response = await fetch('api/get_user_data.php');
        const result = await response.json();

        if (result.success) {
            // User is logged in
            isGuest = false;
            loadServerData(result.data);
            showUI('mainMenu');
        } else {
            // User is not logged in, show initial choice
            showUI('initialChoice');
        }
    } catch (error) {
        console.error('Error checking login status:', error);
        showUI('initialChoice'); // Fallback to initial choice
    }
}

function handlePlayAsGuest() {
    isGuest = true;
    loadGuestData();
    showUI('mainMenu');
}

function handleShowLoginForms() {
    isGuestUpgrading = false; // Not upgrading, just a new user
    showUI('auth');
    showAuthForm('loginForm');
}

function handleGuestUpgrade() {
    isGuestUpgrading = true; // IS upgrading
    showUI('auth');
    showAuthForm('loginForm');
}

function addAuthListeners() {
    // Auth form switching
    document.getElementById('showRegister').addEventListener('click', (e) => { e.preventDefault(); showAuthForm('registerForm'); });
    document.getElementById('showLogin').addEventListener('click', (e) => { e.preventDefault(); showAuthForm('loginForm'); });
    document.getElementById('showForgotPassword').addEventListener('click', (e) => { e.preventDefault(); showAuthForm('forgotPasswordForm'); });
    document.getElementById('showLoginFromReset').addEventListener('click', (e) => { e.preventDefault(); showAuthForm('loginForm'); });

    // Form submission
    document.getElementById('login-form-element').addEventListener('submit', handleLogin);
    document.getElementById('register-form-element').addEventListener('submit', handleRegister);
    document.getElementById('reset-form-element').addEventListener('submit', handleResetPassword);
}

// =============================================
// == DATA LOADING (GUEST vs. SERVER)
// =============================================

function loadGuestData() {
    highScore = parseInt(localStorage.getItem('flappy_highScore')) || 0;
    coins = parseInt(localStorage.getItem('flappy_coins')) || 0;
    shieldCount = parseInt(localStorage.getItem('flappy_shieldCount')) || 0;
    ownedSkins = JSON.parse(localStorage.getItem('flappy_ownedSkins')) || ['classic'];
    currentSkin = localStorage.getItem('flappy_currentSkin') || 'classic';
    
    // Guest only gets one custom skin
    customSkins = [];
    const guestSkin = localStorage.getItem('flappy_customSkin');
    if (guestSkin) {
        customSkinImage = new Image(); // Use the old variable for the guest
        customSkinImage.src = guestSkin;
        if (!ownedSkins.includes('custom')) {
            ownedSkins.push('custom'); // 'custom' is the guest identifier
        }
    }

    customMusicTracks = [];
    currentMusic = null;
    
    initMusic(); // Load default music

    updateDisplays();
    document.getElementById('usernameDisplay').textContent = 'Guest';
    document.getElementById('guestLoginButton').classList.remove('hidden');
    document.getElementById('logoutButton').classList.add('hidden');
}

function loadServerData(data) {
    highScore = data.high_score || 0;
    coins = data.coins || 0;
    shieldCount = data.shield_count || 0;
    ownedSkins = data.owned_skins || ['classic'];
    
    // Load custom skins and pre-load their images
    customSkins = [];
    if (data.custom_skins && Array.isArray(data.custom_skins)) {
        customSkins = data.custom_skins.map(skin => {
            const img = new Image();
            img.src = skin.path; // Start loading image
            return {
                path: skin.path,
                name: skin.name,
                image: img // Store the Image object
            };
        });
    }

    // Load custom music
    customMusicTracks = data.custom_music || [];
    currentSkin = data.current_skin || 'classic';
    currentMusic = data.current_music || null;

    // Auto-equip custom skin if it's the current one
    if (currentSkin.startsWith('uploads/')) {
        // We just loaded it, so it's fine
    } else if (!birdSkins[currentSkin]) {
        currentSkin = 'classic'; // Failsafe
    }
    
    if (currentMusic) {
        initMusic(currentMusic);
        musicEnabled = true; // Assume if they have one set, they want it on
    } else {
        initMusic();
    }

    updateDisplays();
    document.getElementById('usernameDisplay').textContent = data.username;
    document.getElementById('guestLoginButton').classList.add('hidden');
    document.getElementById('logoutButton').classList.remove('hidden');
}

// =============================================
// == DATA SAVING (GUEST vs. SERVER)
// =============================================

function saveGameData() {
    if (isGuest) {
        saveGuestData();
    } else {
        saveServerData();
    }
}

function saveGuestData() {
    localStorage.setItem('flappy_highScore', highScore);
    localStorage.setItem('flappy_coins', coins);
    localStorage.setItem('flappy_shieldCount', shieldCount);
    localStorage.setItem('flappy_ownedSkins', JSON.stringify(ownedSkins));
    localStorage.setItem('flappy_currentSkin', currentSkin);
    // Custom skin is saved separately in handleCustomSkin
}

async function saveServerData() {
    // Fire and forget, no need to wait
    fetch('api/save_game_data.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            coins: coins, 
            shieldCount: shieldCount,
            ownedSkins: ownedSkins,
            currentSkin: currentSkin,
            currentMusic: currentMusic
        })
    });
}

async function submitScore(finalScore) {
    if (isGuest) {
        // Guest high score is just saved in saveGameData()
        return; 
    }
    // Only logged-in users submit to the leaderboard
    await fetch('api/submit_score.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: finalScore })
    });
}

// =============================================
// == AUTH API CALLS
// =============================================

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('authError');
    errorEl.textContent = 'Logging in...';

    const response = await fetch('api/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
    const result = await response.json();

    if (result.success) {
        errorEl.textContent = '';
        isGuest = false;
        isGuestUpgrading = false;
        localStorage.clear(); // Clear guest data
        checkLoginStatus(); // Reload as the new user
    } else {
        errorEl.textContent = result.message;
    }
}

async function sendOtp() {
    const email = document.getElementById('registerEmail').value;
    const errorEl = document.getElementById('registerError');
    const button = document.getElementById('sendOtpButton');
    errorEl.textContent = '';
    
    if (!email) {
        errorEl.textContent = 'Please enter an email first.';
        return;
    }

    button.disabled = true;
    button.textContent = 'SENDING...';

    const response = await fetch('api/send_otp.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
    });
    const result = await response.json();

    if (result.success) {
        errorEl.textContent = 'OTP sent! Check your email.';
        errorEl.style.color = 'green';
        button.textContent = 'RESEND';
    } else {
        errorEl.textContent = result.message; // Show detailed error
        errorEl.style.color = 'red';
        button.textContent = 'SEND OTP';
    }
    button.disabled = false;
}

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('registerUsername').value;
    const email = document.getElementById('registerEmail').value;
    const otp = document.getElementById('registerOtp').value;
    const password = document.getElementById('registerPassword').value;
    const errorEl = document.getElementById('registerError');
    errorEl.textContent = 'Registering...';

    let guestData = null;
    if (isGuestUpgrading) {
        guestData = {
            coins: parseInt(localStorage.getItem('flappy_coins')) || 0,
            shieldCount: parseInt(localStorage.getItem('flappy_shieldCount')) || 0,
            ownedSkins: JSON.parse(localStorage.getItem('flappy_ownedSkins')) || ['classic']
        };
        // Guest custom skin CANNOT be transferred, as it's a data URI.
        // User will have to re-upload.
    }

    const response = await fetch('api/register.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, otp, guestData })
    });
    const result = await response.json();

    if (result.success) {
        errorEl.textContent = '';
        isGuest = false;
        isGuestUpgrading = false;
        localStorage.clear(); // Clear guest data
        checkLoginStatus(); // Reload as the new user
    } else {
        errorEl.textContent = result.message;
    }
}

async function sendResetOtp() {
    const email = document.getElementById('resetEmail').value;
    const errorEl = document.getElementById('resetError');
    const button = document.getElementById('sendResetOtpButton');
    errorEl.textContent = '';

    if (!email) {
        errorEl.textContent = 'Please enter your email.';
        return;
    }

    button.disabled = true;
    button.textContent = 'SENDING...';

    const response = await fetch('api/send_reset_otp.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
    });
    const result = await response.json();

    if (result.success) {
        errorEl.textContent = 'Reset code sent. Check your email.';
        errorEl.style.color = 'green';
        button.textContent = 'RESEND CODE';
    } else {
        errorEl.textContent = result.message; // Show detailed error
        errorEl.style.color = 'red';
        button.textContent = 'SEND RESET CODE';
    }
    button.disabled = false;
}

async function handleResetPassword(e) {
    e.preventDefault();
    const email = document.getElementById('resetEmail').value;
    const otp = document.getElementById('resetOtp').value;
    const password = document.getElementById('resetPassword').value;
    const errorEl = document.getElementById('resetError');
    errorEl.textContent = 'Resetting...';

    const response = await fetch('api/reset_password.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, password })
    });
    const result = await response.json();

    if (result.success) {
        errorEl.textContent = result.message;
        errorEl.style.color = 'green';
        setTimeout(() => showAuthForm('loginForm'), 2000);
    } else {
        errorEl.textContent = result.message;
        errorEl.style.color = 'red';
    }
}

async function handleLogout() {
    await fetch('api/logout.php');
    isGuest = true; // Set to guest mode
    localStorage.clear(); // Clear all guest data
    location.reload(); // Easiest way to reset state
}

// =============================================
// == UI HELPER FUNCTIONS
// =============================================

function showUI(uiName) {
    // Hide all main containers
    document.getElementById('initialChoiceModal').classList.add('hidden');
    document.getElementById('authContainer').classList.add('hidden');
    document.getElementById('mainMenu').classList.add('hidden');
    document.getElementById('gameContainer').classList.add('hidden');

    // Show the one requested
    if (uiName === 'initialChoice') {
        document.getElementById('initialChoiceModal').classList.remove('hidden');
    } else if (uiName === 'auth') {
        document.getElementById('authContainer').classList.remove('hidden');
    } else if (uiName === 'mainMenu') {
        document.getElementById('mainMenu').classList.remove('hidden');
    } else if (uiName === 'game') {
        document.getElementById('gameContainer').classList.remove('hidden');
    }
}

function showAuthForm(formId) {
    // Hide all auth forms
    document.getElementById('loginForm').classList.add('hidden');
    document.getElementById('registerForm').classList.add('hidden');
    document.getElementById('forgotPasswordForm').classList.add('hidden');
    
    // Clear errors
    document.getElementById('authError').textContent = '';
    document.getElementById('registerError').textContent = '';
    document.getElementById('resetError').textContent = '';
    
    // Show the one requested
    document.getElementById(formId).classList.remove('hidden');
}

// =============================================
// == CORE GAME FUNCTIONS (AUDIO, CONTROLS)
// =============================================

function initMusic(customMusicSrc = null) {
    const musicSrc = customMusicSrc || 'https://www.bensound.com/bensound-music/bensound-summer.mp3'; // Default music
    
    // Only change track if the src is different
    if (!backgroundMusic || backgroundMusic.src !== musicSrc) {
        if (backgroundMusic) {
            backgroundMusic.pause();
        }
        backgroundMusic = new Audio(musicSrc);
        backgroundMusic.loop = true;
        backgroundMusic.volume = 0.5;
    }
    
    if (musicEnabled) {
        backgroundMusic.play().catch(e => console.error("Music play failed:", e));
    } else {
        if (backgroundMusic) {
            backgroundMusic.pause();
        }
    }
}

function initAudio() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
}

canvas.addEventListener('click', handleFlap);
canvas.addEventListener('touchstart', handleFlap, { passive: true });

function handleFlap() {
     if (gameState === 'ready') {
        gameState = 'playing';
        gameLoop();
    } else if (gameState === 'playing') {
        bird.velocity = bird.jump;
        createParticles(bird.x, bird.y + bird.height / 2, '#FFFFFF');
        playSound('flap');
    }
}

document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && (gameState === 'ready' || gameState === 'playing')) {
       handleFlap();
    }
    if (e.code === 'KeyS' && gameState === 'playing') {
        activateShield();
    }
});

// =============================================
// == GAME STATE MANAGEMENT
// =============================================

function startGame() {
    showUI('game');
    resetGame();
    gameState = 'ready';
    readyLoop();
}

function readyLoop() {
    if (gameState !== 'ready') return;
    draw();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(50, 250, 300, 100);
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 4;
    ctx.strokeRect(50, 250, 300, 100);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '16px "Press Start 2P"';
    ctx.textAlign = 'center';
    ctx.fillText('Click or Press SPACE', canvas.width / 2, 295);
    ctx.fillText('to Start!', canvas.width / 2, 325);
    requestAnimationFrame(readyLoop);
}

function resetGame() {
    score = 0;
    bird.y = 300;
    bird.velocity = 0;
    pipes = [];
    collectibles = [];
    particles = [];
    frameCount = 0;
    activePowerups.double = false;
    activePowerups.shield = false;
    
    const settings = difficultySettings[difficulty];
    bird.gravity = settings.gravity;
    bird.jump = settings.jump;
    gapSize = settings.gap;
    
    updateScore();
}

function gameLoop() {
    if (gameState !== 'playing') return;
    update();
    draw();
    frameCount++;
    requestAnimationFrame(gameLoop);
}

function endGame() {
    gameState = 'gameOver';
    playSound('hit');
    
    if (score > highScore) {
        highScore = score; // Update local variable
    }
    
    const coinsEarned = Math.floor(score / 2);
    coins += coinsEarned; // Update local variable
    
    // === SAVE DATA ===
    submitScore(score); // Submits to leaderboard IF logged in
    saveGameData();     // Saves to localStorage (guest) OR server (user)
    // ===================

    document.getElementById('finalScore').textContent = score;
    document.getElementById('coinsEarned').textContent = coinsEarned;
    document.getElementById('gameOver').classList.remove('hidden');
    
    updateDisplays();
}

function pauseGame() {
    if (gameState === 'playing') {
        gameState = 'paused';
        showNotification('Game Paused. Click OK to resume.', 5000, true);
    }
}

function restartGame() {
    document.getElementById('gameOver').classList.add('hidden');
    resetGame();
    gameState = 'ready';
    readyLoop();
}

function backToMenu() {
    document.getElementById('gameOver').classList.add('hidden');
    showUI('mainMenu');
    gameState = 'menu';
    updateDisplays();
}

// =============================================
// == GAME LOGIC (UPDATE & PHYSICS)
// =============================================

function update() {
    bird.velocity += bird.gravity;
    bird.y += bird.velocity;
    
    const dynamicPipeFrequency = Math.max(70, pipeFrequency - Math.floor(score / 50) * 10);
    if (frameCount % dynamicPipeFrequency === 0) {
        const minHeight = 50;
        const maxHeight = canvas.height - gapSize - 50;
        const height = Math.random() * (maxHeight - minHeight) + minHeight;
        
        pipes.push({ x: canvas.width, top: height, bottom: height + gapSize, width: 60, speed: difficultySettings[difficulty].speed, passed: false });

        if (score > 0 && score % 50 === 0) {
             const powerupType = Math.random() > 0.5 ? 'shield' : 'double';
             collectibles.push({ type: powerupType, x: canvas.width + 150, y: height + gapSize / 2, size: 20, speed: difficultySettings[difficulty].speed });
        } else if (Math.random() > 0.5) {
            collectibles.push({ type: 'coin', x: canvas.width + 150, y: height + gapSize / 2, size: 15, speed: difficultySettings[difficulty].speed });
        }
    }
    
    for (let i = pipes.length - 1; i >= 0; i--) {
        pipes[i].x -= pipes[i].speed;
        
        if (!pipes[i].passed && pipes[i].x + pipes[i].width < bird.x) {
            pipes[i].passed = true;
            score += activePowerups.double ? 2 : 1;
            updateScore();
            playSound('point');
            createParticles(bird.x, bird.y, '#FFD700');
        }
        
        if (pipes[i].x + pipes[i].width < 0) pipes.splice(i, 1);
    }
    
    for (let i = collectibles.length - 1; i >= 0; i--) {
        const item = collectibles[i];
        item.x -= item.speed;

        const dx = (bird.x + bird.width / 2) - item.x;
        const dy = (bird.y + bird.height / 2) - item.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < collectionRadius) {
            if(item.type === 'coin') {
                coins++; // Update local variable
                playSound('purchase');
                unlockAchievement('firstCoin');
            } else { 
                activePowerups[item.type] = true;
                playSound('shield');
                unlockAchievement('powerUp');
                if (item.type === 'double') {
                    setTimeout(() => activePowerups.double = false, 5000); 
                }
            }
            createParticles(item.x, item.y, item.type === 'coin' ? '#FFD700' : '#00BFFF');
            collectibles.splice(i, 1);
            updateScore();
            continue;
        }
        
        if (item.x + item.size < 0) collectibles.splice(i, 1);
    }
    
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].x += particles[i].vx;
        particles[i].y += particles[i].vy;
        particles[i].life--;
        if (particles[i].life <= 0) particles.splice(i, 1);
    }
    
    checkCollisions();
    checkAchievements();
}

function activateShield() {
    if (gameState === 'playing' && shieldCount > 0 && !activePowerups.shield) {
        shieldCount--; // Update local variable
        activePowerups.shield = true;
        playSound('shield');
        unlockAchievement('shieldUser');
        updateDisplays();
        // Saved on game over
    }
}

function checkCollisions() {
    if (bird.y + bird.height > canvas.height || bird.y < 0) {
        if (activePowerups.shield) {
            activePowerups.shield = false;
            playSound('shield');
            bird.y = Math.max(0, Math.min(bird.y, canvas.height - bird.height));
            bird.velocity = 0;
        } else {
            endGame();
        }
        return;
    }
    
    pipes.forEach(pipe => {
        if (bird.x + bird.width > pipe.x && bird.x < pipe.x + pipe.width) {
            if (bird.y < pipe.top || bird.y + bird.height > pipe.bottom) {
                if (activePowerups.shield) {
                    activePowerups.shield = false;
                    playSound('shield');
                    pipe.passed = true; // Prevent scoring again
                } else {
                    endGame();
                }
            }
        }
    });
}

// =============================================
// == DRAWING FUNCTIONS
// =============================================

function draw() {
    const bg = backgrounds[background];
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, bg.sky[0]);
    gradient.addColorStop(1, bg.sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    drawClouds();
    
    pipes.forEach(pipe => {
        ctx.fillStyle = '#2ECC40';
        ctx.fillRect(pipe.x, 0, pipe.width, pipe.top);
        ctx.fillStyle = '#27AE60';
        ctx.fillRect(pipe.x, pipe.top - 30, pipe.width, 30);
        ctx.strokeStyle = '#1E8449';
        ctx.lineWidth = 3;
        ctx.strokeRect(pipe.x, 0, pipe.width, pipe.top);
        ctx.fillStyle = '#2ECC40';
        ctx.fillRect(pipe.x, pipe.bottom, pipe.width, canvas.height - pipe.bottom);
        ctx.fillStyle = '#27AE60';
        ctx.fillRect(pipe.x, pipe.bottom, pipe.width, 30);
        ctx.strokeStyle = '#1E8449';
        ctx.strokeRect(pipe.x, pipe.bottom, pipe.width, canvas.height - pipe.bottom);
    });
    
    collectibles.forEach(item => {
        if (item.type === 'coin') drawCoin(item);
        else drawPowerup(item);
    });
    
    drawBird();
    
    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life / 30;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });
    
    if (activePowerups.shield) {
        ctx.strokeStyle = 'rgba(0, 150, 255, 0.7)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(bird.x + bird.width / 2, bird.y + bird.height / 2, bird.width / 2 + 5, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function drawCoin(coin) {
     const coinGradient = ctx.createRadialGradient(coin.x, coin.y, 0, coin.x, coin.y, coin.size);
    coinGradient.addColorStop(0, '#FFD700');
    coinGradient.addColorStop(0.5, '#FFED4E');
    coinGradient.addColorStop(1, '#FF9800');
    ctx.fillStyle = coinGradient;
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, coin.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FF9800';
    ctx.lineWidth = 2;
    ctx.stroke();
}

function drawPowerup(powerup) {
    const gradient = ctx.createRadialGradient(powerup.x, powerup.y, 0, powerup.x, powerup.y, powerup.size + 10);
    gradient.addColorStop(0, 'rgba(0, 191, 255, 0.8)');
    gradient.addColorStop(1, 'rgba(0, 191, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(powerup.x, powerup.y, powerup.size + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `${powerup.size}px "Press Start 2P"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF';
    ctx.fillText(powerup.type === 'shield' ? '🛡️' : '⭐', powerup.x, powerup.y);
}

function drawBird() {
    ctx.save();
    ctx.translate(bird.x + bird.width / 2, bird.y + bird.height / 2);
    const rotation = Math.min(Math.max(bird.velocity * 0.05, -0.5), 0.5);
    ctx.rotate(rotation);

    // Check if currentSkin is a custom one
    const customSkin = customSkins.find(s => s.path === currentSkin);

    if (customSkin && customSkin.image) {
        // Draw the loaded custom skin
        ctx.drawImage(customSkin.image, -bird.width / 2, -bird.height / 2, bird.width, bird.height);
    } else if (isGuest && currentSkin === 'custom' && customSkinImage) {
        // Guest fallback
        ctx.drawImage(customSkinImage, -bird.width / 2, -bird.height / 2, bird.width, bird.height);
    } else {
        // Draw the default built-in skin
        const skin = birdSkins[currentSkin] || birdSkins['classic']; // Fallback to classic
        ctx.fillStyle = skin.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, bird.width / 2, bird.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.accent;
        ctx.beginPath();
        ctx.ellipse(5, 0, 15, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(10, -5, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(12, -5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FF6347';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(25, 5);
        ctx.lineTo(25, -5);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

function drawClouds() {
    const bg = backgrounds[background];
    ctx.fillStyle = bg.cloud;
    for (let i = 0; i < 3; i++) {
        const x = (frameCount * 0.2 + i * 150) % (canvas.width + 100);
        const y = 50 + i * 50;
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, Math.PI * 2);
        ctx.arc(x + 20, y, 25, 0, Math.PI * 2);
        ctx.arc(x + 40, y, 20, 0, Math.PI * 2);
        ctx.fill();
    }
}

function createParticles(x, y, color) {
    for (let i = 0; i < 8; i++) {
        particles.push({ x, y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 30, size: Math.random() * 4 + 2, color });
    }
}

// =============================================
// == MODAL & STORE FUNCTIONS
// =============================================

function openStore() {
    document.getElementById('storeModal').classList.remove('hidden');
    updateStoreUI();
}
function closeStore() { document.getElementById('storeModal').classList.add('hidden'); }

// --- NEW MODAL FUNCTIONS ---
function openCustomSkinModal() {
    document.getElementById('customSkinModal').classList.remove('hidden');
    renderCustomSkinGallery(); // Render the gallery
}
function closeCustomSkinModal() {
    document.getElementById('customSkinModal').classList.add('hidden');
}
function openCustomMusicModal() {
    document.getElementById('customMusicModal').classList.remove('hidden');
    document.getElementById('musicToggleMusic').checked = musicEnabled;
    renderCustomMusicList(); // Render the list
}
function closeCustomMusicModal() {
    document.getElementById('customMusicModal').classList.add('hidden');
}
// --- END NEW MODAL FUNCTIONS ---


function updateStoreUI() {
    document.getElementById('storeCoins').textContent = coins;
    const skinCosts = { classic: 0, eagle: 50, parrot: 75, owl: 100 };

    for (const skin in skinCosts) {
        const btn = document.getElementById(skin + 'Btn');
        if (!btn) continue;
        
        const cost = skinCosts[skin];
        
        if (ownedSkins.includes(skin)) {
            if (currentSkin === skin) {
                btn.textContent = 'EQUIPPED';
                btn.className = 'bg-gray-400 text-white px-4 py-2 rounded text-xs';
                btn.disabled = true;
            } else {
                btn.textContent = 'EQUIP';
                btn.className = 'bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded text-xs';
                btn.disabled = false;
                btn.onclick = () => equipSkin(skin);
            }
        } else {
            btn.textContent = `BUY (${cost} ${'🪙'})`;
            btn.className = 'bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded text-xs';
            btn.disabled = false;
            btn.onclick = () => buyItem(skin, cost);
        }
    }
}

// --- NEW GALLERY/LIST RENDER FUNCTIONS ---

function renderCustomSkinGallery() {
    const grid = document.getElementById('customSkinGrid');
    const uploadBtn = document.getElementById('customSkinUploadBtn');
    grid.innerHTML = ''; // Clear old items

    if (isGuest) {
        uploadBtn.textContent = 'UPLOAD (GUEST)';
        
        // Guest mode: Show single skin
        if (customSkinImage && customSkinImage.src) {
            const el = document.createElement('div');
            el.className = 'bg-white p-4 rounded-lg text-center';
            el.innerHTML = `
                <img src="${customSkinImage.src}" class="w-16 h-16 mx-auto mb-2 border">
                <p class="text-sm mb-2 truncate">Guest Skin</p>
            `;
            const btn = document.createElement('button');
            if (currentSkin === 'custom') {
                btn.textContent = 'EQUIPPED';
                btn.className = 'bg-gray-400 text-white px-4 py-2 rounded text-xs';
                btn.disabled = true;
            } else {
                btn.textContent = 'EQUIP';
                btn.className = 'bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded text-xs';
                btn.onclick = () => equipSkin('custom');
            }
            el.appendChild(btn);
            grid.appendChild(el);
        } else {
            grid.innerHTML = '<p class="text-white text-center col-span-2 md:col-span-3">Upload a skin to see it here. Guest skins are saved in your browser.</p>';
        }

    } else {
        // Logged-in User mode: Show gallery
        uploadBtn.textContent = 'UPLOAD NEW SKIN';
        if (customSkins.length === 0) {
            grid.innerHTML = '<p class="text-white text-center col-span-2 md:col-span-3">Upload skins to see them here.</p>';
            return;
        }
        
        customSkins.forEach(skin => {
            const el = document.createElement('div');
            el.className = 'bg-white p-4 rounded-lg text-center';
            el.innerHTML = `
                <img src="${skin.path}" class="w-16 h-16 mx-auto mb-2 border">
                <p class="text-sm mb-2 truncate" title="${skin.name}">${skin.name}</p>
            `;
            
            const btn = document.createElement('button');
            if (currentSkin === skin.path) {
                btn.textContent = 'EQUIPPED';
                btn.className = 'bg-gray-400 text-white px-4 py-2 rounded text-xs';
                btn.disabled = true;
            } else {
                btn.textContent = 'EQUIP';
                btn.className = 'bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded text-xs';
                btn.onclick = () => equipSkin(skin.path);
            }
            el.appendChild(btn);
            grid.appendChild(el);
        });
    }
}

function renderCustomMusicList() {
    const list = document.getElementById('customMusicList');
    const uploadBtn = document.getElementById('customMusicUploadBtn');
    list.innerHTML = ''; // Clear old items

    if (isGuest) {
        list.innerHTML = '<p class="text-white text-center p-4 bg-black bg-opacity-20 rounded">Login to upload and save custom music.</p>';
        uploadBtn.disabled = true;
    } else {
        uploadBtn.disabled = false;
        if (customMusicTracks.length === 0) {
            list.innerHTML = '<p class="text-white text-center p-4 bg-black bg-opacity-20 rounded">Upload an MP3 to see it here.</p>';
            return;
        }

        customMusicTracks.forEach(track => {
            const el = document.createElement('div');
            el.className = 'bg-white p-3 rounded-lg flex justify-between items-center';
            el.innerHTML = `<p class="text-sm truncate" title="${track.name}">${track.name}</p>`;
            
            const btn = document.createElement('button');
            if (currentMusic === track.path) {
                btn.textContent = 'EQUIPPED';
                btn.className = 'bg-gray-400 text-white px-3 py-1 rounded text-xs';
                btn.disabled = true;
            } else {
                btn.textContent = 'EQUIP';
                btn.className = 'bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-xs';
                btn.onclick = () => equipMusic(track.path);
            }
            el.appendChild(btn);
            list.appendChild(el);
        });
    }
}

// ------------------------------------------

function buyItem(item, cost) {
    if (coins >= cost) {
        coins -= cost;
        ownedSkins.push(item);
        saveGameData(); // Save changes
        updateDisplays();
        updateStoreUI();
        playSound('purchase');
        showNotification(`${item.charAt(0).toUpperCase() + item.slice(1)} Unlocked!`);
        unlockAchievement('firstSkin');
    } else {
        showNotification('Not enough coins!');
    }
}

function equipSkin(skinPathOrName) {
    // skinPathOrName is either 'classic', 'eagle', etc. OR 'uploads/...' OR 'custom' (for guest)
    
    if (skinPathOrName === 'custom' && isGuest && !customSkinImage) {
         showNotification('Upload a custom skin first!');
         return;
    }
    
    currentSkin = skinPathOrName;
    saveGameData(); // Save current skin choice
    
    // Update both modals
    updateStoreUI(); 
    renderCustomSkinGallery();

    let skinName = skinPathOrName.charAt(0).toUpperCase() + skinPathOrName.slice(1);
    if (skinPathOrName.startsWith('uploads/')) {
        skinName = 'Custom Skin';
    } else if (skinPathOrName === 'custom') {
        skinName = 'Guest Skin';
    }
    showNotification(`${skinName} Equipped!`);
}

function equipMusic(musicPath) {
    currentMusic = musicPath;
    musicEnabled = true;
    saveGameData();
    
    // Update toggles
    document.getElementById('musicToggleSettings').checked = true;
    document.getElementById('musicToggleMusic').checked = true;

    initMusic(musicPath); // Start playing new track
    renderCustomMusicList(); // Re-render list to show "EQUIPPED"
    
    const track = customMusicTracks.find(t => t.path === musicPath);
    showNotification(`Music changed to: ${track.name}`);
}

async function handleCustomSkin(event) {
    const file = event.target.files[0];
    if (file && file.type === 'image/png') {
        
        if (isGuest) {
            // Guest mode: Save skin to localStorage
            const reader = new FileReader();
            reader.onload = function(e) {
                customSkinImage = new Image();
                customSkinImage.src = e.target.result;
                localStorage.setItem('flappy_customSkin', e.target.result);
                if (!ownedSkins.includes('custom')) {
                    ownedSkins.push('custom');
                    saveGuestData();
                }
                equipSkin('custom'); // This will update the button state
            }
            reader.readAsDataURL(file);
            showNotification('Custom skin saved (Guest)!');

        } else {
            // User mode: Upload to server
            const formData = new FormData();
            formData.append('file', file);
            formData.append('type', 'skin');

            const response = await fetch('api/upload_file.php', {
                method: 'POST',
                body: formData
            });
            const result = await response.json();

            if (result.success) {
                // Add new skin to our local array
                const newSkin = result.data; // {path: '...', name: '...'}
                const img = new Image();
                img.src = newSkin.path;
                customSkins.push({
                    path: newSkin.path,
                    name: newSkin.name,
                    image: img
                });
                
                // Equip the new skin automatically
                equipSkin(newSkin.path);
                showNotification('Custom skin uploaded!');
                // No need to re-render, equipSkin does it
            } else {
                showNotification(result.message);
            }
        }
    } else {
        showNotification('Please upload a PNG file.');
    }
    // Clear the file input so you can upload the same file again
    event.target.value = null;
}

async function handleCustomMusic(event) {
    const file = event.target.files[0];
    if (file && file.type === 'audio/mpeg') { // Check for mp3
        
        if (isGuest) {
            showNotification('Login to save custom music!');
            return;
        }

        // User mode: Upload to server
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', 'music');

        const response = await fetch('api/upload_file.php', {
            method: 'POST',
            body: formData
        });
        const result = await response.json();

        if (result.success) {
            // Add new track to our local array
            const newTrack = result.data; // {path: '...', name: '...'}
            customMusicTracks.push(newTrack);
            
            // Equip the new music automatically
            equipMusic(newTrack.path);
            showNotification('Custom music uploaded!');
            // No need to re-render, equipMusic does it
        } else {
            showNotification(result.message);
        }
    } else {
         showNotification('Please upload an MP3 file.');
    }
    // Clear the file input
    event.target.value = null;
}

function buyPowerup(type, cost) {
    if (coins >= cost) {
        coins -= cost;
        if (type === 'shield') {
            shieldCount++;
            showNotification('Shield added to inventory!');
        }
        saveGameData(); // Save changes
        updateDisplays();
        playSound('purchase');
    } else {
        showNotification('Not enough coins!');
    }
}

// Settings Functions
function openSettings() {
    document.getElementById('settingsModal').classList.remove('hidden');
    // Sync the settings toggle when opening
    document.getElementById('musicToggleSettings').checked = musicEnabled;
    document.getElementById('soundToggle').checked = soundEnabled;
    document.getElementById('difficultySelect').value = difficulty;
    document.getElementById('bgSelect').value = background;
}
function closeSettings() { document.getElementById('settingsModal').classList.add('hidden'); }
function toggleSound() { soundEnabled = document.getElementById('soundToggle').checked; }

// Updated toggleMusic to sync both checkboxes
function toggleMusic(element) {
    musicEnabled = element.checked;
    
    // Sync the other toggle
    if (element.id === 'musicToggleSettings') {
        document.getElementById('musicToggleMusic').checked = musicEnabled;
    } else {
        document.getElementById('musicToggleSettings').checked = musicEnabled;
    }
    
    // Use currentMusic if set, otherwise default
    const trackToPlay = currentMusic || 'https://www.bensound.com/bensound-music/bensound-summer.mp3';
    initMusic(trackToPlay);
}

function changeDifficulty() { difficulty = document.getElementById('difficultySelect').value; }
function changeBackground() { background = document.getElementById('bgSelect').value; }

// Instructions & Achievements
function showInstructions() { document.getElementById('instructionsModal').classList.remove('hidden'); }
function closeInstructions() { document.getElementById('instructionsModal').classList.add('hidden'); }
function openAchievements() { document.getElementById('achievementsModal').classList.remove('hidden'); updateAchievementsUI(); }
function closeAchievements() { document.getElementById('achievementsModal').classList.add('hidden'); }

// Leaderboard Functions
async function openLeaderboard() {
    const modal = document.getElementById('leaderboardModal');
    const content = document.getElementById('leaderboardContent');
    content.innerHTML = '<p class="text-white text-center">Loading...</p>';
    modal.classList.remove('hidden');

    const response = await fetch('api/get_leaderboard.php');
    const result = await response.json();

    if (result.success) {
        content.innerHTML = ''; // Clear loading
        if (result.data.length === 0) {
            content.innerHTML = '<p class="text-white text-center">No scores yet. Be the first!</p>';
            return;
        }
        result.data.forEach((entry, index) => {
            const rank = index + 1;
            const el = document.createElement('div');
            el.className = 'flex justify-between items-center bg-white bg-opacity-20 p-3 rounded-lg';
            el.innerHTML = `
                <span class="text-lg text-yellow-300 w-8">#${rank}</span>
                <span class="text-lg text-white flex-1">${entry.username}</span>
                <span class="text-lg text-yellow-400">${entry.high_score}</span>
            `;
            content.appendChild(el);
        });
    } else {
        content.innerHTML = '<p class="text-red-500 text-center">Could not load leaderboard.</p>';
    }
}
function closeLeaderboard() { document.getElementById('leaderboardModal').classList.add('hidden'); }

// =============================================
// == HELPER FUNCTIONS (NOTIFICATIONS, UI, ETC)
// =============================================

function unlockAchievement(id) {
    if (!achievements[id].unlocked) {
        achievements[id].unlocked = true;
        unlockedAchievements.push(id); // (This array isn't used, but could be)
        // You could save this to localStorage for guests
        showAchievementNotification(id);
    }
}
function showNotification(message, duration = 3000, isPause = false) {
    const notifier = document.getElementById('achievementNotifier');
    const element = document.createElement('div');
    element.className = 'bg-blue-500 text-white p-4 rounded-lg shadow-lg text-center';
    element.innerHTML = `<p>${message}</p>`;
    if (isPause) {
        const resumeButton = document.createElement('button');
        resumeButton.className = 'bg-green-500 hover:bg-green-600 text-white px-4 py-1 rounded-lg text-sm mt-2';
        resumeButton.textContent = 'OK';
        resumeButton.onclick = () => {
             element.remove();
             gameState = 'playing';
             gameLoop();
        };
        element.appendChild(resumeButton);
    }
    notifier.appendChild(element);
    if (!isPause) {
        setTimeout(() => element.remove(), duration);
    }
}
function showAchievementNotification(id) {
    const notifier = document.getElementById('achievementNotifier');
    const achievement = achievements[id];
    const element = document.createElement('div');
    element.className = 'bg-yellow-500 text-white p-4 rounded-lg shadow-lg text-center animate-bounce';
    element.innerHTML = `
        <p class="font-bold">🏆 Achievement Unlocked!</p>
        <p class="text-sm">${achievement.name}</p>
    `;
    notifier.appendChild(element);
    setTimeout(() => element.remove(), 3000);
}
function checkAchievements() {
    if (score >= 10) unlockAchievement('tenPoints');
    if (score >= 50) unlockAchievement('fiftyPoints');
    if (score >= 100) unlockAchievement('hundredPoints');
    if (coins >= 100) unlockAchievement('hundredCoins');
    
    let allSkinsBought = true;
    for (const skin in birdSkins) {
        if (!ownedSkins.includes(skin)) allSkinsBought = false;
    }
    if (allSkinsBought) unlockAchievement('allSkins');
}
function updateAchievementsUI() {
    const grid = document.getElementById('achievementsGrid');
    grid.innerHTML = '';
    // (You should also load/save achievement status for guests/users)
    for (const id in achievements) {
        const achievement = achievements[id];
        const isUnlocked = achievement.unlocked; // Use the object's state
        const element = document.createElement('div');
        element.className = `p-4 rounded-lg text-center ${isUnlocked ? 'bg-green-200' : 'bg-gray-200'}`;
        element.innerHTML = `
            <div class="text-2xl mb-2">${isUnlocked ? '🏆' : '🔒'}</div>
            <p class="text-sm font-bold">${achievement.name}</p>
            <p class="text-xs">${achievement.description}</p>
        `;
        grid.appendChild(element);
    }
}
function playSound(type) {
    if (!soundEnabled || !audioContext) return;
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    const sounds = {
        flap: { freq: 300, gain: 0.1, time: 0.1, type: 'sine' },
        point: { freq: 500, gain: 0.15, time: 0.1, type: 'triangle' },
        hit: { freq: 100, gain: 0.2, time: 0.3, type: 'sawtooth' },
        purchase: { freq: 600, gain: 0.1, time: 0.05, type: 'square' },
        shield: { freq: 400, gain: 0.15, time: 0.2, type: 'triangle' }
    };
    const sound = sounds[type];
    if (sound) {
        oscillator.type = sound.type;
        oscillator.frequency.setValueAtTime(sound.freq, audioContext.currentTime);
        gainNode.gain.setValueAtTime(sound.gain, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + sound.time);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + sound.time);
    }
}

function updateScore() {
    document.getElementById('score').textContent = score;
    document.getElementById('gameCoins').textContent = coins;
    document.getElementById('shieldCount').textContent = shieldCount;
}

function updateDisplays() {
    document.getElementById('highScoreDisplay').textContent = highScore;
    document.getElementById('coinsDisplay').textContent = coins;
    document.getElementById('storeCoins').textContent = coins;
    document.getElementById('shieldCount').textContent = shieldCount;
    updateScore(); // Update in-game UI as well
}