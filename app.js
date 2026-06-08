const API_KEY = "AIzaSyALjZ3NNz3OMAAU99XXjy4zVO2g7-_nfZI";
const API_URL = "https://translation.googleapis.com/language/translate/v2";

const userInput = document.getElementById('userInput');
const micBtn = document.getElementById('micBtn');
const translateBtn = document.getElementById('translateBtn');
const btnText = document.getElementById('btnText');
const loader = document.getElementById('loader');
const resultsDiv = document.getElementById('results');
const placeholder = document.getElementById('placeholder');
const statusMsg = document.getElementById('statusMsg');

const targets = [
    { code: 'ko', name: '한국어', tts: 'ko-KR' },
    { code: 'en', name: 'English', tts: 'en-US' },
    { code: 'ja', name: '日本語', tts: 'ja-JP' },
    { code: 'zh-CN', name: '中文', tts: 'zh-CN' }
];

// --- 번역 로직 ---
async function translate() {
    const text = userInput.value.trim();
    if (!text) return;

    setLoading(true);
    resultsDiv.innerHTML = '';
    resultsDiv.classList.add('hidden');
    placeholder.classList.remove('hidden');
    statusMsg.classList.add('hidden');

    try {
        // 모든 언어로 동시에 번역 요청
        const translationPromises = targets.map(async (target) => {
            const response = await fetch(`${API_URL}?key=${API_KEY}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    q: text,
                    target: target.code
                })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error?.message || "Translation failed");

            return {
                ...target,
                translatedText: data.data.translations[0].translatedText,
                detectedSourceLanguage: data.data.translations[0].detectedSourceLanguage
            };
        });

        const results = await Promise.all(translationPromises);
        
        // 원본 언어 코드 (첫 번째 결과에서 가져옴)
        const sourceLangCode = results[0].detectedSourceLanguage;

        displayResults(results, sourceLangCode);
        
        resultsDiv.classList.remove('hidden');
        placeholder.classList.add('hidden');
        statusMsg.classList.remove('hidden');

    } catch (error) {
        console.error("Google Translate Error:", error);
        alert(`번역 실패: ${error.message}\n(Cloud Translation API가 활성화되어 있는지 확인해 주세요)`);
        placeholder.classList.remove('hidden');
    } finally {
        setLoading(false);
    }
}

function displayResults(results, sourceLangCode) {
    results.forEach(res => {
        const isDetected = (res.code === sourceLangCode || (sourceLangCode === 'zh' && res.code === 'zh-CN'));
        const card = document.createElement('div');
        card.className = `p-6 rounded-3xl border transition-all ${
            isDetected 
            ? "bg-indigo-50 border-indigo-200 ring-4 ring-indigo-500/10" 
            : "bg-white border-slate-100 shadow-sm hover:shadow-md"
        } space-y-4`;
        
        card.innerHTML = `
            <div class="flex justify-between items-center">
                <span class="text-sm font-bold ${isDetected ? "text-indigo-600" : "text-slate-400"} uppercase tracking-widest flex items-center">
                    <span class="w-2 h-2 rounded-full ${isDetected ? "bg-indigo-600" : "bg-slate-300"} mr-2"></span>
                    ${res.name} ${isDetected ? "(원본)" : ""}
                </span>
                <div class="flex space-x-3">
                    <button class="tts-btn text-slate-300 hover:text-indigo-500 transition-colors text-xl" data-text="${res.translatedText}" data-lang="${res.tts}">
                        <i class="fas fa-volume-up"></i>
                    </button>
                    <button class="copy-btn text-slate-300 hover:text-indigo-500 transition-colors text-xl" data-text="${res.translatedText}">
                        <i class="far fa-copy"></i>
                    </button>
                </div>
            </div>
            <p class="text-2xl ${isDetected ? "text-indigo-900 font-bold" : "text-slate-800 font-semibold"} leading-normal whitespace-pre-wrap">${res.translatedText}</p>
        `;
        resultsDiv.appendChild(card);
    });

    // 이벤트 바인딩
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.onclick = () => {
            navigator.clipboard.writeText(btn.getAttribute('data-text')).then(() => alert("복사되었습니다!"));
        };
    });
    document.querySelectorAll('.tts-btn').forEach(btn => {
        btn.onclick = () => {
            const utterance = new SpeechSynthesisUtterance(btn.getAttribute('data-text'));
            utterance.lang = btn.getAttribute('data-lang');
            window.speechSynthesis.speak(utterance);
        };
    });
}

function setLoading(isLoading) {
    if (isLoading) {
        btnText.classList.add('hidden'); loader.classList.remove('hidden');
        translateBtn.disabled = true; resultsDiv.classList.add('opacity-50');
    } else {
        btnText.classList.remove('hidden'); loader.classList.add('hidden');
        translateBtn.disabled = false; resultsDiv.classList.remove('opacity-50');
    }
}

// --- 음성 인식 ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;
let currentVoiceLang = 'ko-KR';

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;

    recognition.onstart = () => { micBtn.classList.add('text-red-500'); micBtn.innerHTML = '<i class="fas fa-circle-notch animate-spin"></i>'; };
    recognition.onend = () => { micBtn.classList.remove('text-red-500'); micBtn.innerHTML = '<i class="fas fa-microphone"></i>'; };
    recognition.onresult = (e) => { userInput.value = e.results[0][0].transcript; };

    micBtn.onclick = () => { 
        recognition.lang = currentVoiceLang;
        try { recognition.start(); } catch (e) { recognition.stop(); } 
    };
}

// 전역 함수로 명시적 등록
window.setVoiceLang = (lang) => {
    currentVoiceLang = lang;
    document.querySelectorAll('.voice-lang-btn').forEach(btn => {
        btn.classList.remove('active-lang', 'border-indigo-200', 'bg-indigo-50');
        btn.classList.add('border-slate-200', 'text-slate-400');
    });

    const btnIdMap = { 'ko-KR': 'lang-ko', 'en-US': 'lang-en', 'ja-JP': 'lang-ja', 'zh-CN': 'lang-zh' };
    const activeBtn = document.getElementById(btnIdMap[lang]);
    if (activeBtn) {
        activeBtn.classList.add('active-lang', 'border-indigo-200', 'bg-indigo-50');
        activeBtn.classList.remove('border-slate-200', 'text-slate-400');
    }

    const langMap = { 'ko-KR': '한국어', 'en-US': 'English', 'ja-JP': '日本語', 'zh-CN': '中文' };
    userInput.placeholder = `${langMap[lang]}로 말씀해 주세요...`;
};

// 페이지 로드 시 초기 상태 설정
window.addEventListener('DOMContentLoaded', () => {
    window.setVoiceLang('ko-KR');
});

translateBtn.onclick = translate;
