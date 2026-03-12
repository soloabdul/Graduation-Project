const ranks = [
    { name: "Beginner", minWpm: 0, color: "#8e8e8e"},
    { name: "Typist", minWpm: 30, color: "#4caf50"},
    { name: "Pro", minWpm: 60, color: "#00f2ea"},
    { name: "Legend", minWpm: 90, color: "#ff0050"}
];

const playlist = [
    { 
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
So lost, I'm faded

These shallow waters never met what I needed
I'm letting go, a deeper dive
Eternal silence of the sea
I'm breathing, alive

Where are you now?
Where are you now?
Under the bright but faded lights
You set my heart on fire
Where are you now?
Where are you now?

Where are you now?
Atlantis, under the sea, under the sea
Where are you now? Another dream
The monster's running wild inside of me

I'm faded, I'm faded
So lost, I'm faded, I'm faded
So lost, I'm faded`
    },
    { 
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
And on and on we'll go

Finding life along the way
Melodies we hadn't played
No, I don't want no rest
Echoing around these walls
Fighting to create a song
I don't want to miss a beat

And on and on we'll go
Through the wastelands, through the highways
'Til my shadow turns to sun rays
And on and on we'll go
Through the wastelands, through the highways
And on and on we'll go

And we'll grow in number
Fueled by thunder, see the horizon
Turn us into thousands
And we'll grow in number
Fueled by thunder, see the horizon
Turn us into thousands

And on and on we'll go
Through the wastelands, through the highways
'Til my shadow turns to sun rays
And on and on we'll go
Through the wastelands, through the highways
And on and on we'll go`
    },
    { 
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
We are heroes tonight
We will fly 
above the sky
We are heroes tonight 
yeah
We are heroes tonight
We will fly 
above the sky
We are heroes tonight
yeah
Night, yeah
I'm feeling
like a dynamite
Ready to explode 
right up in the sky
I need you to listen
I need you to hear
And don't show any fear`
    }
];

let currentSongLines = [];
let currentLineIndex = 0;
let charsTypedInPrevLines = 0;
let currentsongIndex = 0;
const WORD_LENGTH = 5;

// Elements
const textarea = document.getElementById("typing-input");
const targetTextElement = document.getElementById("target-text");
const restartBtn = document.getElementById("restart-btn");
const quickRestartBtn = document.getElementById("quick-restart-btn");
const resultElement = document.getElementById("result");
const timerElement = document.getElementById("timer");
const progressBar = document.getElementById("progress-bar");
const statusText = document.getElementById("status-text");
const rankDisplay = document.getElementById("rank-display");
const startScreen = document.getElementById("start-screen");
const testScreen = document.getElementById("test-screen");
const startBtn = document.getElementById("start-btn");
const audioPlayer = document.getElementById("bg-music");
const errorSound = document.getElementById("error-sound");
const highScoreElement = document.getElementById("high-score");
const speedSlider = document.getElementById("speed-slider");
const speedValueDisplay = document.getElementById("speed-value");
const nextLineElement = document.getElementById("next-line-preview");

// Combo Elements & Variables
const comboElement = document.getElementById("combo-counter");
const comboLabel = document.getElementById("combo-label");
const appContainer = document.querySelector(".app");
let currentCombo = 0;
let maxCombo = 0;

let syncInterval; 

// Variables
let isFinished = false;
let startTime = null;
let timerInterval = null;
let errorCount = 0;
let lastInputLength = 0;


/* =========================================
   CORE FUNCTIONS
   ========================================= */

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
    
    statusText.innerHTML = `${playlist[currentsongIndex].title} <span style="opacity:0.5; font-size:0.8em; margin-left:10px;">(Line ${currentLineIndex + 1}/${currentSongLines.length})</span>`;
}


function updatePlaybackSpeed() {
    const speed = speedSlider.value;
    audioPlayer.playbackRate = speed;
    speedValueDisplay.textContent = `${speed}x`;
    
    if(speed < 1.0) {
        speedValueDisplay.style.color = "#ff9800"; 
    } else {
        speedValueDisplay.style.color = "var(--primary)"; 
    }
}

