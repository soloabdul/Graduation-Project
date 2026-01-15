const textarea = document.querySelector("textarea"); // search in the HTML for the first textarea element and store it in the vaiable
const targetTextElement = document.getElementById("target-text");// hold the placem where the text will show
const textToType = "The quick brown fox jumb over the lazy dog.";
const restartBtn = document.getElementById("restart-btn"); // catch the button in js from html
const resultElement = document.getElementById("result"); // catch the result in js element from html
const timerElement = document.getElementById("timer")// catch the timer Element in js from HTML
const progressBar = document.getElementById("progress-bar"); // for progress bar

let isFinished = false; // the statuse of the test
let correctCount = 0; // the number of correct character
let wrongCount = 0; // the number of wrong character
let startTime = null; // the variable for timer
let timerInterval = null; // for timer to stop timer later
let errorCount = 0; // for count the wrong word during the test
let lastInputLength = 0; // for folow the last input 

function renderTargetText(){ // the function that will bulid the text on the screen
    targetTextElement.innerHTML = ""; // clean the elemnt from any previous content

    for(let char of textToType){ // go through every character in the text
        const span = document.createElement("span"); // create a span element to color a single charcter
        span.textContent = char; // put the char inside the span
        targetTextElement.appendChild(span); // add the span to page inside <p> -> each charecter became single element
    }

}
renderTargetText(); // call so bulid the text once upload the page

textarea.addEventListener("input", handleInput); // each time the user write or delete we run handleInput

function handleInput(){ // compare function

    if(isFinished){// here we check if the test become finished so take the input from user that equal the length of the target text
        textarea.value = textarea.value.slice(0,textToType.length); // here we slice the input of the user so we take the first TextToType.length charecter
        return; // and return
    }

    if(!startTime && textarea.value.length === 1){ // when the first input we start the timer
    // ^the timer    ^this is the first input
    // is not starting yet
        startTimer();
    }

    //VERDICT = ??
    //console.log(textarea.value.length, textToType.length);
  

    const userText = textarea.value; // we take all the input from user as full text
    if(userText.length > lastInputLength){ // if the length increase -> new input
        const currentIndex = userText.length - 1; // take the index for current index
        const typedChar = userText[currentIndex]; // take the last input char form user
        const expectedChar = textToType[currentIndex]; // and the expected char for target text
        
        //compare them
        if(typedChar !== expectedChar){
            errorCount++;
            targetTextElement.classList.add("shake"); // animation for shake
            setTimeout(() => targetTextElement.classList.remove("shake"), 200); 
        }
    }
    console.log("errorCount", errorCount);
    const spans = targetTextElement.querySelectorAll("span"); // we take all the showen charecter as group

    spans.forEach(span => span.classList.remove("active")); // here we remove the pointer from all charecter
    const currentIndex = textarea.value.length; // we define the place of the pointer
    if(spans[currentIndex]){ // we put the pointer on the current charecter
        spans[currentIndex].classList.add("active"); // in case the charecter is found so add to it pointer
    }

    spans.forEach((span, index) => { // go through each charecter with its loaction index
        const typedChar = userText[index]; // the charecter that wrote by the user in this place
        const expectedChar = span.textContent;// the true expected charecter

        if(typedChar == null){// the user has not reached this char yet
            span.classList.remove("correct", "wrong"); // remove any color
        } else if(typedChar === expectedChar){
            span.className = "correct"; // the correct charecter we can color it green
        } else{
            span.className = "wrong";// the wrong charecter we can color it red
        }

        if(textarea.value.length === textToType.length){ // in case the input of the user equal the target text here we finish the statuse of the test
            isFinished = true; // make the test statuse finished
            textarea.disabled = true; // maje the textarea disabled so the user can not write
            restartBtn.hidden = false; // hide the restart button

            resultElement.hidden = false; // reveal the result
            calculateResult(); // active the calc functoin
            clearInterval(timerInterval); // stop the timer
        }
    });

    const progress = (textarea.value.length / textToType.length) * 100;
    progressBar.style.width = `${progress}%`;

    if(progress < 33){ // for color the progress Bar depend on the progress
         progressBar.style.backgroundColor = '#ff5252';
    } else if(progress < 66){
        progressBar.style.backgroundColor = '#ffb300';
    } else{
        progressBar.style.backgroundColor = '#4caf50';
    }
    //VERDICT
    //console.log(progress); // OK

    lastInputLength = userText.length; //here we pass current value of the input length form the user
}

