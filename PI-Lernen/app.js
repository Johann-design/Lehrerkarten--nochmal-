/* ============================================================
   PI TRAINER – app.js
   Game logic for Easy / Medium / Hard modes
   ============================================================ */

'use strict';

// ── State ──────────────────────────────────────────────────
const state = {
    mode: null,          // 'easy' | 'medium' | 'hard'
    length: null,        // number of digits to practice
    digits: '',          // target digit string
    position: 0,         // current digit index player is on
    lives: 0,            // current lives
    maxLives: 0,
    errors: 0,           // total errors this run
    lastErrorPos: -1,    // position of last error (easy mode)
    startTime: null,
};

const LIVES = { easy: Infinity, medium: 10, hard: 3 };
const LENGTHS = [10, 20, 50, 100, 200, 1000, 2000, 5000];

// ── DOM refs ───────────────────────────────────────────────
const screens = {
    start: document.getElementById('screen-start'),
    game: document.getElementById('screen-game'),
    result: document.getElementById('screen-result'),
};

// start screen
const diffCards = document.querySelectorAll('.diff-card');
const lenChips = document.querySelectorAll('.len-chip');
const btnStart = document.getElementById('btn-start');

// game screen
const badgeMode = document.getElementById('badge-mode');
const badgeLength = document.getElementById('badge-length');
const livesRow = document.getElementById('lives-row');
const livesLabel = document.getElementById('lives-label');
const progressBar = document.getElementById('progress-bar');
const progressLabel = document.getElementById('progress-label');
const piStrip = document.getElementById('pi-strip');
const bigInput = document.getElementById('big-input');
const inputHint = document.getElementById('input-hint');
const numpadBtns = document.querySelectorAll('.numpad-btn[data-digit]');
const numpadDel = document.getElementById('numpad-del');
const btnQuit = document.getElementById('btn-quit');

// result screen
const resultIcon = document.getElementById('result-icon');
const resultTitle = document.getElementById('result-title');
const resultSub = document.getElementById('result-sub');
const resultStats = document.getElementById('result-stats');
const correctAnswer = document.getElementById('correct-answer');
const correctDigit = document.getElementById('correct-digit');
const btnRestart = document.getElementById('btn-restart');
const btnMenu = document.getElementById('btn-menu');

// ── Background animation ───────────────────────────────────
(function initBackground() {
    const symbols = [
        'π', '∑', '∫', '√', 'Δ', '∞', 'θ', 'α', 'β', 'γ',
        'λ', 'φ', 'ψ', 'Ω', 'μ', 'σ', 'ρ', '∂', '∇', '≈',
        '≠', '≤', '≥', '±', '×', '÷', 'e²', 'x²', 'log',
        'sin', 'cos', 'tan', '3.14159', '2.71828', '1.61803',
        '∮', '⊕', '⊗', '∝', '∀', '∃', '∈', '∉', '⊂', '⊆',
    ];
    const container = document.body;
    const count = 38;

    for (let i = 0; i < count; i++) {
        const el = document.createElement('span');
        el.className = 'math-symbol';
        el.textContent = symbols[Math.floor(Math.random() * symbols.length)];

        const size = 12 + Math.random() * 22;
        const left = Math.random() * 100;
        const dur = 18 + Math.random() * 30;
        const del = -(Math.random() * dur);
        const opacity = 0.08 + Math.random() * 0.18;

        el.style.cssText = `
      font-size: ${size}px;
      left: ${left}%;
      animation-duration: ${dur}s;
      animation-delay: ${del}s;
      color: rgba(${Math.random() > 0.5 ? '124,58,237' : '6,182,212'},${opacity});
    `;
        container.appendChild(el);
    }
})();

// ── Selection logic ────────────────────────────────────────
diffCards.forEach(card => {
    card.addEventListener('click', () => {
        diffCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        state.mode = card.dataset.mode;
        checkStartReady();
    });
});

lenChips.forEach(chip => {
    chip.addEventListener('click', () => {
        lenChips.forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        state.length = parseInt(chip.dataset.len, 10);
        checkStartReady();
    });
});

function checkStartReady() {
    btnStart.disabled = !(state.mode && state.length);
}

btnStart.addEventListener('click', startGame);

