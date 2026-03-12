/**
 * مشروع اختبار سرعة الكتابة (Typing Test)
 * تم تحسين الكود وإصلاح الأخطاء المنطقية والنحوية
 */

// some songs from NCS

const ranks = [
    { name: "Beginner 🐢", minWpm: 0, color: "#8e8e8e"},
    { name: "Typist ⌨", minWpm: 30, color: "#4caf50"},
    { name: "Pro 🚀", minWpm: 30, color: "#007AFF"},
    { name: "King Mode", minWpm: 100, color: "#FF3B30"}
];
const playlist = [
    { title: "Alan Walker - Fade", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3", lyrics: "You were the shadow to my light did you feel us another start you fade away." },
    { title: "Cartoon - On & On", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3", lyrics: "I am on and on and on and on and on and on and on." },
    { title: "Imagine Dragons - Believer", url: "", lyrics: "First things first I am say all the words inside my head I am fired up and tired of the way that things have been." },
    { title: "Code Quote 1", url: "", lyrics: "A programming language is for thinking about programs, not for expressing algorithms you already know." },
    { title: "Steve Jobs", url: "", lyrics: "The only way to do great work is to love what you do. If you haven't found it yet, keep looking. Don't settle." }
];

let currentsongIndex = 0;
let textToType = playlist[currentsongIndex].lyrics;
const WORD_LENGTH = 5; // طول الكلمة الافتراضي المستخدم في الحسابات

// جلب العناصر من HTML //                       
const textarea = document.querySelector("textarea");
const targetTextElement = document.getElementById("target-text");
const restartBtn = document.getElementById("restart-btn");
const resultElement = document.getElementById("result");
const timerElement = document.getElementById("timer");
const progressBar = document.getElementById("progress-bar");
const statusText = document.getElementById("status-text");
const startScreen = document.getElementById("start-screen");
const testScreen = document.getElementById("test-screen");
const startBtn = document.getElementById("start-btn");
const audioPlayer = document.getElementById("bg-music");
const errorSound = document.getElementById("error-sound");

// متغيرات الحالة
let isFinished = false;
let startTime = null;
let timerInterval = null;
let errorCount = 0;
let lastInputLength = 0;
let accuracy = 0;

/**
 * بناء النص المستهدف على الشاشة وتقسيمه إلى أحرف (spans)
 */
function renderTargetText() {
    targetTextElement.innerHTML = "";
    for (let char of textToType) {
        const span = document.createElement("span");
        span.textContent = char;
        targetTextElement.appendChild(span);
    }
}

/**
 * إظهار شاشة الاختبار
 */
function showTestScreen() {
    startScreen.classList.add("hidden");
    testScreen.classList.remove("hidden");
    renderTargetText();
    textarea.focus();
}

/**
 * بدء المؤقت
 */
function startTimer() {
    startTime = Date.now();
    // start the choosen song
    audioPlayer.src = playlist[currentsongIndex].url;
    audioPlayer.play();

    timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        timerElement.textContent = `Time: ${elapsed}s`;
    }, 1000);
}

/**
 * معالجة إدخال المستخدم
 */
// استبدل دالة handleInput القديمة بهذه:
function handleInput() {
    if (isFinished) {
        textarea.value = textarea.value.slice(0, textToType.length);
        return;
    }

    // بدء المؤقت عند أول حرف
    if (!startTime && textarea.value.length === 1) {
        startTimer();
        localStorage.setItem("TypingTestState", "running");
    }

    const userText = textarea.value;
    const currentIndex = userText.length - 1;

    // التحقق من الأخطاء عند الإضافة فقط
    if (userText.length > lastInputLength) {
        const typedChar = userText[currentIndex];
        const expectedChar = textToType[currentIndex];

        if (typedChar !== expectedChar) {
            errorCount++;
            targetTextElement.classList.add("shake");
            errorSound.currentTime = 0;
            errorSound.play();
            setTimeout(() => targetTextElement.classList.remove("shake"), 200);
        } else {
            // تأثير النبض عند الكتابة الصحيحة
            const appContainer = document.querySelector(".app");
            appContainer.classList.add("pulse-effect");
            setTimeout(() => appContainer.classList.remove("pulse-effect"), 100);
        }
    }

    // تحديث ألوان الأحرف
    const spans = targetTextElement.querySelectorAll("span");
    spans.forEach((span, index) => {
        const typedChar = userText[index];
        const expectedChar = textToType[index];

        span.classList.remove("active", "correct", "wrong");

        if (typedChar == null) {
            if (index === userText.length) span.classList.add("active");
        } else if (typedChar === expectedChar) {
            span.classList.add("correct");
        } else {
            span.classList.add("wrong");
        }
    });

    // تحديث شريط التقدم
    const progress = (userText.length / textToType.length) * 100;
    document.body.style.setProperty('--bg-opacity', 0.05 + (progress / 1000));
    progressBar.style.width = `${progress}%`;

    // ألوان شريط التقدم
    if (progress < 33) progressBar.style.backgroundColor = '#ff5252';
    else if (progress < 66) progressBar.style.backgroundColor = '#ffb300';
    else progressBar.style.backgroundColor = '#4caf50';

    // التحقق من النهاية
    if (userText.length === textToType.length) {
        finishTest();
    }

    lastInputLength = userText.length;

    // --- التصحيح هنا: حساب السرعة الحالية وتحديد الرتبة ---
    const timeElapsed = (Date.now() - startTime) / 1000 / 60;
    // نتأكد أن الوقت ليس صفراً لتجنب القسمة على صفر
    const currentWpm = timeElapsed > 0 ? Math.round((textarea.value.length / WORD_LENGTH) / timeElapsed) : 0;
    
    // البحث عن الرتبة المناسبة
    const currentRank = [...ranks].reverse().find(r => currentWpm >= r.minWpm) || ranks[0];

    statusText.innerHTML = `Rank: <span style="color: ${currentRank.color}; font-weight: bold;"> ${currentRank.name}</span> | WPM: ${currentWpm}`;
    document.querySelector(".app").style.borderColor = currentRank.color;
}

