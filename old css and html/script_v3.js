/* =========================================
   1. DATA & CONFIGURATION (JSON STRUCTURE)
   ========================================= */

// Ranks Configuration
const ranks = [
    { name: "Beginner", minWpm: 0, color: "#8e8e8e"},
    { name: "Typist", minWpm: 30, color: "#4caf50"},
    { name: "Pro", minWpm: 60, color: "#00f2ea"},
    { name: "Legend", minWpm: 90, color: "#ff0050"}
];

// Playlist Data (This mimics a JSON file structure)
const playlistData = [
    { 
        id: 1,
        title: "Alan Walker - Fade", 
        url: "sounds/faded.m4a", 
        lyrics: `You were the shadow to my light
Did you feel us?
Another star, you fade away
Afraid our aim is out of sight
Wanna see us alive

Where are you now?
Where are you now?
Where are you now?
Was it all in my fantasy?
Where are you now?
Were you only imaginary?

Where are you now?
Atlantis, under the sea, under the sea
Where are you now? Another dream
The monster's running wild inside of me

I'm faded, I'm faded
So lost, I'm faded, I'm faded
So lost, I'm faded`
    },
    { 
        id: 2,
        title: "Cartoon - On & On", 
        url: "sounds/on_on.m4a", 
        lyrics: `Hold me close til I get up
Time is barely on our side
I don't want to waste what's left
The storms we chase are leading us
And love is all we'll ever trust
Yeah, no, I don't want to waste what's left

And on and on we'll go
Through the wastelands, through the highways
'Til my shadow turns to sun rays
And on and on we'll go
Through the wastelands, through the highways
And on and on we'll go`
    },
    { 
        id: 3,
        title: "Janji - Heroes Tonight", 
        url: "sounds/heroes_tonight.m4a", 
        lyrics: `I'm walking alone 
the streets are empty
The only thing I can see
is my own silhouette
I'm getting stronger
step by step
The clock is ticking
but there is no time for regrets
I've been flying 
from town to town
From London to Taiwan
I've been all 
around the globe
Trying to protect 
your soul
We are heroes tonight`
    }
];

/* =========================================
   2. STATE MANAGEMENT
   ========================================= */

let currentSongLines = [];
let currentLineIndex = 0;
let charsTypedInPrevLines = 0;
let currentSongIndex = 0;
// --- متغيرات جديدة للتحكم في تزامن الصوت ---
let inactivityTimeout = null;
const INACTIVITY_DELAY = 1000; // مدة الانتظار (بالملي ثانية) قبل إيقاف الموسيقى
const WORD_LENGTH = 5;

// Variables
let isFinished = false;
let startTime = null;
let timerInterval = null;
let errorCount = 0;
let lastInputLength = 0;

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

// Buttons & Inputs
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const quickRestartBtn = document.getElementById("quick-restart-btn");
const speedSlider = document.getElementById("speed-slider");

// Audio
const audioPlayer = document.getElementById("bg-music");
const errorSound = document.getElementById("error-sound");

// Combo UI
const comboElement = document.getElementById("combo-counter");
const comboLabel = document.getElementById("combo-label");
const appContainer = document.querySelector(".app");

/* =========================================
   4. CORE FUNCTIONS
   ========================================= */

function initGame() {
    updateHighScoreDisplay();
    // Try to load saved state, otherwise load new song
    if (!loadProgress()) {
        // No saved state, wait for user to click Start
    }
}

function loadNewSong() {
    // Pick a random song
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
    
    // Preview next line
    if (currentLineIndex + 1 < currentSongLines.length) {
        nextLineElement.textContent = currentSongLines[currentLineIndex + 1];
    } else {
        nextLineElement.textContent = ""; 
    }
    
    // Update Song Status with Line count
    const songTitle = playlistData[currentSongIndex].title;
    statusText.innerHTML = `${songTitle} <span style="opacity:0.5; font-size:0.8em; margin-left:10px;">(Line ${currentLineIndex + 1}/${currentSongLines.length})</span>`;
}

function startTimer(existingElapsed = 0) {
    if (startTime) return; // Prevent double start

    startTime = Date.now() - (existingElapsed * 1000);
    
    // Play Music safely
    const songUrl = playlistData[currentSongIndex].url;
    if(songUrl) {
        audioPlayer.src = songUrl;
        audioPlayer.volume = 0.5;
        audioPlayer.playbackRate = speedSlider.value;
        
        // Safety check for audio
        const playPromise = audioPlayer.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.warn("Auto-play prevented. User interaction required.", error);
            });
        }
    }

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        timerElement.textContent = `${elapsed}s`;
    }, 1000);
}