// ── Start game ─────────────────────────────────────────────
function startGame() {
    state.digits = getPiDigits(state.length);
    state.position = 0;
    state.errors = 0;
    state.lastErrorPos = -1;
    state.maxLives = LIVES[state.mode];
    state.lives = state.maxLives === Infinity ? Infinity : state.maxLives;
    state.startTime = Date.now();

    // badge
    const modeNames = { easy: 'Einfach', medium: 'Mittel', hard: 'Schwer' };
    badgeMode.textContent = modeNames[state.mode];
    badgeMode.className = `badge mode-${state.mode}`;
    badgeLength.textContent = `${state.length} Stellen`;

    // lives
    renderLives();

    // pi strip
    renderStrip();

    // progress
    updateProgress();

    // input
    bigInput.value = '';
    bigInput.className = '';
    inputHint.textContent = 'Tippe die nächste Ziffer ein';

    showScreen('game');
    bigInput.focus();
}

// ── Render helpers ─────────────────────────────────────────
function renderLives() {
    if (state.mode === 'easy') {
        livesRow.innerHTML = `<span class="lives-label">∞ Leben</span>`;
        return;
    }
    const total = state.maxLives;
    const cur = state.lives;
    let html = `<span class="lives-label">Leben:</span>`;
    for (let i = 0; i < total; i++) {
        const lost = i >= cur ? 'lost' : '';
        html += `<span class="heart ${lost}" id="heart-${i}">❤️</span>`;
    }
    livesRow.innerHTML = html;
}

function renderStrip() {
    piStrip.innerHTML = '';
    for (let i = 0; i < state.digits.length; i++) {
        const cell = document.createElement('div');
        cell.className = 'digit-cell';
        cell.id = `dc-${i}`;

        if (i < state.position) {
            cell.classList.add('correct');
            cell.textContent = state.digits[i];
        } else if (i === state.position) {
            cell.classList.add('current');
            cell.textContent = '?';
        } else {
            cell.classList.add('pending');
            cell.textContent = '·';
        }
        piStrip.appendChild(cell);
    }
    scrollToCurrentCell();
}

function updateProgress() {
    const pct = (state.position / state.digits.length) * 100;
    progressBar.style.width = pct + '%';
    progressLabel.textContent = `${state.position} / ${state.digits.length} Stellen`;
}

function scrollToCurrentCell() {
    const cur = document.getElementById(`dc-${state.position}`);
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

// ── Input handling ─────────────────────────────────────────
bigInput.addEventListener('keydown', e => {
    if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
    }
});

bigInput.addEventListener('input', () => { bigInput.value = ''; });

numpadBtns.forEach(btn => {
    btn.addEventListener('click', () => handleDigit(btn.dataset.digit));
    btn.addEventListener('touchend', e => { e.preventDefault(); handleDigit(btn.dataset.digit); });
});

numpadDel.addEventListener('click', () => {
    // DEL resets current input visually (no actual back in digit sequence)
    bigInput.value = '';
    bigInput.className = '';
    inputHint.textContent = 'Tippe die nächste Ziffer ein';
});

function handleDigit(digit) {
    if (state.position >= state.digits.length) return;

    const expected = state.digits[state.position];

    if (digit === expected) {
        handleCorrect();
    } else {
        handleWrong(expected);
    }
}

// ── Correct answer ─────────────────────────────────────────
function handleCorrect() {
    const cell = document.getElementById(`dc-${state.position}`);
    if (cell) {
        cell.classList.remove('current', 'wrong');
        cell.classList.add('correct', 'pop');
        cell.textContent = state.digits[state.position];
        cell.addEventListener('animationend', () => cell.classList.remove('pop'), { once: true });
    }

    state.position++;
    bigInput.value = '';
    bigInput.className = 'success';
    setTimeout(() => bigInput.className = '', 250);
    inputHint.textContent = 'Richtig! Weiter so 🎉';

    updateProgress();

    if (state.position >= state.digits.length) {
        setTimeout(() => showResult(true), 400);
        return;
    }

    // mark next cell
    const next = document.getElementById(`dc-${state.position}`);
    if (next) {
        next.classList.remove('pending');
        next.classList.add('current');
        next.textContent = '?';
    }
    scrollToCurrentCell();
}

// ── Wrong answer ───────────────────────────────────────────
function handleWrong(expected) {
    state.errors++;
    bigInput.value = '';
    bigInput.className = 'error';
    setTimeout(() => bigInput.className = '', 500);

    const cell = document.getElementById(`dc-${state.position}`);

    if (state.mode === 'easy') {
        // mark cell red, flash it, then restore
        if (cell) {
            cell.classList.add('wrong');
            cell.textContent = '✗';
            setTimeout(() => {
                cell.classList.remove('wrong');
                cell.classList.add('current');
                cell.textContent = '?';
            }, 600);
        }
        inputHint.textContent = `Falsch! Hier war die ${state.position + 1}. Stelle. Versuch es nochmal!`;

    } else {
        // Lose a life
        state.lives--;
        animateHeartLoss(state.lives);

        if (cell) {
            cell.classList.add('wrong');
            setTimeout(() => {
                cell.classList.remove('wrong');
                cell.classList.add('current');
                cell.textContent = '?';
            }, 600);
        }

        if (state.lives <= 0) {
            setTimeout(() => showResult(false, expected), 700);
            return;
        }

        const remaining = state.lives;
        if (state.mode === 'medium') {
            inputHint.textContent = `Falsch! Noch ${remaining} Leben übrig.`;
        } else {
            inputHint.textContent = `Falsch! Nur noch ${remaining} Leben! Die richtige Zahl wird dir am Ende gezeigt.`;
        }
    }

    bigInput.focus();
}

