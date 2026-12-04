/* ============================================================================
 * TheGuru-ExamO v7.0 — Milestone 3: Pro Typing Govt Exam Suite & Analytics
 * ============================================================================
 * Open-Ended Plug-In Extension for `window.GuruTyping` (Zero core file edits!):
 *  1. 1-Click Indian Govt Exam Presets:
 *     SSC CGL/CHSL • DSSSB • Rajasthan LDC/High Court • CPCT • UPPCL
 *  2. Real Full Mistake vs Half Mistake Forensic Scorer + KDPH / Error % Verdict
 *  3. Interactive Weak-Key Keyboard Heatmap + Top 5 Weakest Keys Breakdown
 *  4. 1-Click "Practice My Weak Keys (60s Auto-Drill)" Synthesizer (EN + HI)
 *  5. Hindi Remington/Kruti Alt-Code Pro Cheat Sheet + Special-Character Drill
 *  6. Enriched Official Pro Certificate Breakdown via `onBuildCertExtra`
 */
(function () {
  'use strict';

  function getC() { return window.GuruCore; }
  function getOS() { return window.GuruOS; }
  function getData() { return window.GuruTypingData; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ==================== 1. AUTHENTIC INDIAN GOVT EXAM PRESETS ==================== */
  const GOVT_PRESETS = [
    {
      id: 'ssc_en',
      title: '🏛️ SSC CGL / CHSL',
      sub: '15m • 35 WPM • ≤5% Error',
      lang: 'en', layout: 'qwerty', level: 'exam', mode: 'exam',
      duration: 900, backspace: 'full', highlight: false, inputStyle: 'split',
      showKbd: false, targetWpm: 35, targetKdph: 8000, maxErrorPct: 5.0, minAcc: 95,
      ruleNote: 'SSC Standard: Full + 0.5×Half Mistakes; UR Error Limit ≤ 5% (OBC/EWS ≤ 7%).'
    },
    {
      id: 'dsssb_en',
      title: '🏫 DSSSB LDC / Clerk',
      sub: '10m • 35 WPM • 10500 KDPH',
      lang: 'en', layout: 'qwerty', level: 'exam', mode: 'exam',
      duration: 600, backspace: 'word', highlight: true, inputStyle: 'direct',
      showKbd: false, targetWpm: 35, targetKdph: 10500, maxErrorPct: 5.0, minAcc: 92,
      ruleNote: 'DSSSB Standard: 35 WPM Net (English) / 10,500 KDPH; current-word backspace.'
    },
    {
      id: 'raj_hc_hi',
      title: '⚖️ Raj. High Court / LDC (HI)',
      sub: '10m • 30 WPM • Remington',
      lang: 'hi', layout: 'remington', level: 'exam', mode: 'exam',
      duration: 600, backspace: 'disabled', highlight: false, inputStyle: 'split',
      showKbd: false, targetWpm: 30, targetKdph: 8000, maxErrorPct: 8.0, minAcc: 90,
      ruleNote: 'Rajasthan HC/LDC Hindi: Kruti/Remington style, Backspace locked, ≥30 WPM Net.'
    },
    {
      id: 'raj_hc_en',
      title: '⚖️ Raj. High Court / LDC (EN)',
      sub: '10m • 35 WPM • No BS',
      lang: 'en', layout: 'qwerty', level: 'exam', mode: 'exam',
      duration: 600, backspace: 'disabled', highlight: false, inputStyle: 'split',
      showKbd: false, targetWpm: 35, targetKdph: 10500, maxErrorPct: 8.0, minAcc: 90,
      ruleNote: 'Rajasthan HC/LDC English: Backspace locked, ≥35 WPM Net & ≥90% accuracy.'
    },
    {
      id: 'cpct_hi',
      title: '💻 CPCT MP Govt (HI)',
      sub: '15m • 20–30 WPM • 85%+',
      lang: 'hi', layout: 'remington', level: 'exam', mode: 'exam',
      duration: 900, backspace: 'full', highlight: true, inputStyle: 'direct',
      showKbd: false, targetWpm: 20, targetKdph: 6000, maxErrorPct: 12.0, minAcc: 85,
      ruleNote: 'CPCT Hindi Standard: 15 min, ≥20 WPM pass (≥30 WPM high merit), Remington/Inscript.'
    },
    {
      id: 'uppcl_hi',
      title: '⚡ UPPCL / UPSSSC (HI)',
      sub: '5m • 30 WPM • Kruti Style',
      lang: 'hi', layout: 'remington', level: 'exam', mode: 'exam',
      duration: 300, backspace: 'word', highlight: true, inputStyle: 'direct',
      showKbd: false, targetWpm: 30, targetKdph: 9000, maxErrorPct: 8.0, minAcc: 90,
      ruleNote: 'UPPCL Hindi: 5 min high-sprint accuracy test, ≥30 WPM Net in Remington/Kruti.'
    }
  ];

  /* ==================== 2. AUTHENTIC HINDI REMINGTON / KRUTI ALT-CODE TABLE ==================== */
  const HINDI_ALT_CODES = [
    { code: 'Alt + 0161', ch: 'ँ',  name: 'Chandrabindu', ex: 'चाँद, आँख' },
    { code: 'Alt + 0170', ch: '्र',  name: 'Paden Ra',     ex: 'क्रम, प्रथम' },
    { code: 'Alt + 0171', ch: '्र',  name: 'Rakar (Half)', ex: 'प्रकार, ग्राम' },
    { code: 'Alt + 0182', ch: 'ट्ट', name: 'Double Ta',    ex: 'छुट्टी, पट्टी' },
    { code: 'Alt + 0188', ch: 'द्य', name: 'Dya (Vidya)',  ex: 'विद्यालय, पद्य' },
    { code: 'Alt + 0189', ch: '(',  name: 'Open Bracket',  ex: '(दिनांक)' },
    { code: 'Alt + 0190', ch: ')',  name: 'Close Bracket', ex: '(धारा 151)' },
    { code: 'Alt + 0197', ch: 'ऊ',  name: 'Bada Oo',       ex: 'ऊर्जा, ऊपर' },
    { code: 'Alt + 0204', ch: 'द्ध', name: 'Ddha',         ex: 'शुद्ध, युद्ध' },
    { code: 'Alt + 0205', ch: 'ट्ट', name: 'Tta Conjunct', ex: 'लट्टू, खट्टा' },
    { code: 'Alt + 0206', ch: 'ट्ठ', name: 'Ttha',         ex: 'गट्ठर, चिट्ठी' },
    { code: 'Alt + 0207', ch: 'ड्ड', name: 'Dda',          ex: 'अड्डा, लड्डू' },
    { code: 'Alt + 0212', ch: 'क्क', name: 'Kka',          ex: 'पक्का, धक्का' },
    { code: 'Alt + 0213', ch: 'फ्र', name: 'Fra',          ex: 'फ्रांस, फ्रेम' },
    { code: 'Alt + 0216', ch: 'क्र', name: 'Kra',          ex: 'क्रम, चक्र' },
    { code: 'Alt + 0217', ch: 'प्र', name: 'Pra',          ex: 'प्रशासन, प्रश्न' },
    { code: 'Alt + 0218', ch: 'ह्न', name: 'Hna',          ex: 'चिह्न, मध्याह्न' },
    { code: 'Alt + 0221', ch: 'द्र', name: 'Dra',          ex: 'केन्द्र, समुद्र' },
    { code: 'Alt + 0222', ch: '‘',  name: 'Left Quote',    ex: '‘सत्य’' },
    { code: 'Alt + 0223', ch: '’',  name: 'Right Quote',   ex: '‘न्याय’' },
    { code: 'Alt + 0224', ch: 'क्त', name: 'Kta',          ex: 'शक्ति, भक्त' },
    { code: 'Alt + 0226', ch: 'रू',  name: 'Roo (Bada)',   ex: 'रूप, ज़रूरी' },
    { code: 'Alt + 0230', ch: 'द्द', name: 'Dda (Uddesh)', ex: 'उद्देश्य, गद्दा' },
    { code: 'Alt + 0231', ch: 'द्व', name: 'Dwa',          ex: 'द्वार, विद्वान' },
    { code: 'Alt + 0233', ch: 'ह्म', name: 'Hma',          ex: 'ब्रह्म, ब्राह्मण' },
    { code: 'Alt + 0241', ch: 'ह्र', name: 'Hra',          ex: 'ह्रस्व, ह्रास' },
    { code: 'Alt + 0248', ch: '?',  name: 'Question Mark', ex: 'कैसे?' },
    { code: 'Alt + 0150', ch: '—',  name: 'Em Dash',       ex: 'नियम — 2026' }
  ];

  const SPECIAL_CHAR_DRILL_HI = {
    id: 'PRO_HI_SPECIAL_ALT',
    language: 'hi',
    level: 'advanced',
    category: 'Alt-Code & संयुक्ताक्षर ड्रिल',
    title: 'हिन्दी स्पेशल कैरेक्टर व Alt-Code प्रो ड्रिल (द्य, द्ध, द्व, क्त, क्र, प्र, ह्न, रू)',
    text: 'विद्यालय के विद्वान विद्यार्थी ने शुद्ध बुद्धि और शक्ति के साथ अपने उद्देश्य को प्राप्त किया। प्रशासन द्वारा क्रमांक 41/26 (दिनांक 04/12/2026) के अंतर्गत ‘पक्का प्रमाण’ एवं चिह्न प्रस्तुत करने के निर्देश दिए गए। ऊर्जा, केन्द्र, समुद्र, चक्र, भक्त, युद्ध, द्वार, रूप, गद्दा, छुट्टी, चिट्ठी, फ्रांस, ह्रस्व — सभी विशेष संयुक्ताक्षरों का शुद्ध अभ्यास आपको सरकारी परीक्षा में 98% सटीकता दिलाता है।'
  };

  /* ==================== 3. FORENSIC FULL vs HALF MISTAKE SCORER ==================== */
  function stripPunct(w) {
    return String(w || '').replace(/^[.,;:!?"'()\[\]{}—–‘’“”।]+|[.,;:!?"'()\[\]{}—–‘’“”।]+$/g, '');
  }

  function stripDevanagariMatras(w) {
    return String(w || '').replace(/[\u0901-\u0903\u093C\u093E-\u094D\u0951-\u0954]/g, '');
  }

  function editDistance(a, b) {
    const x = Array.from(a || '');
    const y = Array.from(b || '');
    const m = x.length, n = y.length;
    if (Math.abs(m - n) > 2) return 3;
    const dp = new Array(n + 1);
    for (let j = 0; j <= n; j++) dp[j] = j;
    for (let i = 1; i <= m; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= n; j++) {
        const tmp = dp[j];
        dp[j] = x[i - 1] === y[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
        prev = tmp;
      }
    }
    return dp[n];
  }

  function analyzeGovtMistakes(diffList, language) {
    let fullOmission = 0;
    let fullSubstitution = 0;
    let halfCaps = 0;
    let halfPunct = 0;
    let halfMinor = 0;

    (diffList || []).forEach((d) => {
      if (d.ok) return;
      const exp = String(d.exp || '');
      const typ = String(d.typ || '');
      if (!typ) {
        fullOmission++;
        return;
      }
      // 1. Capitalization-only slip (English) -> Half Mistake
      if (language !== 'hi' && exp.toLowerCase() === typ.toLowerCase()) {
        halfCaps++;
        return;
      }
      // 2. Punctuation-only mismatch -> Half Mistake
      const ep = stripPunct(exp);
      const tp = stripPunct(typ);
      if (ep && tp && (ep === tp || (language !== 'hi' && ep.toLowerCase() === tp.toLowerCase()))) {
        halfPunct++;
        return;
      }
      // 3. Hindi matra-only single slip -> Half Mistake
      if (language === 'hi') {
        const ec = stripDevanagariMatras(ep);
        const tc = stripDevanagariMatras(tp);
        if (ec && ec === tc && editDistance(ep, tp) <= 1) {
          halfMinor++;
          return;
        }
      }
      // 4. Everything else (wrong word / spelling / multiple errors) -> Full Mistake
      fullSubstitution++;
    });

    const fullMistakes = fullOmission + fullSubstitution;
    const halfMistakes = halfCaps + halfPunct + halfMinor;
    const weightedMistakes = Number((fullMistakes + halfMistakes * 0.5).toFixed(1));
    const totalWords = Math.max(1, (diffList || []).length);
    const errorPct = Number(((weightedMistakes / totalWords) * 100).toFixed(2));

    return {
      fullMistakes,
      fullOmission,
      fullSubstitution,
      halfMistakes,
      halfCaps,
      halfPunct,
      halfMinor,
      weightedMistakes,
      errorPct,
      totalWords
    };
  }

  /* ==================== 4. SMART 1-CLICK WEAK-KEY RECOVERY DRILL SYNTHESIZER ==================== */
  const EN_DRILL_BANK = [
    'quick', 'wizard', 'focus', 'exact', 'judge', 'prism', 'power', 'spark', 'clear', 'brave',
    'zebra', 'light', 'grade', 'value', 'quest', 'draft', 'logic', 'skill', 'check', 'speed',
    'vital', 'query', 'quote', 'glyph', 'extra', 'mixed', 'pivot', 'rapid', 'zenith', 'sharp',
    'major', 'index', 'alpha', 'digit', 'fixed', 'level', 'frame', 'entry', 'valid', 'yield',
    'study', 'train', 'notes', 'board', 'track', 'score', 'clean', 'smart', 'world', 'voice',
    'paper', 'court', 'chief', 'right', 'wrong', 'shift', 'space', 'human', 'noble', 'youth'
  ];

  const HI_DRILL_BANK = [
    'अभ्यास', 'सटीकता', 'परीक्षा', 'कंप्यूटर', 'प्रशासन', 'न्यायालय', 'विद्यार्थी', 'संविधान',
    'सफलता', 'अनुशासन', 'परिश्रम', 'विकास', 'डिजिटल', 'पुस्तकालय', 'कार्यालय', 'समाचार',
    'राजस्थान', 'पर्यावरण', 'संरक्षण', 'विज्ञान', 'प्रौद्योगिकी', 'अर्थव्यवस्था', 'संतुलन', 'गुणवत्ता',
    'अधिकार', 'कर्तव्य', 'संस्कृति', 'इतिहास', 'भविष्य', 'संकल्प', 'उत्कृष्ट', 'नियमित'
  ];

  function extractWeakKeys(keyStats) {
    const entries = [];
    Object.keys(keyStats || {}).forEach((ch) => {
      const st = keyStats[ch];
      const total = (st.hits || 0) + (st.misses || 0);
      if (!total) return;
      const acc = Math.round(((st.hits || 0) / total) * 100);
      entries.push({ ch, hits: st.hits || 0, misses: st.misses || 0, total, acc });
    });
    // Sort by highest misses first, then lowest accuracy
    entries.sort((a, b) => (b.misses - a.misses) || (a.acc - b.acc));
    return entries;
  }

  function buildWeakKeyDrill(weakList, language) {
    const topWeak = weakList.filter((w) => w.misses > 0).slice(0, 5);
    const chars = topWeak.map((w) => w.ch);
    const bank = language === 'hi' ? HI_DRILL_BANK : EN_DRILL_BANK;

    const matchedWords = [];
    chars.forEach((ch) => {
      const low = ch.toLowerCase();
      bank.forEach((w) => {
        if (w.toLowerCase().includes(low)) matchedWords.push(w);
      });
    });

    const tokens = [];
    // Phase A: Focused rhythm clusters for the exact weak keys
    chars.forEach((ch) => {
      const cluster = language === 'hi' ? `${ch}${ch}क` : `${ch}${ch}${ch}`;
      tokens.push(cluster);
    });
    // Phase B: Natural words heavily enriched with the user's weak keys
    const pool = matchedWords.length >= 6 ? matchedWords : bank;
    for (let i = 0; i < 62; i++) {
      tokens.push(pool[i % pool.length]);
    }
    // Shuffle gently so fingers genuinely re-acquire motor pathways
    for (let i = tokens.length - 1; i > chars.length; i--) {
      const j = chars.length + Math.floor(Math.random() * (i - chars.length + 1));
      [tokens[i], tokens[j]] = [tokens[j], tokens[i]];
    }

    return {
      id: 'WEAK_DRILL_' + Date.now(),
      language: language || 'en',
      level: 'course',
      category: '🎯 AI Weak-Key Recovery',
      title: `🎯 Weak-Key Recovery Drill (${chars.join(' • ')})`,
      text: tokens.join(' ')
    };
  }

  /* ==================== 5. ALT-CODE CHEAT SHEET MODAL ==================== */
  function ensureAltCodeModal(typingApi) {
    if (document.getElementById('typ7pAltModal')) return;
    const bg = document.createElement('div');
    bg.id = 'typ7pAltModal';
    bg.className = 'hidden';
    bg.innerHTML = `
      <div class="typ7p-alt-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span id="typ7pAltBrand"></span>
            <h3 style="margin:0;font-size:1rem;">🇮🇳 Hindi Remington / Kruti Alt-Code Pro Guide</h3>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-emerald btn-sm" id="typ7pBtnSpecDrill">🎯 Practice Special Chars</button>
            <button type="button" class="btn btn-rose btn-sm" id="typ7pAltClose">✕ Close</button>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input class="inp" id="typ7pAltSearch" placeholder="Search code, character or word (e.g. 0188, द्य, क्र, प्र)..." style="flex:1;min-height:38px;">
          <span style="font-size:0.74rem;color:var(--text-2);font-weight:700;">Tap any card to copy character</span>
        </div>
        <div class="typ7p-alt-grid" id="typ7pAltGrid"></div>
      </div>
    `;
    document.body.appendChild(bg);

    const OS = getOS();
    if (OS && OS.createBrandPill) {
      document.getElementById('typ7pAltBrand').appendChild(OS.createBrandPill('ALT-CODES'));
    }

    const renderGrid = () => {
      const q = (document.getElementById('typ7pAltSearch').value || '').trim().toLowerCase();
      const filtered = HINDI_ALT_CODES.filter((it) =>
        !q || it.code.toLowerCase().includes(q) || it.name.toLowerCase().includes(q) || it.ch.includes(q) || it.ex.includes(q)
      );
      const grid = document.getElementById('typ7pAltGrid');
      grid.innerHTML = filtered.map((it, idx) => `
        <div class="typ7p-alt-tile" data-alt-ch="${esc(it.ch)}" title="Click to copy ${esc(it.ch)}">
          <div class="typ7p-alt-char">${esc(it.ch)}</div>
          <div class="typ7p-alt-info">
            <span>${esc(it.code)}</span>
            <small>${esc(it.name)} • ${esc(it.ex)}</small>
          </div>
        </div>
      `).join('');
      grid.querySelectorAll('[data-alt-ch]').forEach((tile) => {
        tile.onclick = () => {
          const ch = tile.getAttribute('data-alt-ch');
          if (OS && OS.Templates) OS.Templates.copyText(ch, `Copied "${ch}"!`);
        };
      });
    };

    document.getElementById('typ7pAltSearch').oninput = renderGrid;
    document.getElementById('typ7pAltClose').onclick = () => bg.classList.add('hidden');
    bg.addEventListener('click', (e) => { if (e.target === bg) bg.classList.add('hidden'); });
    document.getElementById('typ7pBtnSpecDrill').onclick = () => {
      bg.classList.add('hidden');
      typingApi.selectedLang = 'hi';
      typingApi.selectedLevel = 'advanced';
      typingApi.launchPassage(SPECIAL_CHAR_DRILL_HI);
    };
    renderGrid();
  }

  function openAltCodeModal(typingApi) {
    ensureAltCodeModal(typingApi);
    const modal = document.getElementById('typ7pAltModal');
    const ov = document.getElementById('typ7Overlay');
    if (ov && document.fullscreenElement === ov) ov.appendChild(modal);
    modal.classList.remove('hidden');
  }

  /* ==================== 6. HEATMAP RENDERER FOR RESULT SCORECARD ==================== */
  function buildHeatmapKeyboardHtml(keyStats, layout) {
    const D = getData();
    if (!D || !D.KEYBOARD_ROWS) return '';
    const map = layout === 'inscript' ? D.INSCRIPT_MAP : (layout === 'remington' ? D.REMINGTON_MAP : null);

    // Aggregate case-insensitive base key stats for keyboard display
    const byBase = Object.create(null);
    Object.keys(keyStats || {}).forEach((ch) => {
      const st = keyStats[ch];
      let base = ch.toLowerCase();
      if (map) {
        const found = Object.keys(map).find((k) => (map[k] === '__SHORT_I__' ? 'ि' : map[k]) === ch);
        if (found) base = found.toLowerCase();
      }
      const b = byBase[base] || (byBase[base] = { hits: 0, misses: 0 });
      b.hits += (st.hits || 0);
      b.misses += (st.misses || 0);
    });

    return `<div class="typ7p-hm-kbd">` + D.KEYBOARD_ROWS.map((row) => `
      <div class="typ7p-hm-row">
        ${row.map((k) => {
          const st = byBase[k];
          const tot = st ? (st.hits + st.misses) : 0;
          const acc = tot ? Math.round((st.hits / tot) * 100) : null;
          const cls = acc === null ? '' : (acc >= 95 ? ' hm-good' : (acc >= 80 ? ' hm-mid' : ' hm-bad'));
          const hiLabel = map && map[k] ? (map[k] === '__SHORT_I__' ? 'ि' : map[k]) : '';
          return `<div class="typ7p-hm-key${cls}" title="${tot ? `${k.toUpperCase()}: ${acc}% (${st.hits}✓ / ${st.misses}✕)` : 'Not pressed'}">
            <span>${esc(hiLabel || k.toUpperCase())}</span>
            <span class="hm-pct">${acc !== null ? acc + '%' : '·'}</span>
          </div>`;
        }).join('')}
      </div>
    `).join('') + `</div>`;
  }

  /* ==================== 7. REGISTER PRO EXTENSION INTO GURUTYPING ==================== */
  const TypingProExt = {
    id: 'v70-typing-pro',
    activePreset: null,

    applyPreset(typingApi, preset) {
      this.activePreset = preset;
      typingApi.activePresetId = preset ? preset.id : 'custom';
      if (!preset) return;

      // Sync Lobby UI cleanly to official exam rules
      typingApi.selectedLang = preset.lang;
      typingApi.selectedLevel = preset.level;
      typingApi.selectedMode = preset.mode;
      typingApi.selectedDuration = preset.duration;

      const langBtns = document.querySelectorAll('#typ7LangRow [data-tlang]');
      langBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tlang') === preset.lang));
      typingApi.refreshLayoutOptions();

      const laySel = document.getElementById('typ7LayoutSel');
      if (laySel) { laySel.value = preset.layout; typingApi.selectedLayout = preset.layout; }

      const lvlBtns = document.querySelectorAll('#typ7LevelRow [data-tlevel]');
      lvlBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tlevel') === preset.level));

      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
      setVal('typ7ModeSel', preset.mode);
      setVal('typ7DurSel', preset.duration);
      setVal('typ7BsSel', preset.backspace);
      setVal('typ7StyleSel', preset.inputStyle);
      typingApi.cfg.inputStyle = preset.inputStyle;

      const chkHl = document.getElementById('typ7ChkHl');
      if (chkHl) chkHl.checked = !!preset.highlight;
      const chkKbd = document.getElementById('typ7ChkKbd');
      if (chkKbd) chkKbd.checked = !!preset.showKbd;

      typingApi.renderPassageList();

      const noteEl = document.getElementById('typ7pPresetRuleNote');
      if (noteEl) noteEl.textContent = `🏛️ Active Standard: ${preset.ruleNote}`;

      const C = getC();
      if (C && C.toast) C.toast(`Applied ${preset.title} official exam rules!`, 'ok', 2000);
    },

    onMountOverlay(typingApi) {
      const lobbySlot = document.getElementById('typ7ExtLobbySlot');
      if (lobbySlot && !document.getElementById('typ7pPresetCard')) {
        lobbySlot.innerHTML = `
          <div class="typ7p-preset-card" id="typ7pPresetCard">
            <div class="typ7p-preset-hdr">
              <div>
                <strong style="font-size:0.94rem;">🏛️ 1-Click Indian Govt. Exam Presets</strong>
                <div id="typ7pPresetRuleNote" style="font-size:0.75rem;color:var(--text-2);font-weight:700;">Select any official exam to auto-lock timer, backspace, layout &amp; Full/Half Mistake rules</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-purple btn-sm" id="typ7pBtnOpenAltLobby">🇮🇳 Hindi Alt-Code Guide</button>
                <button type="button" class="btn btn-ghost btn-sm" id="typ7pBtnResetPreset">↺ Custom Mode</button>
              </div>
            </div>
            <div class="typ7p-preset-grid" id="typ7pPresetGrid">
              ${GOVT_PRESETS.map((pr) => `
                <button type="button" class="typ7p-preset-btn" data-prid="${esc(pr.id)}">
                  <strong>${esc(pr.title)}</strong>
                  <span>${esc(pr.sub)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;

        const grid = document.getElementById('typ7pPresetGrid');
        grid.querySelectorAll('[data-prid]').forEach((btn) => {
          btn.onclick = () => {
            const pr = GOVT_PRESETS.find((x) => x.id === btn.getAttribute('data-prid'));
            grid.querySelectorAll('.typ7p-preset-btn').forEach((x) => x.classList.toggle('active', x === btn));
            this.applyPreset(typingApi, pr);
          };
        });
        document.getElementById('typ7pBtnResetPreset').onclick = () => {
          this.activePreset = null;
          typingApi.activePresetId = 'custom';
          grid.querySelectorAll('.typ7p-preset-btn').forEach((x) => x.classList.remove('active'));
          document.getElementById('typ7pPresetRuleNote').textContent = 'Custom Practice Mode — full freedom on all controls.';
        };
        document.getElementById('typ7pBtnOpenAltLobby').onclick = () => openAltCodeModal(typingApi);
      }

      // Mount Live Arena Pro Telemetry Strip
      const arenaSlot = document.getElementById('typ7ExtArenaSlot');
      if (arenaSlot && !document.getElementById('typ7pArenaStrip')) {
        arenaSlot.innerHTML = `
          <div class="typ7p-arena-strip" id="typ7pArenaStrip">
            <div class="typ7p-strip-pills">
              <span class="typ7p-pill" id="typ7pLivePreset">🎯 Custom Studio</span>
              <span class="typ7p-pill is-teal" id="typ7pLiveKdph">⌨️ 0 KDPH</span>
              <span class="typ7p-pill is-amber" id="typ7pLiveKeys">Keys: 0</span>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="typ7pBtnAltArena" style="color:#bae6fd;border-color:rgba(125,211,252,0.35);background:transparent;">🇮🇳 Alt-Code Cheat Sheet</button>
          </div>
        `;
        document.getElementById('typ7pBtnAltArena').onclick = () => openAltCodeModal(typingApi);
      }
    },

    onArenaStart(typingApi, run) {
      const pEl = document.getElementById('typ7pLivePreset');
      if (pEl) {
        pEl.textContent = this.activePreset
          ? `${this.activePreset.title} (Target ${this.activePreset.targetWpm} WPM)`
          : `🎯 ${run.mode.toUpperCase()} • Target ${run.language === 'hi' ? typingApi.cfg.passWpmHi : typingApi.cfg.passWpmEn} WPM`;
      }
      const kEl = document.getElementById('typ7pLiveKdph');
      if (kEl) kEl.textContent = '⌨️ 0 KDPH';
      const cEl = document.getElementById('typ7pLiveKeys');
      if (cEl) cEl.textContent = 'Keys: 0';
    },

    onHudTick(typingApi, info) {
      if (!info || !info.metrics) return;
      const kEl = document.getElementById('typ7pLiveKdph');
      if (kEl) kEl.textContent = `⌨️ ${info.metrics.kph || 0} KDPH`;
      const cEl = document.getElementById('typ7pLiveKeys');
      if (cEl && typingApi.run) cEl.textContent = `Keys: ${typingApi.run.keystrokes || 0}`;
    },

    onScoreAttempt(typingApi, att) {
      const breakdown = analyzeGovtMistakes(att.diffSnapshot || [], att.language);
      const mins = Math.max((att.durationSecs || 1) / 60, 1 / 60);
      const officialNetWpm = Math.max(0, Math.round(att.grossWpm - (breakdown.weightedMistakes / mins)));
      const preset = this.activePreset;

      att.govtBreakdown = breakdown;
      att.officialNetWpm = officialNetWpm;
      att.presetTitle = preset ? preset.title : 'Custom Standard';

      if (preset) {
        att.netWpm = officialNetWpm;
        att.passed = (officialNetWpm >= preset.targetWpm && breakdown.errorPct <= preset.maxErrorPct && att.accuracy >= preset.minAcc);
      }
      return att;
    },

    onRenderResult(typingApi, att) {
      const slot = document.getElementById('typ7ExtResultSlot');
      if (!slot) return;
      const b = att.govtBreakdown || analyzeGovtMistakes(att.diffSnapshot || [], att.language);
      const preset = this.activePreset;
      const weakList = extractWeakKeys(att.keyStats || {});
      const topWeak = weakList.filter((w) => w.misses > 0).slice(0, 5);

      if (preset) {
        const badge = document.getElementById('typ7ResBadge');
        if (badge) {
          badge.textContent = att.passed
            ? `✅ ${preset.title} QUALIFIED (${att.netWpm} WPM • ${b.errorPct}% Error ≤ ${preset.maxErrorPct}%)`
            : `❌ ${preset.title} NOT QUALIFIED (Need ≥${preset.targetWpm} WPM & ≤${preset.maxErrorPct}% Error)`;
          badge.className = att.passed ? 'p2-badge p2-badge-free' : 'p2-badge p2-badge-lock';
        }
      }

      slot.innerHTML = `
        <!-- 1. Official Full vs Half Mistake Forensic Breakdown -->
        <div class="typ7p-res-section">
          <h4>
            <span>🏛️ Forensic Exam Evaluation — Full vs Half Mistakes (${esc(att.presetTitle || 'Standard')})</span>
            <span class="p2-badge ${b.errorPct <= 5 ? 'p2-badge-free' : 'p2-badge-lock'}">Error Rate: ${b.errorPct}%</span>
          </h4>
          <div class="typ7p-err-grid">
            <div class="typ7p-err-box is-full"><span>Full Mistakes (1.0)</span><strong>${b.fullMistakes}</strong></div>
            <div class="typ7p-err-box is-half"><span>Half Mistakes (0.5)</span><strong>${b.halfMistakes}</strong></div>
            <div class="typ7p-err-box"><span>Weighted Total</span><strong>${b.weightedMistakes}</strong></div>
            <div class="typ7p-err-box"><span>Omissions / Subs</span><strong>${b.fullOmission} / ${b.fullSubstitution}</strong></div>
            <div class="typ7p-err-box"><span>Caps / Punct / Matra</span><strong>${b.halfCaps} / ${b.halfPunct} / ${b.halfMinor}</strong></div>
            <div class="typ7p-err-box is-ok"><span>Official Net WPM</span><strong>${att.officialNetWpm != null ? att.officialNetWpm : att.netWpm}</strong></div>
          </div>
        </div>

        <!-- 2. Interactive Weak-Key Keyboard Heatmap + 1-Click Auto Recovery Drill -->
        <div class="typ7p-res-section">
          <h4>
            <span>🔥 Weak-Key Accuracy Heatmap &amp; Smart Recovery Coach</span>
            ${topWeak.length
              ? `<button type="button" class="btn btn-3d btn-sm" id="typ7pBtnWeakDrill">🎯 Practice My Weak Keys (60s Drill)</button>`
              : `<span class="p2-badge p2-badge-free">🌟 Zero Weak Keys — Flawless Accuracy!</span>`}
          </h4>
          ${topWeak.length ? `
            <div class="typ7p-weak-chips">
              ${topWeak.map((w) => `<span class="typ7p-weak-chip">Key “${esc(w.ch)}” — ${w.acc}% (${w.misses} miss)</span>`).join('')}
            </div>
          ` : ''}
          ${buildHeatmapKeyboardHtml(att.keyStats || {}, att.layout)}
        </div>
      `;

      const drillBtn = document.getElementById('typ7pBtnWeakDrill');
      if (drillBtn && topWeak.length) {
        drillBtn.onclick = () => {
          const drillPassage = buildWeakKeyDrill(weakList, att.language);
          const durSel = document.getElementById('typ7DurSel');
          if (durSel) durSel.value = '60';
          const modeSel = document.getElementById('typ7ModeSel');
          if (modeSel) modeSel.value = 'practice';
          const kbdChk = document.getElementById('typ7ChkKbd');
          if (kbdChk) kbdChk.checked = true;
          this.activePreset = null;
          typingApi.launchPassage(drillPassage);
        };
      }
    },

    onBuildCertExtra(typingApi, ctx) {
      if (!ctx || !ctx.attempt || !ctx.attempt.govtBreakdown) return ctx;
      const b = ctx.attempt.govtBreakdown;
      const weak = extractWeakKeys(ctx.attempt.keyStats || {}).filter((w) => w.misses > 0).slice(0, 5);
      ctx.html = `
        <table>
          <tr><th>EXAM STANDARD</th><th>FULL MISTAKES</th><th>HALF MISTAKES</th><th>WEIGHTED</th><th>ERROR %</th><th>VERDICT</th></tr>
          <tr>
            <td><b>${esc(ctx.attempt.presetTitle || 'Standard')}</b></td>
            <td>${b.fullMistakes}</td>
            <td>${b.halfMistakes}</td>
            <td><b>${b.weightedMistakes}</b></td>
            <td><b>${b.errorPct}%</b></td>
            <td><b>${ctx.attempt.passed ? 'QUALIFIED' : 'COMPLETED'}</b></td>
          </tr>
        </table>
        ${weak.length ? `<p style="font-size:12px;color:#475569;"><b>Focus Keys to Improve:</b> ${weak.map((w) => `${esc(w.ch)} (${w.acc}%)`).join(' &bull; ')}</p>` : ''}
      `;
      return ctx;
    }
  };

  function attachProExtension() {
    if (window.GuruTyping && typeof window.GuruTyping.registerExtension === 'function') {
      window.GuruTyping.registerExtension(TypingProExt);
      window.GuruTypingPro = { version: '7.0.0', GOVT_PRESETS, HINDI_ALT_CODES, analyzeGovtMistakes, buildWeakKeyDrill };
    } else {
      setTimeout(attachProExtension, 60);
    }
  }
  attachProExtension();
})();