function updatePlaybackSpeed() {
    const speed = speedSlider.value;
    audioPlayer.playbackRate = speed;
    speedValueDisplay.textContent = `${speed}x`;
    speedValueDisplay.style.color = speed < 1.0 ? "#ff9800" : "var(--primary)";
}

/* =========================================
   5. INPUT LOGIC (THE CORE)
   ========================================= */

function handleInput() {
    if (isFinished) return;

    // 1. إدارة تشغيل الموسيقى بناءً على الكتابة
    toggleMusic(true); // شغل الموسيقى فوراً عند الكتابة
    
    // إعادة ضبط مؤقت التوقف: إذا لم يكتب المستخدم خلال ثانية، ستتوقف الموسيقى
    clearTimeout(inactivityTimeout);
    inactivityTimeout = setTimeout(() => {
        if (!isFinished) toggleMusic(false);
    }, INACTIVITY_DELAY);

    // 1. Start Timer on first keypress
    if (!startTime && textarea.value.length === 1) {
        startTimer();
    }

    let userText = textarea.value;
    const currentLineText = currentSongLines[currentLineIndex];

    // 2. Prevent Over-typing (UX Fix)
    // If user types more than the line length, cut it off
    if (userText.length > currentLineText.length) {
        userText = userText.substring(0, currentLineText.length);
        textarea.value = userText;
        // Optional: Shake effect to indicate limit reached
        if(userText !== currentLineText) {
             targetTextElement.classList.add("shake");
             setTimeout(() => targetTextElement.classList.remove("shake"), 200);
        }
    }

    const currentIndex = userText.length - 1;

    // 3. Error & Combo Logic
    // Only check the newly typed character if input length increased
    if (userText.length > lastInputLength) {
        const typedChar = userText[currentIndex];
        const expectedChar = currentLineText[currentIndex];

        if (typedChar !== expectedChar) {
            // ❌ WRONG
            errorCount++;
            currentCombo = 0; 
            updateComboUI();
            
            targetTextElement.classList.add("shake");
            errorSound.currentTime = 0;
            errorSound.play().catch(()=>{}); // Catch error if sound fails
            setTimeout(() => targetTextElement.classList.remove("shake"), 200);
        } else {
            // ✅ CORRECT
            currentCombo++;
            if(currentCombo > maxCombo) maxCombo = currentCombo;
            updateComboUI();
            
            // Visual Pop
            comboElement.classList.add("pulse-combo");
            setTimeout(() => comboElement.classList.remove("pulse-combo"), 100);
        }
    }

    // 4. Update UI Colors
    updateTextColors(userText, currentLineText);

    // 5. Check Line Completion
    if (userText === currentLineText) {
        moveToNextLine(currentLineText.length);
        return;
    }

    // 6. Update Progress & Rank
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
            if (index === userText.length) span.classList.add("active"); // Cursor position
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
        saveProgress();
    }
}

function updateProgressAndRank(currentInputLength) {
    // Progress Bar
    const totalSongChars = playlistData[currentSongIndex].lyrics.replace(/\n/g, "").length;
    const currentTotalTyped = charsTypedInPrevLines + currentInputLength;
    const progress = (currentTotalTyped / totalSongChars) * 100;
    progressBar.style.width = `${Math.min(100, progress)}%`;

    // WPM Calculation
    if(startTime) {
        const timeElapsedMin = (Date.now() - startTime) / 1000 / 60;
        // Avoid division by zero
        if (timeElapsedMin > 0) {
            const currentWpm = Math.round((currentTotalTyped / WORD_LENGTH) / timeElapsedMin);
            
            // Update Rank
            const currentRank = [...ranks].reverse().find(r => currentWpm >= r.minWpm) || ranks[0];
            rankDisplay.textContent = currentRank.name;
            rankDisplay.style.color = currentRank.color;
            document.querySelector(".app").style.borderColor = currentRank.color;
        }
    }
}