function animateHeartLoss(newLives) {
    const heart = document.getElementById(`heart-${newLives}`);
    if (!heart) return;
    heart.classList.add('pulse');
    heart.addEventListener('animationend', () => {
        heart.classList.remove('pulse');
        heart.classList.add('lost');
        heart.textContent = '🖤';
    }, { once: true });
}

// ── Show result ────────────────────────────────────────────
function showResult(won, wrongExpected = null) {
    const elapsed = Math.round((Date.now() - state.startTime) / 1000);
    const mins = Math.floor(elapsed / 60);
    const secs = elapsed % 60;
    const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

    if (won) {
        resultIcon.textContent = '🏆';
        resultTitle.textContent = 'Geschafft!';
        resultTitle.className = 'result-title win';
        resultSub.textContent = `Du hast alle ${state.digits.length} Nachkommastellen korrekt eingegeben. Fantastisch!`;
    } else {
        resultIcon.textContent = state.mode === 'hard' ? '💀' : '😔';
        resultTitle.textContent = state.mode === 'hard' ? 'Game Over!' : 'Keine Leben mehr!';
        resultTitle.className = 'result-title lose';
        resultSub.textContent = `Du hast es bis Stelle ${state.position} geschafft.`;
    }

    // stats
    resultStats.innerHTML = `
    <div class="stat-box">
      <div class="stat-val">${state.position}</div>
      <div class="stat-label">Stellen geschafft</div>
    </div>
    <div class="stat-box">
      <div class="stat-val">${state.errors}</div>
      <div class="stat-label">Fehler gesamt</div>
    </div>
    <div class="stat-box">
      <div class="stat-val">${timeStr}</div>
      <div class="stat-label">Zeit</div>
    </div>
  `;

    // Hard mode shows correct digit
    if (!won && state.mode === 'hard' && wrongExpected !== null) {
        correctDigit.textContent = wrongExpected;
        correctAnswer.classList.remove('hidden');
    } else {
        correctAnswer.classList.add('hidden');
    }

    // Build pending leaderboard score (will be submitted once name is entered)
    pendingScore = {
        mode: state.mode,
        length: state.length,
        digits: state.position,
        errors: state.errors,
        time: Math.round((Date.now() - state.startTime) / 1000),
        won: won,
    };

    showScreen('result');

    // Slight delay so the result screen is visible first, then name prompt
    setTimeout(openNameModal, 600);
}

// ── Restart / Menu ──────────────────────────────────────────
btnRestart.addEventListener('click', startGame);
btnMenu.addEventListener('click', () => showScreen('start'));
btnQuit.addEventListener('click', () => {
    if (confirm('Spiel beenden und zum Hauptmenü zurück?')) {
        showScreen('start');
    }
});

// ── Screen switcher ─────────────────────────────────────────
function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[name].classList.add('active');
    if (name === 'game') {
        bigInput.focus();
    }
}

// ── Keep input focused on game screen (desktop) ─────────────
document.addEventListener('keydown', e => {
    if (screens.game.classList.contains('active') && e.key >= '0' && e.key <= '9') {
        bigInput.focus();
    }
});

// ════════════════════════════════════════════════════════════
//  LEADERBOARD MODULE
// ════════════════════════════════════════════════════════════

const API_BASE = '/api/leaderboard';

// pending score to submit (set after game ends, before name modal)
let pendingScore = null;
let lbAllEntries = [];   // full cached data
let lbActiveMode = 'all';
let lastSubmittedId = null;

// ── DOM refs ─────────────────────────────────────────────────
const modalName = document.getElementById('modal-name');
const nameInput = document.getElementById('name-input');
const btnNameSubmit = document.getElementById('btn-name-submit');
const btnNameSkip = document.getElementById('btn-name-skip');

const modalLb = document.getElementById('modal-lb');
const lbTbody = document.getElementById('lb-tbody');
const lbStatus = document.getElementById('lb-status');
const btnLbClose = document.getElementById('btn-lb-close');
const btnLbStart = document.getElementById('btn-lb-start');
const btnLbResult = document.getElementById('btn-lb-result');
const lbFilterBtns = document.querySelectorAll('.lb-filter-btn');

