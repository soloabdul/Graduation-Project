/* =========================================
   1. DATA & CONFIGURATION
   ========================================= */

const ranks = [
    { name: "Beginner", minWpm: 0, color: "#8e8e8e"},
    { name: "Typist", minWpm: 30, color: "#4caf50"},
    { name: "Pro", minWpm: 60, color: "#00f2ea"},
    { name: "Legend", minWpm: 90, color: "#ff0050"}
];

const playlistData = [
    { 
        id: 1,
        title: "Alan Walker - Fade", 
        url: "sounds/faded.m4a", 
        lyrics: `You were the shadow to my light\nDid you feel us?\nAnother star, you fade away\nAfraid our aim is out of sight\nWanna see us alive\n\nWhere are you now?\nWhere are you now?\nWhere are you now?\nWas it all in my fantasy?\nWhere are you now?\nWere you only imaginary?`
    },
    { 
        id: 2,
        title: "Cartoon - On & On", 
        url: "sounds/on_on.m4a", 
        lyrics: `Hold me close til I get up\nTime is barely on our side\nI don't want to waste what's left\nThe storms we chase are leading us\nAnd love is all we'll ever trust\nYeah, no, I don't want to waste what's left`
    },
    { 
        id: 3,
        title: "Janji - Heroes Tonight", 
        url: "sounds/heroes_tonight.m4a", 
        lyrics: `I'm walking alone\nthe streets are empty\nThe only thing I can see\nis my own silhouette\nI'm getting stronger\nstep by step`
    }
];

/* =========================================
   2. STATE MANAGEMENT
   ========================================= */

let currentSongLines = [];
let currentLineIndex = 0;
let charsTypedInPrevLines = 0;
let currentSongIndex = 0;
const WORD_LENGTH = 5;

// Variables
let isFinished = false;
let startTime = null;
let timerInterval = null;
let errorCount = 0;
let lastInputLength = 0;

// Dynamic Audio State
let lastTypedTime = 0;
let currentPlaybackRate = 1.0;
let targetPlaybackRate = 1.0;
let speedControlInterval = null;

// Combo Variables
let currentCombo = 0;
let maxCombo = 0;

/* =========================================
   3. DOM ELEMENTS
   ========================================= */

const textarea = document.getElementById("typing-input");
const targetTextElement = document.getElementById("target-text");
const nextLineElement = document.getElementById("next-line-preview");
const resultElement = document.getElementById("result");
const timerElement = document.getElementById("timer");
const progressBar = document.getElementById("progress-bar");
const statusText = document.getElementById("status-text");
const rankDisplay = document.getElementById("rank-display");
const startScreen = document.getElementById("start-screen");
const testScreen = document.getElementById("test-screen");
const highScoreElement = document.getElementById("high-score");
const speedValueDisplay = document.getElementById("speed-value");

// Audio
const audioPlayer = document.getElementById("bg-music");
const errorSound = document.getElementById("error-sound");

// Combo UI
const comboElement = document.getElementById("combo-counter");
const comboLabel = document.getElementById("combo-label");
const appContainer = document.querySelector(".app");

// Buttons
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const quickRestartBtn = document.getElementById("quick-restart-btn");

/* =========================================
   4. CORE FUNCTIONS
   ========================================= */

function initGame() {
    updateHighScoreDisplay();
    // Enable "preservesPitch" for better slow-motion audio
    audioPlayer.preservesPitch = true; 
    audioPlayer.mozPreservesPitch = true;
    audioPlayer.webkitPreservesPitch = true;
}

function loadNewSong() {
    currentSongIndex = Math.floor(Math.random() * playlistData.length);
    const song = playlistData[currentSongIndex];
    
    // Process lyrics
    const textToType = song.lyrics;
    currentSongLines = textToType.split('\n').map(line => line.trim()).filter(line => line.length > 0);

    // Update UI
    statusText.textContent = "Song: " + song.title;
    renderCurrentLine();
}

