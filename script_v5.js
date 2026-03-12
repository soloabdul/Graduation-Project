/* =========================================
   1. DATA & CONFIGURATION
   ========================================= */

const ranks = [
    { name: "Beginner", minWpm: 0, color: "#8e8e8e"},
    { name: "Typist", minWpm: 30, color: "#4caf50"},
    { name: "Pro", minWpm: 60, color: "#00f2ea"},
    { name: "Legend", minWpm: 90, color: "#ff0050"}
];

let playlistData = []; // ستكون مصفوفة فارغة في البداية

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
let syncInterval = null; // New Sync Loop
let errorCount = 0;
let lastInputLength = 0;

// Combo Variables
let currentCombo = 0;
let maxCombo = 0;

let isPausedBySync = false; // لمتابعة ما إذا كان البرنامج هو من أوقف الموسيقى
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
const selectionScreen = document.getElementById("selection-screen");
const songListContainer = document.getElementById("song-list-container");
const backBtn = document.getElementById("back-btn");
const exitTestBtn = document.getElementById("exit-test-btn");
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

const speedSlider = document.getElementById("speed-slider");
// إذا أردت إظهار الرقم للمستخدم (اختياري)
const speedDisplay = document.getElementById("speed-value");

// Add interaction logic for the overlay
const textWrapper = document.querySelector('.text-wrapper');
const inputOverlay = document.getElementById('input-overlay');
/* =========================================
   4. CORE FUNCTIONS
   ========================================= */
function startMusicSync() {
    clearInterval(syncInterval);
    
    syncInterval = setInterval(() => {
        if (isFinished || audioPlayer.paused && !isPausedBySync) return;

        const currentTime = audioPlayer.currentTime;
        
        // القوة هنا: نحن ننظر إلى توقيت السطر *التالي*
        // هذا يعني أننا نسمح للسطر الحالي أن ينتهي غنائياً بالكامل
        const nextLineTimestamp = currentLineTimings[currentLineIndex + 1];

        if (nextLineTimestamp) {
            // إذا وصلت الأغنية لبداية السطر التالي والمستخدم لم ينهِ السطر الحالي بعد
            if (currentTime >= (nextLineTimestamp - 0.2)) { // طرح 0.2 ثانية لتوقف أسلس
                if (!isPausedBySync) {
                    audioPlayer.pause();
                    isPausedBySync = true;
                    
                    // إضافة تأثير بصري (اختياري) ليعرف المستخدم أن الأغنية تنتظره
                    statusText.innerHTML = `⚠️ <span style="color: #ff0050;">Waiting for you to finish...</span>`;
                }
            }
        }
    }, 50);
}

async function loadSongsData() {
    try {
        const response = await fetch('songs.json'); // جلب الملف
        if (!response.ok) throw new Error("Could not load songs.json");
        
        playlistData = await response.json(); // تحويل النص إلى مصفوفة JS
        console.log("✅ Songs loaded:", playlistData.length);
        
        // تفعيل زر البداية بعد تحميل البيانات
        startBtn.disabled = false;
        startBtn.textContent = "PLAY NOW ►";
    } catch (error) {
        console.error("❌ Error:", error);
        statusText.textContent = "Error loading songs!";
    }
}

function parseLRC(lrcText) {
    if (!lrcText) return { timings: [], lyrics: [] };

    const lines = lrcText.split('\n');
    const rawData = [];
    const timeRegExp = /\[(\d+):(\d+\.\d+)\]/;

    // 1. First Pass: Parse raw data cleanly
    lines.forEach(line => {
        const match = timeRegExp.exec(line);
        if (match) {
            const minutes = parseFloat(match[1]);
            const seconds = parseFloat(match[2]);
            const timeInSeconds = minutes * 60 + seconds;
            
            let text = line.replace(timeRegExp, "").trim();
            // Clean text
            text = text.toLowerCase().replace(/[,.!?;:]/g, "").replace(/[-]/g, " ");

            if (text.length > 0) {
                rawData.push({ time: timeInSeconds, text: text });
            }
        }
    });

    // 2. Second Pass: Split long lines and interpolate time
    const finalTimings = [];
    const finalLyrics = [];
    const MAX_CHARS = 35; // Maximum characters per line

    for (let i = 0; i < rawData.length; i++) {
        const currentLine = rawData[i];
        const nextLineTime = rawData[i+1] ? rawData[i+1].time : (currentLine.time + 5); // Default 5s if last line
        
        if (currentLine.text.length > MAX_CHARS) {
            // Split logic
            const words = currentLine.text.split(' ');
            let part1 = [];
            let part2 = [];
            let currentCount = 0;
            
            // Build first half
            for (let w of words) {
                if (currentCount + w.length < (currentLine.text.length / 2) + 5) { // Split roughly in middle
                    part1.push(w);
                    currentCount += w.length + 1;
                } else {
                    part2.push(w);
                }
            }
            
            const textPart1 = part1.join(' ');
            const textPart2 = part2.join(' ');

            // Calculate Interpolated Time
            // We assume the first part takes up time proportional to its length
            const totalDuration = nextLineTime - currentLine.time;
            const splitRatio = textPart1.length / currentLine.text.length;
            const midTime = currentLine.time + (totalDuration * splitRatio);

            // Push Part 1
            finalTimings.push(currentLine.time);
            finalLyrics.push(textPart1);

            // Push Part 2 (with calculated time)
            finalTimings.push(midTime);
            finalLyrics.push(textPart2);

        } else {
            // Line is short enough, keep as is
            finalTimings.push(currentLine.time);
            finalLyrics.push(currentLine.text);
        }
    }

    return { timings: finalTimings, lyrics: finalLyrics };
}