// ── Helper: format seconds ────────────────────────────────────
function fmtTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

// ── Helper: format date ───────────────────────────────────────
function fmtDate(iso) {
    try {
        const d = new Date(iso);
        return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
    } catch { return '–'; }
}

// ── POST score to server ──────────────────────────────────────
async function submitScore(name) {
    if (!pendingScore) return;
    try {
        const res = await fetch(API_BASE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...pendingScore, name }),
        });
        if (res.ok) {
            const entry = await res.json();
            lastSubmittedId = entry.id;
        }
    } catch (e) {
        console.warn('Leaderboard server nicht erreichbar:', e.message);
    }
    pendingScore = null;
}

// ── GET scores from server ────────────────────────────────────
async function fetchScores() {
    lbStatus.textContent = 'Lade Daten …';
    lbTbody.innerHTML = '';
    try {
        const res = await fetch(API_BASE);
        if (!res.ok) throw new Error('Server-Fehler');
        lbAllEntries = await res.json();
        renderLbTable(lbActiveMode);
        lbStatus.textContent = '';
    } catch {
        lbStatus.textContent = '⚠️ Leaderboard-Server nicht erreichbar. Starte start.bat und lade die Seite über http://localhost:8080';
        lbTbody.innerHTML = '';
    }
}

// ── Render table ──────────────────────────────────────────────
function renderLbTable(modeFilter) {
    const data = modeFilter === 'all'
        ? lbAllEntries
        : lbAllEntries.filter(e => e.mode === modeFilter);

    if (data.length === 0) {
        lbTbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-dim);padding:32px">Noch keine Einträge.</td></tr>`;
        return;
    }

    const modeLabel = { easy: 'Einfach', medium: 'Mittel', hard: 'Schwer' };
    lbTbody.innerHTML = data.map((e, i) => {
        const rank = i === 0 ? `<span class="rank-gold">🥇</span>`
            : i === 1 ? `<span class="rank-silver">🥈</span>`
                : i === 2 ? `<span class="rank-bronze">🥉</span>`
                    : `<span class="rank-num">${i + 1}</span>`;
        const highlight = e.id === lastSubmittedId ? ' lb-highlight' : '';
        const wonIcon = e.won ? `<span class="lb-won">✓</span>` : `<span class="lb-lost">✗</span>`;
        return `<tr class="${highlight}">
            <td>${rank}</td>
            <td class="lb-name">${escHtml(e.name)} ${wonIcon}</td>
            <td><span class="mode-chip ${e.mode}">${modeLabel[e.mode] || e.mode}</span></td>
            <td><strong>${e.digits}</strong> / ${e.length}</td>
            <td>${e.errors}</td>
            <td>${fmtTime(e.time)}</td>
            <td>${fmtDate(e.date)}</td>
        </tr>`;
    }).join('');
}

function escHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ── Open leaderboard overlay ──────────────────────────────────
function openLeaderboard() {
    modalLb.classList.remove('hidden');
    fetchScores();
}

btnLbStart.addEventListener('click', openLeaderboard);
btnLbResult.addEventListener('click', openLeaderboard);
btnLbClose.addEventListener('click', () => modalLb.classList.add('hidden'));
modalLb.addEventListener('click', e => { if (e.target === modalLb) modalLb.classList.add('hidden'); });

// filter buttons
lbFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        lbFilterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        lbActiveMode = btn.dataset.mode;
        renderLbTable(lbActiveMode);
    });
});

// ── Name modal ────────────────────────────────────────────────
function openNameModal() {
    nameInput.value = localStorage.getItem('pi_trainer_name') || '';
    modalName.classList.remove('hidden');
    setTimeout(() => nameInput.focus(), 100);
}

function closeNameModal() {
    modalName.classList.add('hidden');
}

btnNameSubmit.addEventListener('click', async () => {
    const name = nameInput.value.trim() || 'Anonym';
    localStorage.setItem('pi_trainer_name', name);
    closeNameModal();
    await submitScore(name);
});

btnNameSkip.addEventListener('click', () => {
    closeNameModal();
    pendingScore = null;
});

nameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') btnNameSubmit.click();
    if (e.key === 'Escape') btnNameSkip.click();
});

modalName.addEventListener('click', e => { if (e.target === modalName) btnNameSkip.click(); });

// ── Hook: after game ends, prompt for name then show result ───
// Override showResult to collect pending score
const _origShowResult = showResult;

// We patch the showResult call site directly:
// The function is redefined below. The game logic calls showResult()
// which now also triggers name prompt.

// ── Init ────────────────────────────────────────────────────
checkStartReady();

