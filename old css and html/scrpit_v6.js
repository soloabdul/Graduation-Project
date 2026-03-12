/* =========================================
   1. DATA & CONFIGURATION
   ========================================= */

const ranks = [
    { name: "Beginner", minWpm: 0, color: "#8e8e8e"},
    { name: "Typist", minWpm: 30, color: "#4caf50"},
    { name: "Pro", minWpm: 60, color: "#00f2ea"},
    { name: "Legend", minWpm: 90, color: "#ff0050"}
];

let playlistData = []; 

/* =========================================
   2. STATE MANAGEMENT
   ========================================= */
let currentSongLines = [];
let currentLineTimings = [];
let currentLineIndex = 0;
let charsTypedInPrevLines = 0;
let currentSongIndex = 0;
const WORD_LENGTH = 5;

// Variables
let isFinished = false;
let startTime = null;
let timerInterval = null;
let syncInterval = null;
let errorCount = 0;
let lastInputLength = 0;

// Combo Variables
let currentCombo = 0;
let maxCombo = 0;
let isPausedBySync = false;

/* =========================================
   3. DOM ELEMENTS
   ========================================= */
const textarea = document.getElementById("typing-input");
const targetTextElement = document.getElementById("target-text");
const nextLineElement = document.getElementById("next-line-preview");
const resultElement = document.getElementById("result");
const timerElement = document.getElementById("timer");
const statusText = document.getElementById("status-text");
const startScreen = document.getElementById("start-screen");
const testScreen = document.getElementById("test-screen");
const highScoreElement = document.getElementById("high-score");
const speedValueDisplay = document.getElementById("speed-value");

// SVG Progress Ring Elements
const progressRingCircle = document.getElementById("progress-ring-circle");
const progressRadius = progressRingCircle.r.baseVal.value;
const progressCircumference = 2 * Math.PI * progressRadius;

// Visualizer Elements
const glassCircle = document.querySelector('.glass-circle');
const comboContainer = document.querySelector('.combo-relief');
const comboCounterElement = document.getElementById('combo-counter');

// Audio
const audioPlayer = document.getElementById("bg-music");
const errorSound = document.getElementById("error-sound");

// Buttons
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const quickRestartBtn = document.getElementById("quick-restart-btn");
const speedSlider = document.getElementById("speed-slider");

/* =========================================
   4. INIT & SETUP
   ========================================= */

// Setup SVG Ring
progressRingCircle.style.strokeDasharray = `${progressCircumference} ${progressCircumference}`;
progressRingCircle.style.strokeDashoffset = progressCircumference;

function setProgress(percent) {
    const offset = progressCircumference - (percent / 100) * progressCircumference;
    progressRingCircle.style.strokeDashoffset = offset;
}

window.addEventListener("load", initGame);

function initGame() {
    updateHighScoreDisplay();
    startBtn.disabled = true;
    startBtn.innerHTML = "LOADING...";
    loadSongsData();
}

async function loadSongsData() {
    try {
        const response = await fetch('songs.json'); 
        playlistData = await response.json();
        startBtn.disabled = false;
        startBtn.innerHTML = '<span class="play-icon">▶</span> PLAY NOW';
    } catch (error) {
        console.error("❌ Error:", error);
        statusText.textContent = "Error loading songs!";
    }
}

/* =========================================
   5. CORE LOGIC
   ========================================= */

// ... (Parse LRC function remains same as before) ...
function parseLRC(lrcText) {
    if (!lrcText) return { timings: [], lyrics: [] };
    const lines = lrcText.split('\n');
    const timings = [];
    const lyrics = [];
    const timeRegExp = /\[(\d+):(\d+\.\d+)\]/;
    lines.forEach(line => {
        const match = timeRegExp.exec(line);
        if (match) {
            const minutes = parseFloat(match[1]);
            const seconds = parseFloat(match[2]);
            const timeInSeconds = minutes * 60 + seconds;
            let text = line.replace(timeRegExp, "").trim()
                       .toLowerCase()
                       .replace(/[,.!?;:]/g, "")
                       .replace(/[-]/g, " ");
            if (text.length > 0) {
                timings.push(timeInSeconds);
                lyrics.push(text);
            }
        }
    });
    return { timings, lyrics };
}

async function loadNewSong() {
    if (playlistData.length === 0) return;
    currentSongIndex = Math.floor(Math.random() * playlistData.length);
    const song = playlistData[currentSongIndex];

    try {
        const response = await fetch(song.lrcFile);
        const lrcText = await response.text();
        const parsedData = parseLRC(lrcText);
        
        currentSongLines = parsedData.lyrics;
        currentLineTimings = parsedData.timings;

        audioPlayer.src = song.url;
        audioPlayer.volume = 0.5;
        
        currentLineIndex = 0;
        charsTypedInPrevLines = 0;
        statusText.textContent = song.title;
        renderCurrentLine();
        
    } catch (error) {
        console.error("Could not load lyrics", error);
    }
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
}

function startTimer() {
    if (startTime) return; 
    startTime = Date.now();
    audioPlayer.play();
    
    // Timer Loop
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        timerElement.textContent = `${elapsed}s`;
    }, 1000);

    audioPlayer.playbackRate = speedSlider.value;
    startSyncSystem();
}