function initGame() {
    updateHighScoreDisplay();
    
    // تعطيل الزر مؤقتاً حتى تكتمل عملية الجلب
    startBtn.disabled = true;
    startBtn.textContent = "LOADING...";

    loadSongsData(); // استدعاء دالة الجلب
    // REMOVED the loadProgress() check from here
}

async function loadSelectedSong(index) {
    if (playlistData.length === 0) return;

    // Use the index passed from the selection menu
    currentSongIndex = index;
    const song = playlistData[currentSongIndex];

    try {
        const response = await fetch(song.lrcFile);
        if (!response.ok) throw new Error("LRC file not found");
        
        const lrcText = await response.text();
        const parsedData = parseLRC(lrcText);
        
        currentSongLines = parsedData.lyrics;
        currentLineTimings = parsedData.timings;

        // Set Audio
        audioPlayer.src = song.url;
        audioPlayer.volume = 0.5;
        
        currentLineIndex = 0;
        charsTypedInPrevLines = 0;
        statusText.textContent = "Song: " + song.title;
        renderCurrentLine();
        
    } catch (error) {
        console.error("Could not load lyrics for this song:", error);
        statusText.textContent = "Error loading song data";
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
    
    // Show user current status
    const songTitle = playlistData[currentSongIndex].title;
    statusText.innerHTML = `${songTitle} <span style="opacity:0.5; font-size:0.8em; margin-left:10px;">(Line ${currentLineIndex + 1}/${currentSongLines.length})</span>`;
}

function startTimer() {
    if (startTime) return; 

    startTime = Date.now();
    
    // Play Audio
    audioPlayer.play().catch(e => console.log("Audio play blocked", e));

    // Start UI Timer
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        timerElement.textContent = `${elapsed}s`;
    }, 1000);

    audioPlayer.playbackRate = speedSlider.value; // تأكيد السرعة عند البدء
    audioPlayer.play();
    
    // Start The Sync Checkpoint System
    startSyncSystem();

    startMusicSync(); // تفعيل المزامنة الذكية
}
function renderSongList() {
    songListContainer.innerHTML = ""; // Clear existing list
    
    playlistData.forEach((song, index) => {
        // Create the card
        const card = document.createElement("div");
        card.className = "song-card";
        
        // Extract Artist and Title (Assuming title is "Artist - Song")
        // Or just use song.title if it's already formatted
        
        card.innerHTML = `
            <div class="song-info">
                <span class="song-title">${song.title}</span>
                <span class="song-artist">NCS Release</span>
            </div>
            <div class="play-icon">▶</div>
        `;
        
        // Add Click Event
        card.addEventListener("click", () => {
            selectSong(index);
        });
        
        songListContainer.appendChild(card);
    });
}

function selectSong(index) {
    currentSongIndex = index;
    selectionScreen.classList.add("hidden");
    testScreen.classList.remove("hidden");
    
    // Now trigger the game load for this specific song
    loadSelectedSong(index);
}

/* =========================================
   5. SYNC SYSTEM (CHECKPOINT STRATEGY)
   ========================================= */