function renderCurrentLine() {
    targetTextElement.innerHTML = "";
    const currentLineText = currentSongLines[currentLineIndex];
    
    if(!currentLineText) return; 

    for (let char of currentLineText) {
        const span = document.createElement("span");
        span.textContent = char;
        targetTextElement.appendChild(span);
    }
    
    if (currentLineIndex + 1 < currentSongLines.length) {
        nextLineElement.textContent = currentSongLines[currentLineIndex + 1];
    } else {
        nextLineElement.textContent = ""; 
    }
    
    const songTitle = playlistData[currentSongIndex].title;
    statusText.innerHTML = `${songTitle} <span style="opacity:0.5; font-size:0.8em; margin-left:10px;">(Line ${currentLineIndex + 1}/${currentSongLines.length})</span>`;
}

function startTimer() {
    if (startTime) return; 

    startTime = Date.now();
    lastTypedTime = Date.now(); // Initialize activity
    
    // Setup Audio
    const songUrl = playlistData[currentSongIndex].url;
    if(songUrl) {
        audioPlayer.src = songUrl;
        audioPlayer.volume = 0.5;
        audioPlayer.playbackRate = 1.0;
        
        const playPromise = audioPlayer.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => console.warn("Auto-play prevented.", error));
        }
    }

    // Start Game Timer
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        timerElement.textContent = `${elapsed}s`;
    }, 1000);

    // Start Dynamic Speed Engine
    startDynamicAudioEngine();
}

/* =========================================
   5. DYNAMIC AUDIO ENGINE (THE MAGIC)
   ========================================= */

function startDynamicAudioEngine() {
    clearInterval(speedControlInterval);
    
    // Loop every 100ms to adjust speed
    speedControlInterval = setInterval(() => {
        if (isFinished) return;

        const now = Date.now();
        const timeSinceTyping = now - lastTypedTime;

        // LOGIC:
        // If typed within 500ms -> Target Speed = 1.0
        // If idle > 500ms -> Target Speed drops gradually
        // If idle > 2500ms -> Target Speed = 0 (Pause)

        if (timeSinceTyping < 500) {
            targetPlaybackRate = 1.0;
        } else if (timeSinceTyping < 2500) {
            // Decaying speed: Map 500ms...2500ms to 1.0...0.0
            const decayFactor = (timeSinceTyping - 500) / 2000;
            targetPlaybackRate = 1.0 - decayFactor;
        } else {
            targetPlaybackRate = 0;
        }

        // Apply Smoothing (Lerp)
        // currentSpeed moves 10% towards targetSpeed every tick
        currentPlaybackRate += (targetPlaybackRate - currentPlaybackRate) * 0.1;

        // Threshold clamping to avoid micro-values
        if (currentPlaybackRate < 0.05) currentPlaybackRate = 0;
        if (currentPlaybackRate > 0.95) currentPlaybackRate = 1.0;

        // Apply to Audio Element
        if (audioPlayer) {
            audioPlayer.playbackRate = currentPlaybackRate;
            
            // If speed is 0, pause properly to save resources
            if (currentPlaybackRate === 0 && !audioPlayer.paused) {
                audioPlayer.pause();
            } else if (currentPlaybackRate > 0 && audioPlayer.paused) {
                audioPlayer.play();
            }
        }

        // Update UI Visuals
        speedValueDisplay.textContent = currentPlaybackRate.toFixed(1) + "x";
        updateVisualizer(currentPlaybackRate);

    }, 100);
}

function updateVisualizer(speed) {
    const bars = document.querySelectorAll('.bar');
    if (speed < 0.1) {
        bars.forEach(b => b.style.animationPlayState = 'paused');
        bars.forEach(b => b.style.opacity = '0.3');
    } else {
        bars.forEach(b => b.style.animationPlayState = 'running');
        bars.forEach(b => b.style.opacity = '1');
        // Faster animation for faster speed
        bars.forEach(b => b.style.animationDuration = `${0.6 - (speed * 0.3)}s`);
    }
}


/* =========================================
   6. INPUT LOGIC
   ========================================= */