/* =========================================
   6. SYNC & INPUT
   ========================================= */

function startSyncSystem() {
    clearInterval(syncInterval);
    syncInterval = setInterval(() => {
        if (isFinished || (audioPlayer.paused && audioPlayer.currentTime === 0)) return;
        
        const currentLineEndTime = currentLineTimings[currentLineIndex];
        if (currentLineEndTime) {
            const currentTime = audioPlayer.currentTime;
            if (currentTime >= (currentLineEndTime - 0.2)) {
                if (audioPlayer.playbackRate > 0 && !audioPlayer.paused) {
                   audioPlayer.pause();
                   isPausedBySync = true;
                   glassCircle.style.borderColor = "var(--secondary)"; // Visual cue
                }
            } else {
                 if (isPausedBySync && audioPlayer.paused) {
                     // Still waiting...
                 }
            }
        }
    }, 50);
}

function handleInput() {
    if (isFinished) return;
    if (!startTime && textarea.value.length === 1) startTimer();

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
            // Error
            errorCount++;
            currentCombo = 0; 
            updateComboUI();
            
            targetTextElement.classList.add("shake");
            errorSound.currentTime = 0;
            errorSound.play().catch(()=>{});
            setTimeout(() => targetTextElement.classList.remove("shake"), 200);
            
            // Visualizer Red Flash
            glassCircle.style.boxShadow = "inset 0 0 50px rgba(255, 0, 80, 0.5)";
            setTimeout(() => glassCircle.style.boxShadow = "", 150);
        } else {
            // Correct
            currentCombo++;
            if(currentCombo > maxCombo) maxCombo = currentCombo;
            updateComboUI();
            
            // Visualizer Pulse (The "Thump")
            glassCircle.classList.add("pulse-beat");
            setTimeout(() => glassCircle.classList.remove("pulse-beat"), 100);
        }
    }

    updateTextColors(userText, currentLineText);

    if (userText === currentLineText) {
        // Line Finished
        if (audioPlayer.paused && isPausedBySync) {
             audioPlayer.play();
             isPausedBySync = false;
             glassCircle.style.borderColor = "rgba(255,255,255,0.05)";
        }
        moveToNextLine(currentLineText.length);
        return;
    }

    updateProgressAndRank(userText.length);
    lastInputLength = userText.length;
}

function updateComboUI() {
    if (currentCombo > 0) {
        comboCounterElement.textContent = currentCombo;
        // Trigger Pop Animation
        comboContainer.classList.remove("combo-pop");
        void comboContainer.offsetWidth; // trigger reflow
        comboContainer.classList.add("combo-pop");
    } else {
        comboCounterElement.textContent = "";
    }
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
    
    // Update SVG Circle
    setProgress(progress);
}

function finishTest() {
    isFinished = true;
    textarea.disabled = true;
    clearInterval(syncInterval);
    audioPlayer.pause();
    
    setProgress(100);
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
        newRecordHtml = `<p style="color:gold;">🏆 NEW RECORD!</p>`;
        updateHighScoreDisplay();
    }

    resultElement.innerHTML = `
        <h2>Song Complete!</h2>
        ${newRecordHtml}
        <div style="font-size:3rem; font-weight:bold; color:var(--primary);">${finalWPM} WPM</div>
        <p>Accuracy: ${accuracy}% | Errors: ${errorCount}</p>
    `;
    resultElement.classList.remove("hidden");
}

function updateHighScoreDisplay() {
    const best = localStorage.getItem("TypingBestWPM") || 0;
    highScoreElement.textContent = `${best} WPM`;
}

function resetTest() {
    clearInterval(timerInterval);
    clearInterval(syncInterval);
    audioPlayer.pause();
    audioPlayer.currentTime = 0;
    isFinished = false;
    startTime = null;
    errorCount = 0;
    lastInputLength = 0;
    currentLineIndex = 0;
    charsTypedInPrevLines = 0;
    currentCombo = 0;
    
    textarea.value = "";
    textarea.disabled = false;
    resultElement.classList.add("hidden");
    restartBtn.classList.add("hidden");
    quickRestartBtn.classList.remove("hidden");
    timerElement.textContent = "0s";
    setProgress(0);
    comboCounterElement.textContent = "";
    glassCircle.style.borderColor = "rgba(255,255,255,0.05)";

    loadNewSong();
    textarea.focus();
}

/* =========================================
   7. EVENT LISTENERS
   ========================================= */
startBtn.addEventListener("click", () => { 
    loadNewSong(); 
    startScreen.classList.add("hidden");
    testScreen.classList.remove("hidden");
    textarea.focus();
});

quickRestartBtn.addEventListener("click", resetTest);
restartBtn.addEventListener("click", resetTest);

textarea.addEventListener("input", handleInput);
textarea.addEventListener("paste", e => e.preventDefault());

speedSlider.addEventListener("input", () => {
    audioPlayer.playbackRate = speedSlider.value;
    speedValueDisplay.textContent = `${speedSlider.value}x`;
});