/* =========================================
   6. UI HELPERS (Combo & Results)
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

    // Intensity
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

// دالة التحكم في تشغيل/إيقاف الموسيقى مع تأثير Fade
function toggleMusic(play) {
    if (play) {
        if (audioPlayer.paused) {
            audioPlayer.volume = 0; // ابدأ بصوت منخفض
            audioPlayer.play().catch(() => {});
            fadeAudio(0.5); // ارفع الصوت تدريجياً إلى 0.5
        }
    } else {
        if (!audioPlayer.paused) {
            fadeAudio(0, () => audioPlayer.pause()); // اخفض الصوت ثم أوقف التشغيل
        }
    }
}

// دالة لتغيير مستوى الصوت بنعومة (Fade Effect)
function fadeAudio(targetVolume, callback) {
    const step = 0.05;
    const interval = 50;
    
    let fade = setInterval(() => {
        if (Math.abs(audioPlayer.volume - targetVolume) < step) {
            audioPlayer.volume = targetVolume;
            clearInterval(fade);
            if (callback) callback();
        } else {
            audioPlayer.volume += (targetVolume > audioPlayer.volume ? step : -step);
        }
    }, interval);
}

function finishTest() {
    isFinished = true;
    textarea.disabled = true;
    
    audioPlayer.pause();
    
    progressBar.style.width = "100%";
    restartBtn.classList.remove("hidden");
    quickRestartBtn.classList.add("hidden");
    
    clearInterval(timerInterval);
    clearProgress();
    calculateResult();
}

function calculateResult() {
    const totalChars = charsTypedInPrevLines + textarea.value.length;
    const timeTaken = Math.max(1, (Date.now() - startTime) / 1000); 
    const netWPM = Math.round(((totalChars - errorCount) / WORD_LENGTH) / (timeTaken / 60));
    const finalWPM = Math.max(0, netWPM);
    const accuracy = Math.max(0, Math.round(((totalChars - errorCount) / totalChars) * 100));

    // Save High Score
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
   7. CONTROL & RESET
   ========================================= */

function resetTest() {
    // 1. Clear Timers
    clearInterval(timerInterval);
    
    // 2. Stop Audio
    audioPlayer.pause();
    audioPlayer.currentTime = 0;
    
    // 3. Reset Variables
    isFinished = false;
    startTime = null; // Important: Force timer to wait for input
    errorCount = 0;
    lastInputLength = 0;
    currentLineIndex = 0;
    charsTypedInPrevLines = 0;
    
    // 4. Reset Combo
    currentCombo = 0;
    maxCombo = 0;
    updateComboUI();

    // 5. Reset UI Elements
    textarea.value = "";
    textarea.disabled = false;
    resultElement.classList.add("hidden");
    restartBtn.classList.add("hidden");
    quickRestartBtn.classList.remove("hidden");
    timerElement.textContent = "0s";
    progressBar.style.width = "0%";
    
    // 6. Reset Rank
    rankDisplay.textContent = "Beginner";
    rankDisplay.style.color = "#8e8e8e";
    document.querySelector(".app").style.borderColor = "var(--glass-border)";
    
    // 7. Clear Storage & Reload
    clearProgress();
    loadNewSong();
    
    // 8. Focus
    textarea.focus();
}

function showTestScreen() {
    startScreen.classList.add("hidden");
    testScreen.classList.remove("hidden");
    textarea.focus();
}

/* =========================================
   8. LOCAL STORAGE HANDLING
   ========================================= */

function saveProgress() {
    if(isFinished) return;
    const elapsed = startTime ? (Date.now() - startTime) / 1000 : 0;
    const state = {
        songIndex: currentSongIndex,
        lineIndex: currentLineIndex,
        prevChars: charsTypedInPrevLines,
        errors: errorCount,
        elapsed: elapsed,
        isActive: true
    };
    localStorage.setItem("TypingSessionV2", JSON.stringify(state));
}

function loadProgress() {
    const saved = localStorage.getItem("TypingSessionV2");
    if (!saved) return false;
    
    try {
        const state = JSON.parse(saved);
        if (!state.isActive) return false;

        currentSongIndex = state.songIndex;
        
        // Safety check: if song index is out of bounds (e.g. data changed)
        if (currentSongIndex >= playlistData.length) return false;

        const fullLyrics = playlistData[currentSongIndex].lyrics;
        currentSongLines = fullLyrics.split('\n').map(line => line.trim()).filter(line => line.length > 0);

        currentLineIndex = state.lineIndex;
        charsTypedInPrevLines = state.prevChars;
        errorCount = state.errors;
        
        renderCurrentLine();
        showTestScreen();
        if (state.elapsed > 0) startTimer(state.elapsed);
        return true;
    } catch (e) {
        console.error("Failed to load save:", e);
        return false;
    }
}

function clearProgress() {
    localStorage.removeItem("TypingSessionV2");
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
// Block pasting to prevent cheating
textarea.addEventListener("paste", e => e.preventDefault());

speedSlider.addEventListener("input", updatePlaybackSpeed);