function updateHighScoreDisplay() {
    const best = localStorage.getItem("TypingBestWPM") || 0;
    highScoreElement.textContent = `Best: ${best} WPM`;
}

// New Function: Update Combo UI
function updateComboUI() {
    if (currentCombo > 5) {
        comboElement.textContent = currentCombo;
        comboElement.classList.remove("hidden");
        comboLabel.classList.remove("hidden");
    } else {
        comboElement.classList.add("hidden");
        comboLabel.classList.add("hidden");
    }

    // Visual Intensity based on combo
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

function showTestScreen() {
    startScreen.classList.add("hidden");
    testScreen.classList.remove("hidden");
    textarea.focus();
}

function startTimer(existingElapsed = 0) {
    startTime = Date.now() - (existingElapsed * 1000);
    
    // Play Music (Fixed Clean Version)
    if(playlist[currentsongIndex].url) {
        audioPlayer.src = playlist[currentsongIndex].url;
        audioPlayer.volume = 0.5;
        audioPlayer.playbackRate = speedSlider.value;
        audioPlayer.currentTime = 0;
        
        // Handle auto-play restrictions
        const playPromise = audioPlayer.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.log("Auto-play prevented (User must interact first):", error);
            });
        }
    }

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        timerElement.textContent = `${elapsed}s`;
    }, 1000);
}

function startWaitMode() {
    // This is a placeholder for future detailed sync logic
    clearInterval(syncInterval);
    syncInterval = setInterval(() => {
        if (!audioPlayer.src || isFinished) return;
        // Logic for checking timing would go here
    }, 100);
}

/* =========================================
   INPUT HANDLING
   ========================================= */

function handleInput() {
    if (isFinished) return;

    if (!startTime && textarea.value.length === 1) {
        startTimer();
    }

    const userText = textarea.value;
    const currentLineText = currentSongLines[currentLineIndex];
    const currentIndex = userText.length - 1;

    // منع الكتابة الإضافية
    if (userText.length > currentLineText.length) {
        textarea.value = userText.substring(0, currentLineText.length);
        return;
    }
    
    // Error Checking & Combo Logic
    if (userText.length > lastInputLength) {
        if (currentIndex < currentLineText.length) {
            const typedChar = userText[currentIndex];
            const expectedChar = currentLineText[currentIndex];

            if (typedChar !== expectedChar) {
                // ❌ WRONG
                errorCount++;
                currentCombo = 0; // Reset Combo
                updateComboUI();
                
                targetTextElement.classList.add("shake");
                errorSound.currentTime = 0;
                errorSound.play();
                setTimeout(() => targetTextElement.classList.remove("shake"), 200);
            } else {
                // ✅ CORRECT
                currentCombo++;
                if(currentCombo > maxCombo) maxCombo = currentCombo;
                updateComboUI();
                
                // Trigger simple pop animation
                comboElement.classList.add("pulse-combo");
                setTimeout(() => comboElement.classList.remove("pulse-combo"), 100);
            }
        } else {
            // Typing beyond line length counts as error
            errorCount++;
            currentCombo = 0;
            updateComboUI();
        }
    }

    // Coloring
    const spans = targetTextElement.querySelectorAll("span");
    spans.forEach((span, index) => {
        const typedChar = userText[index];
        const expectedChar = currentLineText[index];

        span.classList.remove("active", "correct", "wrong");

        if (typedChar == null) {
            if (index === userText.length) span.classList.add("active");
        } else if (typedChar === expectedChar) {
            span.classList.add("correct");
        } else {
            span.classList.add("wrong");
        }
    });

    // Line Finished Logic
    if (userText === currentLineText) {
        charsTypedInPrevLines += currentLineText.length; 
        textarea.value = "";
        lastInputLength = 0;
        currentLineIndex++;

        if (currentLineIndex >= currentSongLines.length) {
            finishTest();
        } else {
            renderCurrentLine();
            saveProgress();
        }
        return;
    }

    // Progress Bar Logic
    const totalSongChars = playlist[currentsongIndex].lyrics.replace(/\n/g, "").length;
    const currentTotalTyped = charsTypedInPrevLines + userText.length;
    const progress = (currentTotalTyped / totalSongChars) * 100;
    progressBar.style.width = `${Math.min(100, progress)}%`;

    // WPM & Rank Logic
    lastInputLength = userText.length;
    let currentWpm = 0;
    if(startTime) {
        const timeElapsedMin = (Date.now() - startTime) / 1000 / 60;
        currentWpm = Math.round((currentTotalTyped / WORD_LENGTH) / timeElapsedMin) || 0;
    }
    
    const currentRank = [...ranks].reverse().find(r => currentWpm >= r.minWpm) || ranks[0];
    rankDisplay.textContent = currentRank.name;
    rankDisplay.style.color = currentRank.color;
    document.querySelector(".app").style.borderColor = currentRank.color;
}