function startSyncSystem() {
    clearInterval(syncInterval);
    
    // Check every 50ms
    syncInterval = setInterval(() => {
        if (isFinished || audioPlayer.paused && audioPlayer.currentTime === 0) return;

        // Where should we be?
        // Get the end time for the CURRENT line being typed
        const currentLineEndTime = currentLineTimings[currentLineIndex];

        if (currentLineEndTime) {
            const currentTime = audioPlayer.currentTime;
            const timeBuffer = 0.2; // 200ms buffer before the exact deadline

            // LOGIC: If audio reaches the end of the line, BUT user is still on this line
            if (currentTime >= (currentLineEndTime - timeBuffer)) {
                // User hasn't finished the line yet!
                if (audioPlayer.playbackRate > 0) {
                   // Pause smoothly or abruptly
                   audioPlayer.pause();
                   
                   // Optional: Visual cue that music is waiting
                   document.querySelector('.app').style.boxShadow = "0 0 40px rgba(255, 165, 0, 0.3)"; // Orange glow = waiting
                   speedValueDisplay.textContent = "WAITING...";
                   speedValueDisplay.style.color = "orange";
                }
            } else {
                // Ensure music is playing if it was paused
                if (audioPlayer.paused && !isFinished) {
                    audioPlayer.play();
                    document.querySelector('.app').style.boxShadow = ""; // Reset glow
                    speedValueDisplay.textContent = "SYNCED";
                    speedValueDisplay.style.color = "var(--primary)";
                }
            }
        }
    }, 50);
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

    let userText = textarea.value;
    const currentLineText = currentSongLines[currentLineIndex];

    // Prevent Over-typing (Limits input to line length)
    if (userText.length > currentLineText.length) {
        userText = userText.substring(0, currentLineText.length);
        textarea.value = userText;
    }

    const currentLength = userText.length;
    const currentIndex = currentLength - 1;

    // --- STRICT COMBO LOGIC START ---

    // Case 1: BACKSPACE DETECTED (Strict Penalty)
    // If the text is shorter than before, the user made a correction.
    // We reset the combo to 0 to prevent "farming" points.
    if (currentLength < lastInputLength) {
        currentCombo = 0;
        updateComboUI();
    } 
    // Case 2: NEW CHARACTER TYPED
    // Only check for accuracy if the length INCREASED
    else if (currentLength > lastInputLength) {
        const typedChar = userText[currentIndex];
        const expectedChar = currentLineText[currentIndex];

        if (typedChar === expectedChar) {
            // Correct Character
            currentCombo++;
            if (currentCombo > maxCombo) maxCombo = currentCombo;
            
            // Visuals
            updateComboUI();
            comboElement.classList.add("pulse-combo");
            setTimeout(() => comboElement.classList.remove("pulse-combo"), 100);
        } else {
            // Wrong Character
            currentCombo = 0;
            updateComboUI();
            
            // Error Visuals
            errorCount++;
            targetTextElement.classList.add("shake");
            errorSound.currentTime = 0;
            errorSound.play().catch(()=>{});
            setTimeout(() => targetTextElement.classList.remove("shake"), 200);
        }
    }
    // --- STRICT COMBO LOGIC END ---

    // Always update visuals and tracking
    updateTextColors(userText, currentLineText);
    lastInputLength = currentLength;

    // Check if line is finished
    if (userText === currentLineText) {
        // Unpause if waiting
        if (audioPlayer.paused) {
             audioPlayer.play();
             document.querySelector('.app').style.boxShadow = "";
             speedValueDisplay.textContent = "SYNCED";
             speedValueDisplay.style.color = "var(--primary)";
        }
        moveToNextLine(currentLineText.length);
        return;
    }

    updateProgressAndRank(currentLength);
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

    // إذا كانت الأغنية متوقفة وتنتظرنا.. شغّلها فوراً!
    if (isPausedBySync) {
        audioPlayer.play();
        isPausedBySync = false;
        // إعادة نص الحالة لاسم الأغنية
        const song = playlistData[currentSongIndex];
        statusText.textContent = "Song: " + song.title;
    }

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
   7. UI HELPERS & RESULTS
   ========================================= */
// (Same as before, simplified for brevity)

function updateComboUI() {
    const stage = document.querySelector('.typing-stage');
    
    // Show/Hide Combo
    if (currentCombo > 5) {
        comboElement.textContent = currentCombo;
        comboElement.classList.remove("hidden");
        comboLabel.classList.remove("hidden");
        
        // Add Pulse Effect
        stage.classList.add("pulse-combo");
        setTimeout(() => stage.classList.remove("pulse-combo"), 100);
    } else {
        comboElement.classList.add("hidden");
        comboLabel.classList.add("hidden");
    }

    // Border Colors based on intensity
    if (currentCombo > 30) {
        appContainer.style.borderColor = "var(--secondary)";
        appContainer.style.boxShadow = "0 0 60px rgba(255, 0, 80, 0.2)";
    } else if (currentCombo > 15) {
        appContainer.style.borderColor = "var(--primary)";
        appContainer.style.boxShadow = "0 0 60px rgba(0, 242, 234, 0.2)";
    } else {
        appContainer.style.borderColor = "var(--glass-border)";
        appContainer.style.boxShadow = "";
    }
}

function updateHighScoreDisplay() {
    const best = localStorage.getItem("TypingBestWPM") || 0;
    highScoreElement.textContent = `Best: ${best} WPM`;
}

function finishTest() {
    isFinished = true;
    textarea.disabled = true;
    
    // Stop Everything
    clearInterval(syncInterval);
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
            <div><p>SPEED</p><h3>${finalWPM} WPM</h3></div>
            <div><p>ACCURACY</p><h3>${accuracy}%</h3></div>
            <div><p>ERRORS</p><h3>${errorCount}</h3></div>
        </div>
    `;
    resultElement.classList.remove("hidden");
}

function resetTest() {
    // 1. Stop Everything
    clearInterval(timerInterval);
    clearInterval(syncInterval);
    audioPlayer.pause();
    audioPlayer.currentTime = 0; // Rewind song
    
    // 2. Reset Variables
    isFinished = false;
    startTime = null;
    errorCount = 0;
    lastInputLength = 0;
    currentLineIndex = 0; // Reset line index
    charsTypedInPrevLines = 0;
    currentCombo = 0;
    
    // 3. Reset UI
    updateComboUI();
    textarea.value = "";
    textarea.disabled = false;
    textarea.blur(); // <--- ADD THIS: Force blur so overlay appears
    textWrapper.classList.remove('focused'); // <--- ADD THIS: Ensure visual reset
    resultElement.classList.add("hidden");
    restartBtn.classList.add("hidden");
    quickRestartBtn.classList.remove("hidden");
    timerElement.textContent = "0s";
    progressBar.style.width = "0%";
    
    // 4. Reset Status Text
    speedValueDisplay.textContent = "SYNCED";
    speedValueDisplay.style.color = "var(--primary)";
    document.querySelector('.app').style.boxShadow = "";
    
    const song = playlistData[currentSongIndex];
    statusText.textContent = "Song: " + song.title;

    // 5. CRITICAL FIX: Re-render the first line of the song
    renderCurrentLine(); 

}
function showTestScreen() {
    startScreen.classList.add("hidden");
    testScreen.classList.remove("hidden");
    textarea.focus();
}

/* =========================================
   8. EVENT LISTENERS
   ========================================= */

window.addEventListener("load", initGame);

startBtn.addEventListener("click", () => {
    // Ensure songs are loaded
    if (playlistData.length === 0) return;
    
    renderSongList(); // Refresh list
    startScreen.classList.add("hidden");
    selectionScreen.classList.remove("hidden");
});

backBtn.addEventListener("click", () => {
    selectionScreen.classList.add("hidden");
    startScreen.classList.remove("hidden");
});

quickRestartBtn.addEventListener("click", resetTest);
restartBtn.textContent = "Back to Menu"; 
restartBtn.addEventListener("click", () => {
    resetTest(); // Reset internal state
    testScreen.classList.add("hidden");
    selectionScreen.classList.remove("hidden"); // Go to menu
});

textarea.addEventListener("input", handleInput);
textarea.addEventListener("paste", e => e.preventDefault());

speedSlider.addEventListener("input", () => {
    const speed = speedSlider.value;
    audioPlayer.playbackRate = speed; // هنا يحدث السحر!
    
    // تحديث النص ليظهر للمستخدم (مثلاً: Speed: 0.8x)
    if (speedDisplay) {
        speedDisplay.textContent = `${speed}x`;
    }
});

exitTestBtn.addEventListener("click", () => {
        // Stop the game
        clearInterval(timerInterval);
        clearInterval(syncInterval);
        audioPlayer.pause();
        audioPlayer.currentTime = 0;
        
        // Reset state
        isFinished = false;
        startTime = null;
        textarea.value = "";
        
        // Switch screens
        testScreen.classList.add("hidden");
        selectionScreen.classList.remove("hidden");
        
        // Refresh song list in case we want to re-animate or update
        renderSongList();
});

// When clicking the overlay, focus the textarea
inputOverlay.addEventListener('click', () => {
    textarea.focus();
});

// Detect when textarea gains/loses focus to toggle styles
textarea.addEventListener('focus', () => {
    textWrapper.classList.add('focused');
});

textarea.addEventListener('blur', () => {
    textWrapper.classList.remove('focused');
});