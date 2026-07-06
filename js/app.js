// =========================================================
// ONE — app.js
// Estado en localStorage. Sin servidor, sin login, 100% offline.
// =========================================================
(function () {
  'use strict';

  const STORAGE_KEY = 'one_app_state_v1';
  const RING_R = 42;
  const RING_C = 2 * Math.PI * RING_R; // ~263.89
  const OPEN_FRACTION = 0.82; // anillo abierto: 82% dibujado, 18% de hueco
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  // ---------------- State ----------------
  function defaultState() {
    return {
      onboardingDone: false,
      goal: null,       // {id,title,description,deadline,createdAt,committedAt,extendedOnce}
      habits: [],       // [{id,name,logs:{ 'YYYY-MM-DD': 1..10 }}]
      history: []
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    } catch (e) {
      console.error('One: estado corrupto, reiniciando', e);
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // ---------------- Helpers ----------------
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }
  function localDateKey(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }
  function parseDate(d) { return new Date(d + 'T00:00:00'); }
  function daysBetween(a, b) {
    const MS = 86400000;
    return Math.round((b - a) / MS);
  }
  function fmtDate(iso) {
    const d = parseDate(iso);
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function lastNDays(n) {
    const out = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      out.push(localDateKey(d));
    }
    return out;
  }
  function vibrate(pattern) {
    if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) {} }
  }
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------- Screen routing ----------------
  function showScreen(name) {
    $$('.screen').forEach((s) => { s.hidden = s.dataset.screen !== name; });
    window.scrollTo(0, 0);
  }

  function closeAllSheets() {
    $$('.sheet-overlay').forEach((s) => { s.hidden = true; });
  }

  // ---------------- Ring helper ----------------
  function setRing(svgCircle, fraction, opts) {
    opts = opts || {};
    svgCircle.style.strokeDasharray = RING_C;
    const offset = RING_C * (1 - fraction);
    if (opts.instant) {
      svgCircle.style.transition = 'none';
      svgCircle.style.strokeDashoffset = offset;
      // force reflow then restore transition
      // eslint-disable-next-line no-unused-expressions
      svgCircle.getBoundingClientRect();
      svgCircle.style.transition = '';
    } else {
      svgCircle.style.strokeDashoffset = offset;
    }
  }

  // =========================================================
  // SPLASH
  // =========================================================
  function initSplash() {
    const ring = $('#splashRing');
    setRing(ring, 0, { instant: true });
    requestAnimationFrame(() => {
      setTimeout(() => setRing(ring, OPEN_FRACTION), 80);
    });
    setTimeout(routeFromBoot, prefersReducedMotion ? 350 : 1100);
  }

  function routeFromBoot() {
    if (!state.onboardingDone) {
      startOnboarding();
      return;
    }
    routeToMain();
  }

  function routeToMain() {
    if (!state.goal) {
      showScreen('empty');
    } else {
      renderHome();
      showScreen('home');
    }
  }

  // =========================================================
  // ONBOARDING (reutiliza el copy de marca de One)
  // =========================================================
  const OB_SLIDES = [
    {
      eyebrow: 'One',
      title: 'Una app.<br>Un <span class="accent">objetivo.</span>',
      body: 'Para la gente que sabe lo que quiere.'
    },
    {
      eyebrow: 'El problema',
      title: 'La mayoría no tiene<br>un problema de <span class="accent">motivación.</span>',
      body: 'Tiene un problema de dirección. Se mueve mucho. Pero no avanza.',
      bullets: ['Demasiadas apps. Demasiadas listas.', 'Demasiadas cosas "importantes".', 'Y al final, ningún objetivo cumplido.']
    },
    {
      eyebrow: 'Qué es One',
      title: 'Un objetivo.<br>Tres hábitos.<br>Una fecha límite.',
      body: 'Cada día marcas tu intensidad real. Sin engañarte a ti mismo.'
    },
    {
      eyebrow: 'El ritual',
      title: 'Crear un objetivo<br>no es rellenar<br>un <span class="accent">formulario.</span>',
      body: 'Es comprometerte contigo mismo. Cuando pulsas "Me comprometo", empieza una nueva etapa. Sin excusas. Sin vuelta atrás.'
    },
    {
      eyebrow: 'En construcción',
      title: '¿Tienes claro lo<br>que quieres?<br><span class="accent">Cúmplelo.</span>',
      body: 'Vamos a crear tu primer objetivo.'
    }
  ];
  let obIndex = 0;

  function startOnboarding() {
    obIndex = 0;
    renderOnboardingSlide();
    showScreen('onboarding');
  }

  function renderOnboardingSlide() {
    const s = OB_SLIDES[obIndex];
    const track = $('#obTrack');
    track.innerHTML =
      '<p class="eyebrow eyebrow--muted">' + s.eyebrow + '</p>' +
      '<h1 class="h-hero" style="margin-top:14px;">' + s.title + '</h1>' +
      '<p class="body-text" style="margin-top:16px;">' + s.body + '</p>' +
      (s.bullets ? '<ul class="ob-list">' + s.bullets.map((b) => '<li>' + b + '</li>').join('') + '</ul>' : '');

    $('#obDots').innerHTML = OB_SLIDES.map((_, i) =>
      '<span class="' + (i === obIndex ? 'active' : '') + '"></span>').join('');
    $('#obCount').textContent = (obIndex + 1) + ' / ' + OB_SLIDES.length;
    $('#obNext').textContent = obIndex === OB_SLIDES.length - 1 ? 'Empezar →' : 'Siguiente →';
    $('#obSkip').style.visibility = obIndex === OB_SLIDES.length - 1 ? 'hidden' : 'visible';
  }

  $('#obNext').addEventListener('click', () => {
    if (obIndex < OB_SLIDES.length - 1) {
      obIndex++;
      renderOnboardingSlide();
    } else {
      finishOnboarding();
    }
  });
  $('#obSkip').addEventListener('click', finishOnboarding);

  function finishOnboarding() {
    state.onboardingDone = true;
    saveState();
    startGoalCreation();
  }

  // =========================================================
  // CREATE GOAL — wizard state
  // =========================================================
  const ALL_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
  const DAY_LABELS = { MO: 'L', TU: 'M', WE: 'X', TH: 'J', FR: 'V', SA: 'S', SU: 'D' };
  let draftGoal = null;
  let draftHabits = []; // [{ name, days: ['MO','TU',...] }]
  let editMode = false;

  function startGoalCreation() {
    editMode = false;
    draftGoal = { title: '', description: '', deadline: '' };
    draftHabits = [{ name: '', days: ALL_DAYS.slice() }];
    $('#goalTitle').value = '';
    $('#goalDesc').value = '';
    $('#goalDeadline').value = '';
    $('#goalDeadline').min = todayKey();
    renderHabitInputs();
    showScreen('goal1');
  }

  function startGoalEdit() {
    editMode = true;
    draftGoal = Object.assign({}, state.goal);
    draftHabits = state.habits.map((h) => ({ name: h.name, days: (h.activeDays || ALL_DAYS).slice() }));
    $('#goalTitle').value = draftGoal.title;
    $('#goalDesc').value = draftGoal.description || '';
    $('#goalDeadline').value = draftGoal.deadline;
    $('#goalDeadline').min = todayKey();
    renderHabitInputs();
    showScreen('goal1');
  }

  $('#emptyCreateBtn').addEventListener('click', startGoalCreation);
  $('#g1Back').addEventListener('click', () => editMode ? routeToMain() : showScreen('empty'));

  // =========================================================
  // ENCUENTRA TU RUMBO (ETR) — IA descubre tu objetivo
  // =========================================================
  const ETR_QUESTIONS = [
    {
      eyebrow: 'Tu punto de partida',
      text: '¿Qué es lo que más te frustra o te pesa de tu vida ahora mismo?',
      hint: 'No hace falta que suene bonito. Sé brutal.'
    },
    {
      eyebrow: 'Sin miedo',
      text: 'Si supieras que no puedes fallar, ¿qué harías diferente en los próximos 6 meses?',
      hint: 'Elimina la posibilidad del fracaso. ¿Qué aparece?'
    },
    {
      eyebrow: 'Lo que envidias',
      text: '¿Hay alguien a quien admires o envidies un poco? ¿Qué tiene o hace esa persona que tú quieres para ti?',
      hint: 'Lo que envidias revela lo que deseas. No hay respuesta incorrecta.'
    },
    {
      eyebrow: 'El futuro que quieres',
      text: 'Descríbeme cómo quieres que sea tu vida dentro de exactamente 6 meses. ¿Qué cambia?',
      hint: 'Sé concreto. ¿Cómo te ves? ¿Qué haces? ¿Cómo te sientes?'
    },
    {
      eyebrow: 'Lo que llevas aplazando',
      text: '¿Qué llevas meses (o años) diciéndote que harías y nunca empiezas?',
      hint: 'Eso que ya sabes que tendrías que hacer. Escríbelo.'
    }
  ];

  let etrAnswers = [];
  let etrCurrentQ = 0;
  let etrResult = null;

  function startEtr() {
    etrAnswers = [];
    etrCurrentQ = 0;
    renderEtrQuestion();
    showScreen('etr-quiz');
  }

  function renderEtrQuestion() {
    const q = ETR_QUESTIONS[etrCurrentQ];
    $('#etrQuestionEyebrow').textContent = q.eyebrow;
    $('#etrQuestionText').textContent = q.text;
    $('#etrQuestionHint').textContent = q.hint;
    $('#etrAnswer').value = etrAnswers[etrCurrentQ] || '';
    $('#etrStepLabel').textContent = (etrCurrentQ + 1) + ' / ' + ETR_QUESTIONS.length;
    $('#etrProgressFill').style.width = ((etrCurrentQ / ETR_QUESTIONS.length) * 100) + '%';
    $('#etrNextBtn').textContent = etrCurrentQ === ETR_QUESTIONS.length - 1 ? 'Analizar mis respuestas →' : 'Siguiente →';
    setTimeout(() => $('#etrAnswer').focus(), 100);
  }

  $('#emptyEtrBtn').addEventListener('click', startEtr);
  $('#etrBack').addEventListener('click', () => {
    if (etrCurrentQ === 0) { showScreen('empty'); }
    else { etrAnswers[etrCurrentQ] = $('#etrAnswer').value; etrCurrentQ--; renderEtrQuestion(); }
  });

  $('#etrNextBtn').addEventListener('click', () => {
    const val = $('#etrAnswer').value.trim();
    if (!val) { alert('Escribe algo antes de continuar — aunque sea una frase.'); return; }
    etrAnswers[etrCurrentQ] = val;
    if (etrCurrentQ < ETR_QUESTIONS.length - 1) {
      etrCurrentQ++;
      renderEtrQuestion();
    } else {
      runEtrAnalysis();
    }
  });

  async function runEtrAnalysis() {
    showScreen('etr-loading');
    setRing($('#etrLoadingRing'), 0, { instant: true });
    let progress = 0;
    const spinInterval = setInterval(() => {
      progress = Math.min(0.85, progress + 0.012);
      setRing($('#etrLoadingRing'), progress);
    }, 100);

    const answersText = ETR_QUESTIONS.map((q, i) =>
      'Pregunta: ' + q.text + '\nRespuesta: ' + (etrAnswers[i] || '(sin respuesta)')
    ).join('\n\n');

    const prompt = `Eres un coach experto en claridad de objetivos. Analiza estas respuestas de una persona y genera un plan concreto y motivador.

RESPUESTAS:
${answersText}

Genera SOLO un JSON (sin texto adicional, sin bloques de código) con esta estructura:
{
  "title": "El objetivo en una frase clara y medible (máximo 60 caracteres)",
  "why": "Por qué este objetivo importa para esta persona, en 1-2 frases conectando con sus respuestas.",
  "habits": ["Hábito 1 (máx 40 chars)", "Hábito 2 (máx 40 chars)", "Hábito 3 (máx 40 chars)"],
  "deadline": "Fecha en formato YYYY-MM-DD, entre 30 y 180 días desde hoy (${todayKey()})",
  "deadlineLabel": "La misma fecha en español legible, ej: '1 de enero de 2027'"
}`;

    try {
      const response = await fetch('/.netlify/functions/ai-goal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      clearInterval(spinInterval);
      if (!response.ok) throw new Error('Error ' + response.status);
      const data = await response.json();
      const clean = data.text.replace(/```json|```/g, '').trim();
      etrResult = JSON.parse(clean);
      setRing($('#etrLoadingRing'), 1);
      setTimeout(() => renderEtrResult(), 600);
    } catch (err) {
      clearInterval(spinInterval);
      alert('No se pudo conectar con la IA. Comprueba tu conexión.\n\n' + err.message);
      showScreen('etr-quiz');
    }
  }

  function renderEtrResult() {
    if (!etrResult) return;
    $('#etrResultTitle').textContent = etrResult.title;
    $('#etrResultWhy').textContent = etrResult.why;
    $('#etrResultHabits').innerHTML = etrResult.habits.map((h) => '<li>' + escapeHtml(h) + '</li>').join('');
    $('#etrResultDeadline').textContent = etrResult.deadlineLabel || etrResult.deadline;
    etrCommitHold.reset();
    showScreen('etr-result');
  }

  $('#etrResultBack').addEventListener('click', () => {
    etrCurrentQ = ETR_QUESTIONS.length - 1;
    renderEtrQuestion();
    showScreen('etr-quiz');
  });

  const etrCommitHold = setupHoldButton(
    $('#etrCommitBtn'),
    'Mantén pulsado para comprometerte',
    'Comprometido ✓',
    () => {
      draftGoal = { title: etrResult.title, description: etrResult.why, deadline: etrResult.deadline };
      draftHabits = etrResult.habits.map((name) => ({ name, days: ALL_DAYS.slice() }));
      editMode = false;
      renderRecap();
      setRing($('#ritualRing'), 0, { instant: true });
      requestAnimationFrame(() => setRing($('#ritualRing'), OPEN_FRACTION));
      resetCommitButton();
      setTimeout(() => showScreen('goal3'), prefersReducedMotion ? 200 : 700);
    }
  );

  $('#etrEditBtn').addEventListener('click', () => {
    draftGoal = { title: etrResult.title, description: etrResult.why, deadline: etrResult.deadline };
    draftHabits = etrResult.habits.map((name) => ({ name, days: ALL_DAYS.slice() }));
    editMode = false;
    $('#goalTitle').value = draftGoal.title;
    $('#goalDesc').value = draftGoal.description;
    $('#goalDeadline').value = draftGoal.deadline;
    $('#goalDeadline').min = todayKey();
    renderHabitInputs();
    showScreen('goal1');
  });



  $('#g1Next').addEventListener('click', () => {
    const title = $('#goalTitle').value.trim();
    const deadline = $('#goalDeadline').value;
    if (!title) { alert('Ponle un nombre claro a tu objetivo.'); return; }
    if (!deadline) { alert('Sin fecha límite no hay objetivo.'); return; }
    if (parseDate(deadline) < parseDate(todayKey())) { alert('La fecha límite no puede ser en el pasado.'); return; }
    draftGoal.title = title;
    draftGoal.description = $('#goalDesc').value.trim();
    draftGoal.deadline = deadline;
    showScreen('goal2');
  });

  // ----- Habit inputs (max 3, con días activos por hábito) -----
  function renderHabitInputs() {
    const wrap = $('#habitInputs');
    wrap.innerHTML = '';
    draftHabits.forEach((habit, i) => {
      const block = document.createElement('div');
      block.className = 'habit-block';

      const row = document.createElement('div');
      row.className = 'habit-input-row';
      row.innerHTML =
        '<input type="text" maxlength="40" placeholder="Hábito ' + (i + 1) + '" value="' + escapeHtml(habit.name) + '">' +
        (draftHabits.length > 1 ? '<button class="remove" type="button" aria-label="Quitar">×</button>' : '');
      row.querySelector('input').addEventListener('input', (e) => { draftHabits[i].name = e.target.value; });
      const rm = row.querySelector('.remove');
      if (rm) rm.addEventListener('click', () => { draftHabits.splice(i, 1); renderHabitInputs(); });
      block.appendChild(row);

      const dayRow = document.createElement('div');
      dayRow.className = 'day-toggle-row';
      ALL_DAYS.forEach((code) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'day-toggle' + (habit.days.includes(code) ? ' active' : '');
        b.textContent = DAY_LABELS[code];
        b.addEventListener('click', () => {
          const idx = habit.days.indexOf(code);
          if (idx === -1) habit.days.push(code); else habit.days.splice(idx, 1);
          b.classList.toggle('active');
        });
        dayRow.appendChild(b);
      });
      block.appendChild(dayRow);

      const hint = document.createElement('p');
      hint.className = 'day-toggle-hint';
      hint.textContent = '¿Qué días toca? Por defecto, todos los días.';
      block.appendChild(hint);

      wrap.appendChild(block);
    });
    $('#addHabitBtn').style.display = draftHabits.length >= 3 ? 'none' : 'block';
  }
  function escapeHtml(s) { return s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

  $('#addHabitBtn').addEventListener('click', () => {
    if (draftHabits.length < 3) { draftHabits.push({ name: '', days: ALL_DAYS.slice() }); renderHabitInputs(); }
  });

  $('#g2Back').addEventListener('click', () => showScreen('goal1'));

  $('#g2Next').addEventListener('click', () => {
    const cleaned = draftHabits.filter((h) => h.name.trim());
    if (cleaned.length === 0) { alert('Necesitas al menos un hábito.'); return; }
    const noDays = cleaned.find((h) => h.days.length === 0);
    if (noDays) { alert('"' + noDays.name + '" no tiene ningún día activo. Marca al menos uno.'); return; }
    draftHabits = cleaned.map((h) => ({ name: h.name.trim(), days: h.days }));
    if (editMode) { saveEdit(); return; }
    renderRecap();
    setRing($('#ritualRing'), 0, { instant: true });
    requestAnimationFrame(() => setRing($('#ritualRing'), OPEN_FRACTION));
    resetCommitButton();
    showScreen('goal3');
  });

  function saveEdit() {
    state.goal.title = draftGoal.title;
    state.goal.description = draftGoal.description;
    state.goal.deadline = draftGoal.deadline;
    // conservar logs de hábitos existentes por nombre; nuevos hábitos = logs vacíos
    const prevByName = {};
    state.habits.forEach((h) => { prevByName[h.name] = h; });
    state.habits = draftHabits.map((h) => {
      const prev = prevByName[h.name];
      return prev ? Object.assign({}, prev, { activeDays: h.days }) : { id: uid(), name: h.name, logs: {}, activeDays: h.days };
    });
    saveState();
    routeToMain();
  }

  $('#g3Back').addEventListener('click', () => showScreen('goal2'));

  function habitDaysLabel(days) {
    if (days.length === 7) return '';
    return ' (' + days.map((c) => DAY_LABELS[c]).join('·') + ')';
  }

  function renderRecap() {
    $('#recapTitle').textContent = draftGoal.title;
    $('#recapHabits').innerHTML = draftHabits.map((h) => '<li>' + escapeHtml(h.name) + habitDaysLabel(h.days) + '</li>').join('');
    $('#recapDeadline').textContent = fmtDate(draftGoal.deadline);
  }

  // ----- Hold-to-confirm (botón genérico de "mantener pulsado") -----
  const HOLD_MS = prefersReducedMotion ? 500 : 1300;

  function setupHoldButton(btn, initialLabel, doneLabel, onComplete) {
    const fillEl = $('.fill', btn);
    const labelEl = $('.label', btn);
    let holdStart = 0, holdRAF = null;

    function reset() {
      btn.classList.remove('is-filled', 'committed');
      fillEl.style.width = '0%';
      labelEl.textContent = initialLabel;
    }
    function start(e) {
      e.preventDefault();
      holdStart = performance.now();
      cancelAnimationFrame(holdRAF);
      function tick() {
        const elapsed = performance.now() - holdStart;
        const pct = Math.min(100, (elapsed / HOLD_MS) * 100);
        fillEl.style.width = pct + '%';
        if (pct > 55) btn.classList.add('is-filled');
        if (pct >= 100) {
          btn.classList.add('committed');
          labelEl.textContent = doneLabel;
          vibrate([20, 40, 20]);
          onComplete();
          return;
        }
        holdRAF = requestAnimationFrame(tick);
      }
      holdRAF = requestAnimationFrame(tick);
    }
    function cancel() {
      cancelAnimationFrame(holdRAF);
      if (!btn.classList.contains('committed')) reset();
    }
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', cancel);
    btn.addEventListener('pointerleave', cancel);
    btn.addEventListener('pointercancel', cancel);
    reset();
    return { reset };
  }

  const commitBtnEl = $('#commitBtn');
  const commitHold = setupHoldButton(commitBtnEl, 'Mantén pulsado para comprometerte', 'Comprometido ✓', () => {
    setRing($('#ritualRing'), 1); // se cierra del todo
    const now = new Date().toISOString();
    state.goal = {
      id: uid(),
      title: draftGoal.title,
      description: draftGoal.description,
      deadline: draftGoal.deadline,
      createdAt: now,
      committedAt: now,
      extendedOnce: false
    };
    state.habits = draftHabits.map((h) => ({ id: uid(), name: h.name, logs: {}, activeDays: h.days }));
    saveState();
    setTimeout(() => { routeToMain(); commitHold.reset(); }, prefersReducedMotion ? 250 : 1000);
  });

  function resetCommitButton() { commitHold.reset(); }

  // =========================================================
  // HOME
  // =========================================================
  function renderHome() {
    const g = state.goal;
    $('#homeGoalTitle').textContent = g.title;
    const today = parseDate(todayKey());
    const deadline = parseDate(g.deadline);
    const diff = daysBetween(today, deadline);
    const overdue = diff < 0;
    $('#homeDaysNum').textContent = overdue ? '0' : diff;
    $('#homeDaysUnit').textContent = overdue ? 'plazo terminado' : (diff === 1 ? 'día restante' : 'días restantes');
    $('#homeDeadlineRow').textContent = 'Hasta el ' + fmtDate(g.deadline);
    $('#overdueBanner').hidden = !overdue;

    const list = $('#habitList');
    list.innerHTML = '';
    const tKey = todayKey();
    state.habits.forEach((h) => {
      const row = document.createElement('div');
      row.className = 'habit-row';
      const loggedToday = h.logs[tKey] !== undefined;
      const activeToday = isHabitActiveOn(h, tKey);
      const days = lastNDays(10);
      const dots = days.map((d) => {
        const v = h.logs[d];
        const filled = v !== undefined;
        const relevant = isHabitActiveOn(h, d);
        let cls = 'dot';
        if (filled) cls += ' filled'; else if (!relevant) cls += ' rest';
        const style = filled ? ' style="opacity:' + Math.max(0.35, v / 10) + '"' : '';
        // los días de descanso siguen siendo tocables, por si quieres registrar algo igualmente
        return '<button type="button" class="' + cls + '" data-date="' + d + '" data-habit="' + h.id + '" aria-label="Editar ' + d + '"' + style + '></button>';
      }).join('');
      let badgeClass = '', badgeText;
      if (loggedToday) { badgeClass = ' logged'; badgeText = 'Hoy: ' + h.logs[tKey] + '/10'; }
      else if (activeToday) { badgeText = 'Sin marcar hoy'; }
      else { badgeClass = ' rest'; badgeText = 'Hoy no toca'; }
      row.innerHTML =
        '<div class="top"><span class="name">' + escapeHtml(h.name) + '</span>' +
        '<span class="today-badge' + badgeClass + '">' + badgeText + '</span></div>' +
        '<div class="dots">' + dots + '</div>';
      row.querySelector('.name').addEventListener('click', () => openCheckin(h.id, tKey));
      $$('.dot', row).forEach((dotBtn) => {
        dotBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openCheckin(dotBtn.dataset.habit, dotBtn.dataset.date);
        });
      });
      list.appendChild(row);
    });
  }

  $('#homeProgressBtn').addEventListener('click', openProgress);
  $('#sparklineBtn').addEventListener('click', openProgress);

  $('#homeHistoryBtn').addEventListener('click', () => { renderHistory(); showScreen('history'); });
  $('#emptyHistoryBtn').addEventListener('click', () => { renderHistory(); showScreen('history'); });
  $('#histBack').addEventListener('click', routeToMain);

  // ----- Check-in sheet (cualquier día, no solo hoy) -----
  let activeHabitId = null;
  let activeCheckinDate = null;
  function openCheckin(habitId, dateKey) {
    activeHabitId = habitId;
    activeCheckinDate = dateKey || todayKey();
    const h = state.habits.find((x) => x.id === habitId);
    $('#checkinHabitName').textContent = h.name;
    const isToday = activeCheckinDate === todayKey();
    $('#checkinDateLabel').textContent = isToday
      ? 'Intensidad real de hoy. Sin engañarte a ti mismo.'
      : 'Editando ' + fmtDate(activeCheckinDate) + '. Sin engañarte a ti mismo.';
    const current = h.logs[activeCheckinDate];
    const row = $('#scaleRow');
    row.innerHTML = '';
    for (let i = 1; i <= 10; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'scale-btn' + (current === i ? ' active' : '');
      b.textContent = i;
      b.addEventListener('click', () => {
        $$('.scale-btn', row).forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
      });
      row.appendChild(b);
    }
    $('#checkinDeleteBtn').style.display = current !== undefined ? 'block' : 'none';
    $('#checkinOverlay').hidden = false;
  }
  $('#checkinSaveBtn').addEventListener('click', () => {
    const selected = $('.scale-btn.active', $('#scaleRow'));
    if (!selected) { alert('Elige un número del 1 al 10.'); return; }
    const h = state.habits.find((x) => x.id === activeHabitId);
    h.logs[activeCheckinDate] = parseInt(selected.textContent, 10);
    saveState();
    vibrate(15);
    closeAllSheets();
    renderHome();
  });
  $('#checkinDeleteBtn').addEventListener('click', () => {
    const h = state.habits.find((x) => x.id === activeHabitId);
    delete h.logs[activeCheckinDate];
    saveState();
    closeAllSheets();
    renderHome();
  });
  $('#checkinOverlay').addEventListener('click', (e) => { if (e.target.id === 'checkinOverlay') closeAllSheets(); });

  // ----- Extend deadline -----
  function openExtendSheet() {
    $('#newDeadlineInput').min = todayKey();
    $('#newDeadlineInput').value = state.goal.deadline;
    $('#extendOverlay').hidden = false;
  }
  $('#extendSaveBtn').addEventListener('click', () => {
    const v = $('#newDeadlineInput').value;
    if (!v || parseDate(v) <= parseDate(state.goal.deadline)) { alert('Elige una fecha posterior a la actual.'); return; }
    state.goal.deadline = v;
    state.goal.extendedOnce = true;
    saveState();
    closeAllSheets();
    routeToMain();
  });
  $('#extendOverlay').addEventListener('click', (e) => { if (e.target.id === 'extendOverlay') closeAllSheets(); });

  // ----- Pantalla de decisión: ¿lo has conseguido? -----
  function openDecisionScreen() {
    $('#decisionGoalTitle').textContent = '"' + state.goal.title + '"';
    const whyEl = $('#decisionGoalWhy');
    if (state.goal.description) { whyEl.textContent = state.goal.description; whyEl.hidden = false; }
    else { whyEl.hidden = true; }
    decisionHold.reset();
    setRing($('#decisionRing'), 0, { instant: true });
    requestAnimationFrame(() => setRing($('#decisionRing'), OPEN_FRACTION));
    showScreen('decision');
  }
  const decisionHold = setupHoldButton($('#decisionCloseBtn'), 'Mantén pulsado para cerrar esta etapa', 'Cerrando ✓', () => {
    setTimeout(() => { startCompletion(); decisionHold.reset(); }, prefersReducedMotion ? 200 : 700);
  });

  $('#bannerDecideBtn').addEventListener('click', openDecisionScreen);
  $('#finishEarlyBtn').addEventListener('click', openDecisionScreen);
  $('#decisionBack').addEventListener('click', routeToMain);

  $('#decisionNotYetBtn').addEventListener('click', () => {
    if (state.goal.extendedOnce) {
      $('#noExtensionsOverlay').hidden = false;
    } else {
      openExtendSheet();
    }
  });
  $('#noExtYesBtn').addEventListener('click', () => { closeAllSheets(); startCompletion(); });
  $('#noExtAbandonBtn').addEventListener('click', () => { closeAllSheets(); $('#abandonOverlay').hidden = false; });

  $('#editGoalBtn').addEventListener('click', startGoalEdit);

  // ----- Abandon -----
  $('#abandonGoalBtn').addEventListener('click', () => { $('#abandonOverlay').hidden = false; });
  $('#abandonCancelBtn').addEventListener('click', closeAllSheets);
  $('#abandonOverlay').addEventListener('click', (e) => { if (e.target.id === 'abandonOverlay') closeAllSheets(); });
  $('#abandonConfirmBtn').addEventListener('click', () => {
    const g = state.goal;
    const totalDays = Math.max(1, daysBetween(parseDate(g.createdAt.slice(0, 10)), parseDate(todayKey())));
    state.history.unshift({
      id: g.id,
      status: 'abandoned',
      title: g.title,
      description: g.description,
      deadline: g.deadline,
      createdAt: g.createdAt,
      completedAt: new Date().toISOString(),
      daysTotal: totalDays,
      note: '',
      habits: state.habits.map((h) => h.name)
    });
    state.goal = null;
    state.habits = [];
    saveState();
    closeAllSheets();
    routeToMain();
  });

  // =========================================================
  // COMPLETION RITUAL
  // =========================================================
  function startCompletion() {
    const g = state.goal;
    $('#compGoalTitle').textContent = '"' + g.title + '"';
    const whyEl = $('#compGoalWhy');
    if (g.description) { whyEl.textContent = g.description; whyEl.hidden = false; }
    else { whyEl.hidden = true; }
    const totalDays = Math.max(1, daysBetween(parseDate(g.createdAt.slice(0,10)), parseDate(todayKey())));
    let bestHabit = null, bestAvg = -1, totalCheckins = 0;
    state.habits.forEach((h) => {
      const vals = Object.values(h.logs);
      totalCheckins += vals.length;
      const avg = vals.length ? vals.reduce((a,b)=>a+b,0) / vals.length : 0;
      if (avg > bestAvg) { bestAvg = avg; bestHabit = h.name; }
    });
    $('#compStats').innerHTML =
      '<div class="stat"><div class="n">' + totalDays + '</div><div class="l">días de etapa</div></div>' +
      '<div class="stat"><div class="n">' + totalCheckins + '</div><div class="l">check-ins</div></div>' +
      '<div class="stat"><div class="n">' + (bestHabit ? Math.round(bestAvg*10)/10 : '—') + '</div><div class="l">intensidad media</div></div>';
    $('#compNote').value = '';
    setRing($('#compRing'), OPEN_FRACTION, { instant: true });
    showScreen('completion');
    requestAnimationFrame(() => {
      setTimeout(() => {
        $$('.ring-svg', $('[data-screen="completion"]')).forEach(r => r.classList.add('is-sealing'));
        setRing($('#compRing'), 1);
        vibrate([15, 60, 15, 60, 30]);
      }, 300);
    });
  }

  $('#compSaveBtn').addEventListener('click', () => {
    const g = state.goal;
    const totalDays = Math.max(1, daysBetween(parseDate(g.createdAt.slice(0,10)), parseDate(todayKey())));
    let totalCheckins = 0, sumIntensity = 0;
    state.habits.forEach((h) => {
      const vals = Object.values(h.logs);
      totalCheckins += vals.length;
      sumIntensity += vals.reduce((a, b) => a + b, 0);
    });
    const avgIntensity = totalCheckins ? Math.round((sumIntensity / totalCheckins) * 10) / 10 : 0;
    const entry = {
      id: g.id,
      status: 'completed',
      title: g.title,
      description: g.description,
      deadline: g.deadline,
      createdAt: g.createdAt,
      completedAt: new Date().toISOString(),
      daysTotal: totalDays,
      checkins: totalCheckins,
      avgIntensity: avgIntensity,
      note: $('#compNote').value.trim(),
      habits: state.habits.map((h) => h.name)
    };
    state.history.unshift(entry);
    state.goal = null;
    state.habits = [];
    saveState();
    openShareCard(entry);
  });

  // =========================================================
  // PROGRESS (gráfica de avance)
  // =========================================================
  let progFilter = 'all'; // 'all' | habit.id
  let progMonth = null;   // 'YYYY-MM'

  function goalDayRange() {
    const start = parseDate(state.goal.createdAt.slice(0, 10));
    const end = parseDate(todayKey());
    const n = Math.max(1, daysBetween(start, end) + 1);
    const out = [];
    for (let i = 0; i < n; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      out.push(localDateKey(d));
    }
    return out;
  }

  function listMonths() {
    const start = parseDate(state.goal.createdAt.slice(0, 10));
    const today = parseDate(todayKey());
    const months = [];
    const cur = new Date(start.getFullYear(), start.getMonth(), 1);
    const last = new Date(today.getFullYear(), today.getMonth(), 1);
    while (cur <= last) {
      const key = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0');
      const label = cur.toLocaleDateString('es-ES', { month: 'long' });
      months.push({ key, label: label.charAt(0).toUpperCase() + label.slice(1) });
      cur.setMonth(cur.getMonth() + 1);
    }
    return months;
  }

  function daysInMonth(mKey) {
    const [y, m] = mKey.split('-').map(Number);
    const firstOfMonth = new Date(y, m - 1, 1);
    const lastOfMonth = new Date(y, m, 0);
    const goalStart = parseDate(state.goal.createdAt.slice(0, 10));
    const today = parseDate(todayKey());
    const rangeStart = firstOfMonth > goalStart ? firstOfMonth : goalStart;
    const rangeEnd = lastOfMonth < today ? lastOfMonth : today;
    const out = [];
    if (rangeStart > rangeEnd) return out;
    const d = new Date(rangeStart);
    while (d <= rangeEnd) {
      out.push(localDateKey(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  function dayValue(dateKey, filterId) {
    if (filterId === 'all') {
      const vals = state.habits.map((h) => h.logs[dateKey]).filter((v) => v !== undefined);
      if (!vals.length) return null;
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    }
    const h = state.habits.find((x) => x.id === filterId);
    return h && h.logs[dateKey] !== undefined ? h.logs[dateKey] : null;
  }

  function weekdayCode(dateKey) {
    const codes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    return codes[parseDate(dateKey).getDay()];
  }

  function isHabitActiveOn(habit, dateKey) {
    const days = habit.activeDays || ALL_DAYS;
    return days.indexOf(weekdayCode(dateKey)) !== -1;
  }

  // ¿cuenta este día para esta selección? (al menos un hábito relevante tiene ese día programado)
  function dayIsRelevant(dateKey, filterId) {
    if (filterId === 'all') {
      return state.habits.some((h) => isHabitActiveOn(h, dateKey));
    }
    const h = state.habits.find((x) => x.id === filterId);
    return h ? isHabitActiveOn(h, dateKey) : false;
  }

  function computeStreaks(days, filterId) {
    const relevantDays = days.filter((d) => dayIsRelevant(d, filterId));
    const vals = relevantDays.map((d) => dayValue(d, filterId));
    let current = 0, best = 0, run = 0;
    // best streak: longest run de días relevantes consecutivos con check-in
    vals.forEach((v) => {
      if (v !== null) { run++; best = Math.max(best, run); } else { run = 0; }
    });
    // current streak: contando hacia atrás desde el día relevante más reciente
    const todayStr = todayKey();
    for (let i = vals.length - 1; i >= 0; i--) {
      const isToday = relevantDays[i] === todayStr;
      if (vals[i] !== null) { current++; }
      else if (isToday) { continue; } // hoy todavía puede no estar marcado
      else { break; }
    }
    const loggedDays = vals.filter((v) => v !== null).length;
    return { current, best, loggedDays, total: vals.length };
  }

  function openProgress() {
    progFilter = 'all';
    const months = listMonths();
    progMonth = months[months.length - 1].key; // mes actual por defecto
    $('#progGoalTitle').textContent = '"' + state.goal.title + '"';
    renderFilters();
    renderMonthChips(months);
    renderProgressView();
    showScreen('progress');
  }

  function renderFilters() {
    const wrap = $('#progFilters');
    const items = [{ id: 'all', name: 'Todos' }].concat(state.habits.map((h) => ({ id: h.id, name: h.name })));
    wrap.innerHTML = '';
    items.forEach((it) => {
      const b = document.createElement('button');
      b.className = 'chip' + (it.id === progFilter ? ' active' : '');
      b.textContent = it.name;
      b.addEventListener('click', () => { progFilter = it.id; renderFilters(); renderProgressView(); });
      wrap.appendChild(b);
    });
  }

  function renderMonthChips(months) {
    const wrap = $('#progMonths');
    wrap.innerHTML = '';
    months.forEach((m) => {
      const b = document.createElement('button');
      b.className = 'chip' + (m.key === progMonth ? ' active' : '');
      b.textContent = m.label;
      b.addEventListener('click', () => { progMonth = m.key; renderMonthChips(months); renderProgressView(); });
      wrap.appendChild(b);
    });
  }

  function renderProgressView() {
    // las rachas son siempre sobre el objetivo completo, no solo el mes visible
    const fullRange = goalDayRange();
    const s = computeStreaks(fullRange, progFilter);
    $('#progStats').innerHTML =
      '<div class="stat"><div class="n"><span class="accent">' + s.current + '</span></div><div class="l">racha actual (días)</div></div>' +
      '<div class="stat"><div class="n">' + s.best + '</div><div class="l">mejor racha</div></div>';
    drawProgressChart(daysInMonth(progMonth), progFilter);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function brandGold() {
    return getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#C9A961';
  }

  function shortDayLabel(dateKey) {
    return String(parseDate(dateKey).getDate());
  }

  // ---- Full chart on the Progress screen: bars + Y axis (%) + X axis (days) ----
  function drawProgressChart(days, filterId) {
    const values = days.map((d) => dayValue(d, filterId));
    const canvas = $('#progressChart');
    const dpr = window.devicePixelRatio || 1;
    const barW = 12, gap = 8;
    const topPad = 10, barAreaH = 150, xLabelH = 28;
    const n = days.length;
    const cssW = n * (barW + gap) + gap;
    const cssH = topPad + barAreaH + xLabelH;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    const gold = brandGold();
    const baseline = topPad + barAreaH;

    // grid lines at 25/50/75%
    [0.25, 0.5, 0.75].forEach((f) => {
      const y = baseline - f * barAreaH;
      ctx.strokeStyle = 'rgba(21,20,15,.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cssW, y);
      ctx.stroke();
    });

    ctx.font = '9.5px Inter, sans-serif';
    ctx.textAlign = 'center';

    // Decide which days get an x-axis label: walk right-to-left from "hoy",
    // measuring real text width so labels never touch or overlap, however
    // short the date range is.
    const minGap = 8;
    const labelSet = new Set();
    let acceptedLeft = Infinity;
    for (let i = n - 1; i >= 0; i--) {
      const cx = gap + i * (barW + gap) + barW / 2;
      const label = shortDayLabel(days[i]);
      const w = ctx.measureText(label).width;
      const left = cx - w / 2, right = cx + w / 2;
      if (i === n - 1 || right <= acceptedLeft - minGap) {
        labelSet.add(i);
        acceptedLeft = left;
      }
    }

    days.forEach((d, i) => {
      const x = gap + i * (barW + gap);
      const v = values[i];
      if (v === null) {
        if (dayIsRelevant(d, filterId)) {
          ctx.fillStyle = 'rgba(21,20,15,.18)'; // día que tocaba y no se marcó
          ctx.beginPath();
          ctx.arc(x + barW / 2, baseline - 2, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(21,20,15,.06)'; // día de descanso, no cuenta como fallo
          ctx.beginPath();
          ctx.arc(x + barW / 2, baseline - 2, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const h = Math.max(4, (v / 10) * barAreaH);
        ctx.fillStyle = gold;
        roundRectPath(ctx, x, baseline - h, barW, h, Math.min(4, barW / 2));
        ctx.fill();
      }
      if (labelSet.has(i)) {
        ctx.fillStyle = '#6B6A60';
        ctx.fillText(shortDayLabel(d), x + barW / 2, baseline + 18);
      }
    });

    const scroller = $('#chartScroll');
    requestAnimationFrame(() => { scroller.scrollLeft = scroller.scrollWidth; });
  }

  // ---- Tiny line-chart preview on the home goal card ----
  $('#progBack').addEventListener('click', routeToMain);

  // =========================================================
  // TARJETA DE CIERRE (imagen para compartir en Instagram)
  // =========================================================
  function wrapCanvasText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    words.forEach((w) => {
      const test = (cur + ' ' + w).trim();
      if (ctx.measureText(test).width <= maxWidth) cur = test;
      else { if (cur) lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  function roundRectFill(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  async function drawShareCard(canvas, item) {
    const W = 1080, H = 1920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const gold = brandGold();
    const bg = '#0A0A09';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // glow superior izquierdo
    let grad = ctx.createRadialGradient(180, 300, 0, 180, 300, 560);
    grad.addColorStop(0, 'rgba(201,169,97,.20)');
    grad.addColorStop(1, 'rgba(201,169,97,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // glow inferior derecho
    grad = ctx.createRadialGradient(920, 1750, 0, 920, 1750, 480);
    grad.addColorStop(0, 'rgba(201,169,97,.13)');
    grad.addColorStop(1, 'rgba(201,169,97,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    try { await document.fonts.load('800 60px Poppins'); await document.fonts.load('700 24px Poppins'); await document.fonts.load('500 22px Inter'); await document.fonts.load('italic 30px Inter'); } catch (e) {}

    // logo chip
    const chipW = 200, chipH = 58, chipX = W / 2 - chipW / 2, chipY = 112;
    roundRectFill(ctx, chipX, chipY, chipW, chipH, chipH / 2, bg, 'rgba(201,169,97,.5)');
    ctx.beginPath();
    ctx.arc(chipX + 30, chipY + chipH / 2, 14, (-55 * Math.PI) / 180, (235 * Math.PI) / 180);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FAFAF8';
    ctx.font = '700 24px Poppins, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('one', chipX + 56, chipY + chipH / 2 + 1);

    // eyebrow
    ctx.textAlign = 'center';
    ctx.fillStyle = gold;
    ctx.font = '700 24px Poppins, sans-serif';
    const eyebrowText = item.status === 'abandoned' ? 'E T A P A   A R C H I V A D A' : 'E T A P A   C E R R A D A';
    ctx.fillText(eyebrowText, W / 2, 300);

    // anillo sellado + check
    const ringCx = W / 2, ringCy = 470, ringR = 100;
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = item.status === 'abandoned' ? 'rgba(201,169,97,.5)' : gold;
    ctx.lineWidth = 13;
    ctx.stroke();
    if (item.status !== 'abandoned') {
      ctx.beginPath();
      ctx.moveTo(ringCx - 42, ringCy + 2);
      ctx.lineTo(ringCx - 10, ringCy + 32);
      ctx.lineTo(ringCx + 46, ringCy - 35);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // título del objetivo
    ctx.fillStyle = '#FAFAF8';
    ctx.font = '800 54px Poppins, sans-serif';
    const titleLines = wrapCanvasText(ctx, '"' + item.title + '"', W - 160);
    let ty = 660;
    titleLines.forEach((line) => { ctx.fillText(line, W / 2, ty); ty += 64; });

    // stats
    const checkins = item.checkins || 0;
    const avgIntensity = item.avgIntensity || 0;
    const stats = [
      [String(item.daysTotal), 'días de etapa'],
      [String(checkins), 'check-ins'],
      [checkins ? String(avgIntensity) : '—', 'intensidad media']
    ];
    const sw = 260, sh = 140, gap = 22;
    const totalW = sw * 3 + gap * 2;
    const sx = W / 2 - totalW / 2;
    const sy = ty + 38;
    stats.forEach((s, i) => {
      const x0 = sx + i * (sw + gap);
      roundRectFill(ctx, x0, sy, sw, sh, 20, null, 'rgba(255,255,255,.15)');
      ctx.fillStyle = gold;
      ctx.font = '800 42px Poppins, sans-serif';
      ctx.fillText(s[0], x0 + sw / 2, sy + 54);
      ctx.fillStyle = '#AAA89E';
      ctx.font = '500 19px Inter, sans-serif';
      ctx.fillText(s[1], x0 + sw / 2, sy + 100);
    });

    // nota
    let ny = sy + sh + 76;
    if (item.note) {
      ctx.fillStyle = '#DCDACE';
      ctx.font = 'italic 30px Inter, sans-serif';
      const noteLines = wrapCanvasText(ctx, '"' + item.note + '"', W - 220);
      noteLines.forEach((line) => { ctx.fillText(line, W / 2, ny); ny += 40; });
    }

    // marca de agua (versión gratuita)
    ctx.fillStyle = 'rgba(201,169,97,.6)';
    ctx.font = '500 22px Inter, sans-serif';
    ctx.fillText('Hecho con ONE  ·  descárgala gratis', W / 2, H - 90);
  }

  let currentShareItem = null;
  async function openShareCard(item) {
    currentShareItem = item;
    showScreen('shareCard');
    const canvas = $('#shareCardCanvas');
    await drawShareCard(canvas, item);
  }

  function canvasToFile(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(new File([blob], 'one-etapa.png', { type: 'image/png' }));
      }, 'image/png');
    });
  }

  $('#shareCardShareBtn').addEventListener('click', async () => {
    const canvas = $('#shareCardCanvas');
    const file = await canvasToFile(canvas);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'One — Etapa cerrada',
          text: '"' + currentShareItem.title + '"'
        });
        return;
      } catch (e) {
        // el usuario canceló el share nativo, o falló: caemos a descarga
      }
    }
    triggerDownload(canvas);
  });

  function triggerDownload(canvas) {
    canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'one-etapa-' + todayKey() + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }

  $('#shareCardDownloadBtn').addEventListener('click', () => { triggerDownload($('#shareCardCanvas')); });
  $('#shareCardSkipBtn').addEventListener('click', routeToMain);

  // =========================================================
  // HISTORY
  // =========================================================
  function renderHistory() {
    const wrap = $('#historyList');
    if (!state.history.length) {
      wrap.innerHTML = '<div class="empty-state">Todavía no has cerrado ninguna etapa.<br>Tu primer objetivo cumplido aparecerá aquí.</div>';
      return;
    }
    wrap.innerHTML = '';
    state.history.forEach((item) => {
      const status = item.status || 'completed'; // compatibilidad con historial antiguo
      const abandoned = status === 'abandoned';
      const el = document.createElement('div');
      el.className = 'history-item' + (abandoned ? ' abandoned' : '');
      const ringMarkup = abandoned
        ? '<svg class="ring-svg ring-small" viewBox="0 0 100 100" aria-hidden="true">' +
          '<circle class="track" cx="50" cy="50" r="42"></circle>' +
          '<circle class="progress" cx="50" cy="50" r="42" stroke-dasharray="6 8" style="stroke:#9a958a; stroke-dashoffset:0;"></circle></svg>'
        : '<svg class="ring-svg ring-small" viewBox="0 0 100 100" aria-hidden="true">' +
          '<circle class="track" cx="50" cy="50" r="42"></circle>' +
          '<circle class="progress" cx="50" cy="50" r="42" style="stroke-dasharray:' + RING_C + '; stroke-dashoffset:0;"></circle></svg>';
      const statusLabel = abandoned
        ? '<span class="status-tag abandoned">No completado</span>'
        : '';
      el.innerHTML =
        ringMarkup +
        '<div class="meta"><h4>' + escapeHtml(item.title) + '</h4>' +
        '<div class="date">' + (abandoned ? 'Abandonada el ' : 'Cerrada el ') + fmtDate(item.completedAt.slice(0,10)) + ' · ' + item.daysTotal + ' días' + '</div>' +
        statusLabel + '</div>';
      el.addEventListener('click', () => openHistoryDetail(item));
      wrap.appendChild(el);
    });
  }
  function openHistoryDetail(item) {
    const status = item.status || 'completed';
    const abandoned = status === 'abandoned';
    $('#hdTitle').textContent = item.title;
    $('#hdDates').textContent = (abandoned ? 'Abandonada — del ' : 'Del ') + fmtDate(item.createdAt.slice(0,10)) + ' al ' + fmtDate(item.completedAt.slice(0,10));
    $('#hdNote').textContent = item.note ? '"' + item.note + '"' : (abandoned ? 'Sin nota. Esta etapa se quedó sin cerrar.' : 'Sin nota guardada.');
    const shareBtn = $('#hdShareBtn');
    if (abandoned) {
      shareBtn.style.display = 'none';
    } else {
      shareBtn.style.display = 'block';
      shareBtn.onclick = () => {
        closeAllSheets();
        openShareCard(Object.assign({ checkins: 0, avgIntensity: 0 }, item, { status: 'completed' }));
      };
    }
    $('#historyDetailOverlay').hidden = false;
  }
  $('#hdCloseBtn').addEventListener('click', closeAllSheets);
  $('#historyDetailOverlay').addEventListener('click', (e) => { if (e.target.id === 'historyDetailOverlay') closeAllSheets(); });

  // =========================================================
  // COPIA DE SEGURIDAD (exportar / importar)
  // =========================================================
  $('#exportDataBtn').addEventListener('click', () => {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'one-backup-' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('#importDataBtn').addEventListener('click', () => { $('#importFileInput').click(); });

  $('#importFileInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (err) {
        alert('Ese archivo no es una copia de seguridad válida de One.');
        return;
      }
      const looksValid = parsed && typeof parsed === 'object' &&
        ('habits' in parsed) && ('history' in parsed) && ('onboardingDone' in parsed);
      if (!looksValid) {
        alert('Ese archivo no es una copia de seguridad válida de One.');
        return;
      }
      const ok = confirm('Esto reemplazará TODOS tus datos actuales (objetivo activo, hábitos e historial) por los del archivo. ¿Continuar?');
      if (!ok) return;
      state = Object.assign(defaultState(), parsed);
      saveState();
      closeAllSheets();
      routeFromBoot();
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // =========================================================
  // SETTINGS + TEMA
  // =========================================================
  const THEME_KEY = 'one_theme_v1';

  function applyTheme(theme) {
    const app = $('#app') || document.getElementById('app');
    app.classList.remove('theme-dark');
    if (theme === 'dark') { app.classList.add('theme-dark'); return; }
    if (theme === 'system') {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) app.classList.add('theme-dark');
      return;
    }
    // light → nothing extra
  }

  function loadTheme() {
    const saved = localStorage.getItem(THEME_KEY) || 'system';
    applyTheme(saved);
    return saved;
  }

  function saveTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
  }

  function openSettings() {
    const current = localStorage.getItem(THEME_KEY) || 'system';
    $$('.theme-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.theme === current);
    });
    showScreen('settings');
  }

  $('#settingsBack').addEventListener('click', routeToMain);
  $('#emptySettingsBtn').addEventListener('click', openSettings);
  $('#homeSettingsBtn').addEventListener('click', openSettings);

  $$('.theme-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const theme = pill.dataset.theme;
      saveTheme(theme);
      $$('.theme-pill').forEach((p) => p.classList.toggle('active', p.dataset.theme === theme));
    });
  });

  // Export/import desde ajustes (reutiliza la misma lógica)
  $('#settingsExportBtn').addEventListener('click', () => {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'one-backup-' + todayKey() + '.json';
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('#settingsImportBtn').addEventListener('click', () => { $('#settingsImportFileInput').click(); });
  $('#settingsImportFileInput').addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try { parsed = JSON.parse(reader.result); } catch {
        alert('Archivo no válido.'); return;
      }
      const ok = parsed && 'habits' in parsed && 'history' in parsed && 'onboardingDone' in parsed;
      if (!ok) { alert('Archivo no válido.'); return; }
      if (!confirm('Esto reemplazará todos tus datos actuales. ¿Continuar?')) return;
      state = Object.assign(defaultState(), parsed);
      saveState();
      routeFromBoot();
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // escuchar cambios del sistema (modo claro/oscuro automático)
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if ((localStorage.getItem(THEME_KEY) || 'system') === 'system') applyTheme('system');
  });

  // =========================================================
  // BOOT
  // =========================================================
  loadTheme();
  initSplash();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW falló:', e));
    });
  }
})();