/* =========================================
   SAVE / LOAD
   ========================================= */
function saveProgress() {
    if(isFinished) return;
    const elapsed = startTime ? (Date.now() - startTime) / 1000 : 0;
    const state = {
        songIndex: currentsongIndex,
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
    const state = JSON.parse(saved);
    if (!state.isActive) return false;

    currentsongIndex = state.songIndex;
    const fullLyrics = playlist[currentsongIndex].lyrics;
    currentSongLines = fullLyrics.split('\n').map(line => line.trim()).filter(line => line.length > 0);

    currentLineIndex = state.lineIndex;
    charsTypedInPrevLines = state.prevChars;
    errorCount = state.errors;
    
    renderCurrentLine();
    showTestScreen();
    if (state.elapsed > 0) startTimer(state.elapsed);
    textarea.focus();
    return true;
}

function clearProgress() {
    localStorage.removeItem("TypingSessionV2");
}

/* =========================================
   FINISH & RESET
   ========================================= */

function finishTest() {
    isFinished = true;
    textarea.disabled = true;
    
    audioPlayer.pause();
    audioPlayer.currentTime = 0;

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

function resetTest() {
    clearInterval(timerInterval);
    clearProgress();
    audioPlayer.pause(); 
    audioPlayer.currentTime = 0;
    
    textarea.value = "";
    textarea.disabled = false;
    isFinished = false;
    startTime = null;
    errorCount = 0;
    lastInputLength = 0;
    currentLineIndex = 0;
    charsTypedInPrevLines = 0;
    
    // Reset Combo
    currentCombo = 0;
    updateComboUI();

    resultElement.classList.add("hidden");
    restartBtn.classList.add("hidden");
    quickRestartBtn.classList.remove("hidden");
    
    timerElement.textContent = "0s";
    progressBar.style.width = "0%";
    rankDisplay.textContent = "Beginner";
    rankDisplay.style.color = "#8e8e8e";
    
    loadNewSong();
    textarea.focus();
}

function loadNewSong(){
    currentsongIndex = Math.floor(Math.random() * playlist.length);
    const song = playlist[currentsongIndex];
    
    if (song.lyricsData) {
        currentSongLines = song.lyricsData;
        textToType = song.lyricsData.map(l => l.text).join(" "); 
    } else {
        textToType = song.lyrics;
        currentSongLines = textToType.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    }

    statusText.textContent = "Song: " + song.title;
    renderCurrentLine(); // Fixed function name call
}

window.addEventListener("load", () => {
    updateHighScoreDisplay();
    if (!loadProgress()) { /* Default Load */ }
});

startBtn.addEventListener("click", () => { loadNewSong(); showTestScreen(); });
quickRestartBtn.addEventListener("click", resetTest);
restartBtn.addEventListener("click", resetTest);
textarea.addEventListener("input", handleInput);
textarea.addEventListener("paste", e => e.preventDefault());
speedSlider.addEventListener("input", updatePlaybackSpeed);