function handleInput() {
    if (isFinished) return;

    // 1. Start Game on first input
    if (!startTime && textarea.value.length === 1) {
        startTimer();
    }

    // 2. Register Activity (Keeps the music alive)
    lastTypedTime = Date.now();
    targetPlaybackRate = 1.0; // Instant jump back to intent

    let userText = textarea.value;
    const currentLineText = currentSongLines[currentLineIndex];

    // Prevent Over-typing
    if (userText.length > currentLineText.length) {
        userText = userText.substring(0, currentLineText.length);
        textarea.value = userText;
    }

    const currentIndex = userText.length - 1;

    // Logic for new characters
    if (userText.length > lastInputLength) {
        const typedChar = userText[currentIndex];
        const expectedChar = currentLineText[currentIndex];

        if (typedChar !== expectedChar) {
            // Wrong
            errorCount++;
            currentCombo = 0; 
            updateComboUI();
            
            targetTextElement.classList.add("shake");
            errorSound.currentTime = 0;
            errorSound.play().catch(()=>{});
            setTimeout(() => targetTextElement.classList.remove("shake"), 200);
        } else {
            // Correct
            currentCombo++;
            if(currentCombo > maxCombo) maxCombo = currentCombo;
            updateComboUI();
            
            comboElement.classList.add("pulse-combo");
            setTimeout(() => comboElement.classList.remove("pulse-combo"), 100);
        }
    }

    updateTextColors(userText, currentLineText);

    if (userText === currentLineText) {
        moveToNextLine(currentLineText.length);
        return;
    }

    updateProgressAndRank(userText.length);
    lastInputLength = userText.length;
}

function updateTextColors(userText, expectedText) {
    const spans = targetTextElement.querySelectorAll("span");
    spans.forEach((span, index) => {
        const typedChar = userText[index];
        const expectedChar = expectedText[index];

        span.classList.remove("active", "correct", "wrong");

        if (typedChar == null) {
            if (index === userText.length) span.classList.add("active");
        } else if (typedChar === expectedChar) {
            span.classList.add("correct");
        } else {
            span.classList.add("wrong");
        }
    });
}

function moveToNextLine(lineLength) {
    charsTypedInPrevLines += lineLength; 
    textarea.value = "";
    lastInputLength = 0;
    currentLineIndex++;

    if (currentLineIndex >= currentSongLines.length) {
        finishTest();
    } else {
        renderCurrentLine();
    }
}

function updateProgressAndRank(currentInputLength) {
    const totalSongChars = playlistData[currentSongIndex].lyrics.replace(/\n/g, "").length;
    const currentTotalTyped = charsTypedInPrevLines + currentInputLength;
    const progress = (currentTotalTyped / totalSongChars) * 100;
    progressBar.style.width = `${Math.min(100, progress)}%`;

    if(startTime) {
        const timeElapsedMin = (Date.now() - startTime) / 1000 / 60;
        if (timeElapsedMin > 0) {
            const currentWpm = Math.round((currentTotalTyped / WORD_LENGTH) / timeElapsedMin);
            const currentRank = [...ranks].reverse().find(r => currentWpm >= r.minWpm) || ranks[0];
            rankDisplay.textContent = currentRank.name;
            rankDisplay.style.color = currentRank.color;
            document.querySelector(".app").style.borderColor = currentRank.color;
        }
    }
}

/* =========================================
   7. UI HELPERS
   ========================================= */

function updateComboUI() {
    if (currentCombo > 5) {
        comboElement.textContent = currentCombo;
        comboElement.classList.remove("hidden");
        comboLabel.classList.remove("hidden");
    } else {
        comboElement.classList.add("hidden");
        comboLabel.classList.add("hidden");
    }

    if (currentCombo > 30) {
        appContainer.classList.add("super-combo");
        appContainer.classList.remove("high-combo");
    } else if (currentCombo > 15) {
        appContainer.classList.add("high-combo");
        appContainer.classList.remove("super-combo");
    } else {
        appContainer.classList.remove("high-combo", "super-combo");
    }
}

function updateHighScoreDisplay() {
    const best = localStorage.getItem("TypingBestWPM") || 0;
    highScoreElement.textContent = `Best: ${best} WPM`;
}