// استبدل دالة loadNewSong القديمة بهذه:
function loadNewSong(){
    currentsongIndex = Math.floor(Math.random() * playlist.length);
    const currentSong = playlist[currentsongIndex];

    textToType = currentSong.lyrics; 
    statusText.textContent = "Song: " + currentSong.title; 

    renderTargetText(); // تمت إضافة الأقواس () لتشغيل الدالة
}
/**
 * إنهاء الاختبار وحساب النتائج
 */
function finishTest() {
    isFinished = true;
    textarea.disabled = true;
    restartBtn.hidden = false;
    clearInterval(timerInterval);
    localStorage.removeItem("TypingTestState");

    // --- الجديد: حفظ الرقم القياسي ---
    const previousBest = parseInt(localStorage.getItem("TypingBestWPM") || 0);
    if (finalWPM > previousBest) {
        localStorage.setItem("TypingBestWPM", finalWPM);
        statusText.innerHTML += " <br>🔥 New Record! 🔥";
    }


    calculateResult();
    updateHighScoreDisplay(); // تحديث العرض في الشاشة الرئيسية لو عاد لها
    
    audioPlayer.pause(); // stop the song
    audioPlayer.currentTime = 0;// back to the start
}


/**
 * حساب وعرض النتائج النهائية
 */
function calculateResult() {
    statusText.textContent = "Finished 🎇";
    
    const totalChars = textToType.length;
    const endTime = Date.now();
    const timeTaken = Math.max(1, Math.floor((endTime - startTime) / 1000));

    // حساب الدقة
    accuracy = totalChars > 0 ? Math.round(((totalChars - errorCount) / totalChars) * 100) : 0;
    accuracy = Math.max(0, accuracy);

    // حساب السرعة (WPM)
    const rawWPM = Math.round((totalChars / WORD_LENGTH) / (timeTaken / 60));
    const netWPM = Math.round(((totalChars - errorCount) / WORD_LENGTH) / (timeTaken / 60));

    resultElement.innerHTML = `
        <h2>Results</h2>
        <p class="stat speed">⚡ Raw Speed: <strong>${rawWPM}</strong> WPM</p>
        <p class="stat speed">🚀 Net Speed: <strong>${Math.max(0, netWPM)}</strong> WPM</p>
        <p class="stat accuracy">🎯 Accuracy: <strong>${accuracy}%</strong></p>
        <p class="stat errors">📍 Errors: <strong>${errorCount}</strong></p>
    `;
    resultElement.classList.remove("hidden");
}

/**
 * إعادة تشغيل الاختبار
 */
function restartTest() {
    statusText.textContent = "Begin typing now...";
    textarea.value = "";
    textarea.disabled = false;
    isFinished = false;
    restartBtn.hidden = true;
    resultElement.classList.add("hidden");
    resultElement.innerHTML = "";
    
    clearInterval(timerInterval);
    startTime = null;
    timerElement.textContent = "Time: 0s";
    
    errorCount = 0;
    lastInputLength = 0;
    progressBar.style.width = "0%";
    
    localStorage.removeItem("TypingTestState");
    renderTargetText();
    textarea.focus();
}

function loadNewSong(){
    // randomly pick a song
    currentsongIndex = Math.floor(Math.random() * playlist.length);
    const currentSong = playlist[currentsongIndex];

    textToType = currentSong.lyrics; // update the Text We Want to Write

    statusText.textContent = "song: " + currentSong.title; // add the song title to the screen

    renderTargetText; // rebuild the Text on The Secreen
}
// دالة لتحديث عرض أعلى نتيجة
function updateHighScoreDisplay() {
    const bestWpm = localStorage.getItem("TypingBestWPM") || 0;
    const displayElement = document.getElementById("high-score-display");
    if (displayElement) {
        displayElement.textContent = `🏆 Best: ${bestWpm} WPM`;
    }
}
// مستمعي الأحداث (Event Listeners)
window.addEventListener("load", () => {
    updateHighScoreDisplay(); // أظهر النتيجة فور فتح الموقع
    const savedState = localStorage.getItem("TypingTestState");
    if (savedState === "running") {
        showTestScreen();
    }
});

startBtn.addEventListener("click", () => {
    loadNewSong();   // تحميل نص جديد
    showTestScreen(); // الانتقال للشاشة التالية
    textarea.value = ""; // تنظيف الصندوق احتياطياً
    textarea.focus(); // وضع المؤشر جاهزاً للكتابة
});
textarea.addEventListener("input", handleInput);
restartBtn.addEventListener("click", restartTest);

// منع اللصق في الصندوق (Force Typing)
textarea.addEventListener('paste', (e) => {
    e.preventDefault();
    alert("No cheating! 😉 Type it out.");
});

// اختصار لإعادة المحاولة (Tab)
document.addEventListener('keydown', (e) => {
    // إذا ضغط Tab وكان الاختبار منتهياً، أعد التشغيل
    if (e.key === 'Tab' && isFinished) {
        e.preventDefault(); // منع الانتقال للعنصر التالي
        restartTest();
    }
});