// the logic of restart
restartBtn.addEventListener("click", restartTest);

function restartTest(){
    textarea.value = ""; // make the input of the user empty
    textarea.disabled = false;// make textarea enabled again 

    isFinished = false; // the statuse of the test is unfinished
    restartBtn.hidden = true;// restart button make it hidden again

    renderTargetText();// the text rebuild again
    textarea.focus();// focus on typing

    
    resultElement.textContent = ""; // zeroes the result
    //restartElement.hidden = true;

    clearInterval(timerInterval); // stop the timer
    startTime = null; // reset the timer to the begining
    timerElement.textContent = "Time: 0s"; // reset the show to zero second

    errorCount = 0; // zeroes the error counter through the test
    lastInputLength = 0;
    resultElement = "";

    progressBar.style.width = "0%"
}

// the logic of the calculate function that count the number of the correct and wrong charecter
function calculateResult(){ 
    console.log("Result calculated"); // just for verdict OK
    const spans = targetTextElement.querySelectorAll("span"); // catch all the displayed charecter -> search inside the text element 
    // finding each span element and return them as NodeList
    // each charecter in the text is <span>; that carry charecter and class point to its color Red/Green
    

    //initialization the counters
    correctCount = 0;
    wrongCount = 0; 

    spans.forEach((spans) => { // go through each spans, this loop for display
        if(spans.classList.contains("correct")){ // is this charecter color as correct -> it is return true or false
            correctCount++; // increament the correct charecter
        }

        else if(spans.classList.contains("wrong")){ // is this charecter color as wrong -> so
            wrongCount++; // increament the wrong charecter
        }
    });
    const totalChars = textToType.length; // here we store the number of input char from the user
    const accuracy = Math.round(((totalChars - errorCount)/totalChars) * 100);

    //WPM
    const correctChars = totalChars - errorCount; // the correct char for the first time during the test
    const endTime = Date.now(); // we take the end time
    const timeTaken = Math.floor((endTime - startTime) / 1000); // how much time user take to finish The test -> we take the second of begining the test that us start time and take the different with end time(the current time when the user finished the test) and then divided by 1000 to convert it to second
    const netWPM = Math.round((correctChars / 5) * (60 / timeTaken));// each word is anu string contain 5 char and the time we should conver it to minuts
        //wpm = Math.round((totalChars / 5) / (timeTaken / 60)) -> wpm = speed = distance/time
        //netWPM is the speed for only the correct words.
    //here we write text inside the <"p id=result"> / we use template string for display the numbers
    
    resultElement.innerHTML= `
    <h2>Results</h2>
    <p class ="stat speed">
        ⚡ Speed: <strong> ${netWPM} </strong> WPM
    </p>
    <p class ="stat accuracy">
        🎯 Accuracy: <strong>${accuracy}%</strong>
    </p>
    <p class ="stat errors">
        📍Errors: <strong>${errorCount}</strong>
    </p>`
    resultElement.classList.remove("hidden");
}

// the function for Timer
function startTimer(){
    startTime = Date.now(); // store the beging time ms // how muny ms since 1970

    timerInterval = setInterval(() => {
//  ^ here we store the identefier to stop it later 
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
//                                  ^the different from the begining in ms the we divid it by 1000 to convert the result to second
        timerElement.textContent = `Time: ${elapsed}s`;
    }, 1000);
    // ^ excute the function every 1000 ms
}