function finishTest() {
    isFinished = true;
    textarea.disabled = true;
    
    // Stop Logic
    clearInterval(speedControlInterval);
    audioPlayer.playbackRate = 1.0; 
    audioPlayer.pause();
    
    progressBar.style.width = "100%";
    restartBtn.classList.remove("hidden");
    quickRestartBtn.classList.add("hidden");
    
    clearInterval(timerInterval);
    calculateResult();
}

function calculateResult() {
    const totalChars = charsTypedInPrevLines + textarea.value.length;
    const timeTaken = Math.max(1, (Date.now() - startTime) / 1000); 
    const netWPM = Math.round(((totalChars - errorCount) / WORD_LENGTH) / (timeTaken / 60));
    const finalWPM = Math.max(0, netWPM);
    const accuracy = Math.max(0, Math.round(((totalChars - errorCount) / totalChars) * 100));

    const currentBest = parseInt(localStorage.getItem("TypingBestWPM") || 0);
    let newRecordHtml = "";
    if (finalWPM > currentBest) {
        localStorage.setItem("TypingBestWPM", finalWPM);
        newRecordHtml = `<p style="color:gold; font-size:1.2em; margin-bottom:10px;">🏆 NEW HIGH SCORE! 🏆</p>`;
        updateHighScoreDisplay();
    }

    resultElement.innerHTML = `
        <h2>Song Completed! 🎵</h2>
        ${newRecordHtml}
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:20px;">
            <div>
                <p style="color:#94a3b8; font-size:0.8em; text-transform:uppercase;">Speed</p>
                <p style="font-size:1.5em; color:var(--primary); font-weight:bold;">${finalWPM} WPM</p>
            </div>
            <div>
                <p style="color:#94a3b8; font-size:0.8em; text-transform:uppercase;">Accuracy</p>
                <p style="font-size:1.5em; color:#4caf50; font-weight:bold;">${accuracy}%</p>
            </div>
             <div>
                <p style="color:#94a3b8; font-size:0.8em; text-transform:uppercase;">Errors</p>
                <p style="font-size:1.5em; color:#ff0050; font-weight:bold;">${errorCount}</p>
            </div>
        </div>
        <div>
            <p style="color:#94a3b8; font-size:0.8em; text-transform:uppercase; margin-top:10px;">Max Combo</p>
            <p style="font-size:1.5em; color:#ffd700; font-weight:bold;">${maxCombo} 🔥</p>
        </div>
    `;
    resultElement.classList.remove("hidden");
}

/* =========================================
   8. CONTROL & RESET
   ========================================= */

function resetTest() {
    clearInterval(timerInterval);
    clearInterval(speedControlInterval);
    
    audioPlayer.pause();
    audioPlayer.currentTime = 0;
    audioPlayer.playbackRate = 1.0;
    
    isFinished = false;
    startTime = null;
    errorCount = 0;
    lastInputLength = 0;
    currentLineIndex = 0;
    charsTypedInPrevLines = 0;
    
    currentCombo = 0;
    maxCombo = 0;
    updateComboUI();

    textarea.value = "";
    textarea.disabled = false;
    resultElement.classList.add("hidden");
    restartBtn.classList.add("hidden");
    quickRestartBtn.classList.remove("hidden");
    timerElement.textContent = "0s";
    progressBar.style.width = "0%";
    
    // Reset Visuals
    updateVisualizer(1.0);
    speedValueDisplay.textContent = "1.0x";
    
    rankDisplay.textContent = "Beginner";
    rankDisplay.style.color = "#8e8e8e";
    document.querySelector(".app").style.borderColor = "var(--glass-border)";
    
    loadNewSong();
    textarea.focus();
}

function showTestScreen() {
    startScreen.classList.add("hidden");
    testScreen.classList.remove("hidden");
    textarea.focus();
}

/* =========================================
   9. EVENT LISTENERS
   ========================================= */

window.addEventListener("load", initGame);

startBtn.addEventListener("click", () => { 
    loadNewSong(); 
    showTestScreen(); 
});

quickRestartBtn.addEventListener("click", resetTest);
restartBtn.addEventListener("click", resetTest);

textarea.addEventListener("input", handleInput);
textarea.addEventListener("paste", e => e.preventDefault());