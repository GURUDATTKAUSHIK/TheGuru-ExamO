/* ============================================================================
 * TheGuru-ExamO v7.0 — Milestone 2: Flagship Pro Typing Studio Engine (Part 1)
 * ============================================================================
 *  1. MS Word Smooth Floating Glide Caret (GPU translate3d, solid-on-type)
 *  2. 30-52px Giant 3-Line Auto-Centering Teleprompter (Devanagari-safe spacing)
 *  3. O(1) Character-by-Character Live Coloring (<0.15ms/keystroke — 0ms lag!)
 *  4. 10-Finger Color-Coded Keyboard + Live Dual-Hand SVG Finger Highlighter
 *  5. Structured EN & HI Courses (Home/Top/Bottom Row, Shift, Numbers, Code,
 *     Matra, Half-Letters, Sanyuktakshar) + Easy/Exam/Advanced/Custom Passages
 *  6. Offline WebAudio Mechanical Keyboard Sound Engine (Thock / Click / Mute)
 *  7. Isolated IndexedDB (`TheGuruTypingDB_v2`) + Per-Key Telemetry + Auto-Sync
 *  8. Open-Ended Extension Contract (`GuruTyping.registerExtension`) for Milestone 3
 */
(function () {
  'use strict';

  const TYP_VERSION = '7.0.0';
  const DB_NAME = 'TheGuruTypingDB_v2';
  const DB_VER = 1;

  const DEFAULT_TYP_CFG = {
    enabled: true,
    allowPracticeMode: true,
    allowCustomPassage: true,
    defaultBackspace: 'full', // full | word | disabled
    defaultHighlight: true,
    showLiveWpmInExam: true,
    showKeyboardHelper: true,
    inputStyle: 'direct', // direct (MS Word Teleprompter) | split (Classic Exam Box)
    soundMode: 'thock', // thock | click | mute
    wpmFormula: 'standard', // standard | ssc
    passWpmEn: 35,
    passWpmHi: 30,
    passAccuracy: 90,
    generateDrivePdf: true,
    fontSizePx: window.innerWidth <= 720 ? 24 : 32
  };

  function getC() { return window.GuruCore; }
  function getP2() { return window.GuruPhase2; }
  function getOS() { return window.GuruOS; }
  function getV() { return window.GuruV62; }
  function getData() { return window.GuruTypingData; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toCaps(s) { return String(s || '').trim().toUpperCase(); }

  function makeBrandPill(tag) {
    const OS = getOS();
    if (OS && OS.createBrandPill) return OS.createBrandPill(tag);
    const V = getV();
    if (V && V.BrandGuard && V.BrandGuard.createBrandPill) return V.BrandGuard.createBrandPill(tag);
    const sp = document.createElement('span');
    sp.className = 'guru-perm-brand';
    sp.innerHTML = '<span class="guru-perm-brand-txt">TheGuru-ExamO</span>';
    return sp;
  }

  /* ==================== 1. ISOLATED INDEXEDDB (TheGuruTypingDB_v2) ==================== */
  const TypingDB = {
    _db: null,
    open() {
      if (this._db) return Promise.resolve(this._db);
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('passages')) db.createObjectStore('passages', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('attempts')) db.createObjectStore('attempts', { keyPath: 'attemptId' });
          if (!db.objectStoreNames.contains('sync_queue')) db.createObjectStore('sync_queue', { keyPath: 'attemptId' });
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
        };
        req.onsuccess = () => { this._db = req.result; resolve(this._db); };
        req.onerror = () => reject(req.error);
      });
    },
    async getAll(store) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction(store, 'readonly');
        const r = tx.objectStore(store).getAll();
        r.onsuccess = () => res(r.result || []);
        r.onerror = () => rej(r.error);
      });
    },
    async put(store, obj) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(obj);
        tx.oncomplete = () => res(true);
        tx.onerror = () => rej(tx.error);
      });
    },
    async del(store, key) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => rej(tx.error);
      });
    },
    async getMeta(key) {
      const db = await this.open();
      return new Promise((res) => {
        const tx = db.transaction('meta', 'readonly');
        const r = tx.objectStore('meta').get(key);
        r.onsuccess = () => res(r.result ? r.result.val : null);
        r.onerror = () => res(null);
      });
    },
    async setMeta(key, val) {
      return this.put('meta', { key, val });
    }
  };

  /* ==================== 2. ZERO-LATENCY WEBAUDIO MECHANICAL SOUND ENGINE ==================== */
  const SoundEngine = {
    _ctx: null,
    ensureCtx() {
      if (this._ctx) {
        if (this._ctx.state === 'suspended') this._ctx.resume().catch(() => {});
        return this._ctx;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { this._ctx = new AC(); } catch (_) { return null; }
      return this._ctx;
    },
    play(kind, mode) {
      if (!mode || mode === 'mute') return;
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (kind === 'err') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(165, now);
          osc.frequency.exponentialRampToValueAtTime(110, now + 0.055);
          gain.gain.setValueAtTime(0.055, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.start(now);
          osc.stop(now + 0.065);
          return;
        }
        if (kind === 'space') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(mode === 'thock' ? 240 : 520, now);
          osc.frequency.exponentialRampToValueAtTime(120, now + 0.04);
          gain.gain.setValueAtTime(0.06, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
          osc.start(now);
          osc.stop(now + 0.05);
          return;
        }
        // Tactile keystroke thock / crisp click
        osc.type = mode === 'thock' ? 'triangle' : 'sine';
        const f0 = mode === 'thock' ? (320 + Math.random() * 55) : (780 + Math.random() * 90);
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(mode === 'thock' ? 115 : 260, now + 0.028);
        gain.gain.setValueAtTime(mode === 'thock' ? 0.055 : 0.038, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
        osc.start(now);
        osc.stop(now + 0.035);
      } catch (_) {}
    }
  };

  /* ==================== 3. INLINE 10-FINGER DUAL-HAND SVG DIAGRAM ==================== */
  function buildHandsSvgHtml() {
    return `
      <svg class="typ7-hands-svg" viewBox="0 0 280 120" aria-hidden="true">
        <!-- LEFT HAND -->
        <g transform="translate(8,8)">
          <rect class="typ7-finger-seg" data-hand-f="LP" x="8"  y="30" width="16" height="44" rx="8"/>
          <rect class="typ7-finger-seg" data-hand-f="LR" x="28" y="16" width="17" height="56" rx="8"/>
          <rect class="typ7-finger-seg" data-hand-f="LM" x="49" y="10" width="17" height="62" rx="8"/>
          <rect class="typ7-finger-seg" data-hand-f="LI" x="70" y="18" width="17" height="54" rx="8"/>
          <rect class="typ7-finger-seg" data-hand-f="LT" x="92" y="54" width="26" height="16" rx="8" transform="rotate(20 92 54)"/>
          <rect x="14" y="68" width="74" height="34" rx="14" fill="rgba(148,163,184,0.14)" stroke="rgba(148,163,184,0.32)"/>
          <text x="51" y="90" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="800">LEFT</text>
        </g>
        <!-- RIGHT HAND -->
        <g transform="translate(148,8)">
          <rect class="typ7-finger-seg" data-hand-f="RT" x="4"  y="58" width="26" height="16" rx="8" transform="rotate(-20 30 58)"/>
          <rect class="typ7-finger-seg" data-hand-f="RI" x="35" y="18" width="17" height="54" rx="8"/>
          <rect class="typ7-finger-seg" data-hand-f="RM" x="56" y="10" width="17" height="62" rx="8"/>
          <rect class="typ7-finger-seg" data-hand-f="RR" x="77" y="16" width="17" height="56" rx="8"/>
          <rect class="typ7-finger-seg" data-hand-f="RP" x="98" y="30" width="16" height="44" rx="8"/>
          <rect x="34" y="68" width="74" height="34" rx="14" fill="rgba(148,163,184,0.14)" stroke="rgba(148,163,184,0.32)"/>
          <text x="71" y="90" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="800">RIGHT</text>
        </g>
      </svg>
      <div class="typ7-finger-badge" id="typ7FingerBadge">Place fingers on ASDF • JKL;</div>
    `;
  }

  /* ==================== 4. MAIN PRO TYPING ENGINE (v7.0) ==================== */
  const GuruTyping = {
    version: TYP_VERSION,
    cfg: Object.assign({}, DEFAULT_TYP_CFG),
    extensions: [],
    cloudPassages: [],
    localPassages: [],
    attempts: [],
    syncQueue: [],
    selectedLang: 'en',
    selectedLayout: 'qwerty',
    selectedLevel: 'course', // course | easy | exam | advanced
    selectedMode: 'practice', // practice | exam
    selectedDuration: 300,
    selectedPassageId: 'COURSE_EN_HOME',
    candidate: { name: '', rollNo: '' },
    activePresetId: 'custom',

    // Live active run state
    run: null,
    _rafId: 0,
    _caretRaf: 0,
    _caretIdleTimer: 0,
    _lastHudPaint: 0,

    /* ---------- OPEN-ENDED EXTENSION API (FOR MILESTONE 3 & FUTURE ADD-ONS) ---------- */
    registerExtension(ext) {
      if (!ext || !ext.id) return;
      if (this.extensions.some((x) => x.id === ext.id)) return;
      this.extensions.push(ext);
      if (document.getElementById('typ7Overlay') && typeof ext.onMountOverlay === 'function') {
        try { ext.onMountOverlay(this); } catch (e) { console.warn('[TypingExt]', ext.id, e); }
      }
    },

    invokeExt(hookName, arg) {
      let out = arg;
      for (let i = 0; i < this.extensions.length; i++) {
        const fn = this.extensions[i][hookName];
        if (typeof fn === 'function') {
          try {
            const res = fn.call(this.extensions[i], this, out);
            if (res !== undefined) out = res;
          } catch (e) {
            console.warn('[TypingExt]', hookName, e);
          }
        }
      }
      return out;
    },

    async initData() {
      try {
        const savedCfg = await TypingDB.getMeta('typing_cfg_v7');
        if (savedCfg && typeof savedCfg === 'object') this.cfg = Object.assign({}, DEFAULT_TYP_CFG, savedCfg);
        this.localPassages = await TypingDB.getAll('passages');
        this.attempts = (await TypingDB.getAll('attempts')).sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
        this.syncQueue = await TypingDB.getAll('sync_queue');
      } catch (_) {}
      this.pullCloudPassagesSilent();
      this.flushSyncQueue(true);
    },

    getAllPassages() {
      const D = getData();
      const byId = Object.create(null);
      ((D && D.ALL_BUILTIN) || []).forEach((p) => { byId[p.id] = p; });
      (this.localPassages || []).forEach((p) => { if (p && p.id) byId[p.id] = p; });
      (this.cloudPassages || []).forEach((p) => { if (p && p.id) byId[p.id] = p; });
      return Object.values(byId);
    },

    async pullCloudPassagesSilent() {
      const C = getC();
      if (!C || !C.AppState || !C.AppState.bridgeUrl || !navigator.onLine) return;
      try {
        const r = await C.Cloud.call('listTypingPassages', {});
        if (r && r.ok && Array.isArray(r.passages)) {
          this.cloudPassages = r.passages;
          for (const p of r.passages) await TypingDB.put('passages', p);
          this.localPassages = await TypingDB.getAll('passages');
          if (document.getElementById('typ7LobbyPane') && !document.getElementById('typ7LobbyPane').classList.contains('hidden')) {
            this.renderPassageList();
          }
          renderAdminTypingPassages();
        }
      } catch (_) {}
    },

    /* ==================== OVERLAY DOM ==================== */
    ensureOverlay() {
      if (document.getElementById('typ7Overlay')) return;
      const ov = document.createElement('div');
      ov.id = 'typ7Overlay';
      ov.className = 'hidden';
      ov.innerHTML = `
        <header class="typ7-hdr">
          <div class="typ7-hdr-left">
            <span id="typ7BrandSlot"></span>
            <span style="font-weight:800;font-size:0.84rem;opacity:0.84;">⌨️ Pro Typing Studio v${TYP_VERSION}</span>
          </div>
          <div class="typ7-hdr-right">
            <button type="button" class="typ7-sync-pill" id="typ7SyncPill" title="Sync offline typing results">🟢 Offline-Ready</button>
            <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnSound" title="Mechanical Keyboard Sound">🔊 Thock</button>
            <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnFs" title="Toggle Fullscreen Focus">⛶ Fullscreen</button>
            <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnHist">📜 History (<span id="typ7HistCnt">0</span>)</button>
            <button type="button" class="btn btn-rose btn-sm" id="typ7BtnExit">✕ Exit Typing</button>
          </div>
        </header>

        <div class="typ7-body">
          <div class="typ7-container">

            <!-- 1. LOBBY / SETUP -->
            <div id="typ7LobbyPane" class="typ7-pane">
              <div class="typ7-hero">
                <div>
                  <div class="hero-badge" style="background:rgba(56,189,248,0.18);color:#bae6fd;margin-bottom:6px;">⚡ MS-WORD SMOOTH GLIDE CARET • 30–52PX GIANT TELEPROMPTER • 10-FINGER TUTOR</div>
                  <h2>TheGuru-ExamO Flagship Pro Typing Studio</h2>
                  <p>Character Tutor, Matra &amp; Sanyuktakshar Drills, 10-Finger Visual Hand Guide, English QWERTY &amp; Hindi (Remington GAIL • Mangal Inscript • OS IME), Mechanical Sound &amp; Offline Auto-Sync.</p>
                </div>
                <button type="button" class="p2-cand-pill" id="typ7CandBtn">
                  <span>👤</span><span id="typ7CandLbl">SET NAME (CAPS)</span><span>✏️</span>
                </button>
              </div>

              <!-- Extension Slot for Milestone 3 Govt Exam Presets & Alt-Code -->
              <div id="typ7ExtLobbySlot"></div>

              <div class="typ7-card">
                <h3>1. Language, Keyboard Layout &amp; Training Track</h3>
                <div class="form-grid">
                  <div class="field">
                    <label>Typing Language</label>
                    <div class="typ7-seg-row" id="typ7LangRow">
                      <button type="button" class="typ7-seg-btn active" data-tlang="en">🇬🇧 English</button>
                      <button type="button" class="typ7-seg-btn" data-tlang="hi">🇮🇳 हिन्दी (Hindi)</button>
                    </div>
                  </div>
                  <div class="field">
                    <label>Keyboard Layout</label>
                    <select class="sel" id="typ7LayoutSel">
                      <option value="qwerty">🇬🇧 English Standard QWERTY</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Course / Difficulty Track</label>
                    <div class="typ7-seg-row" id="typ7LevelRow">
                      <button type="button" class="typ7-seg-btn active" data-tlevel="course">🎯 Character Tutor</button>
                      <button type="button" class="typ7-seg-btn" data-tlevel="easy">🌱 Easy</button>
                      <button type="button" class="typ7-seg-btn" data-tlevel="exam">🏛️ Exam</button>
                      <button type="button" class="typ7-seg-btn" data-tlevel="advanced">🔥 Advanced</button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="typ7-card">
                <h3>2. Pro Arena Rules, Giant Font &amp; Ergonomics</h3>
                <div class="form-grid">
                  <div class="field">
                    <label>Session Mode</label>
                    <select class="sel" id="typ7ModeSel">
                      <option value="practice">📖 Guided Practice (10-Finger Hand + Keyboard)</option>
                      <option value="exam">🏛️ Official Exam Mode (Strict Rules + Cloud Sync)</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Duration</label>
                    <select class="sel" id="typ7DurSel">
                      <option value="60">1 Minute (Quick Sprint)</option>
                      <option value="120">2 Minutes</option>
                      <option value="300" selected>5 Minutes (Standard)</option>
                      <option value="600">10 Minutes (SSC / LDC / Court)</option>
                      <option value="900">15 Minutes (Full Exam)</option>
                      <option value="0">Untimed (Complete Full Lesson)</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Backspace Policy</label>
                    <select class="sel" id="typ7BsSel">
                      <option value="full">Full Backspace Allowed</option>
                      <option value="word">Current Word Only</option>
                      <option value="disabled">Strict Exam — Backspace Disabled</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Typing Interface Style</label>
                    <select class="sel" id="typ7StyleSel">
                      <option value="direct">✨ MS Word Direct Teleprompter (Smooth Caret)</option>
                      <option value="split">🏛️ Classic Exam-Hall Split Box</option>
                    </select>
                  </div>
                </div>
                <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-size:0.82rem;font-weight:800;align-items:center;">
                  <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="typ7ChkHl" checked> Word Highlight</label>
                  <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="typ7ChkKbd" checked> 10-Finger Hand &amp; Keyboard Guide</label>
                  <span style="margin-left:auto;color:var(--text-2);">Default Font: <b id="typ7LobbyFsVal">32px</b></span>
                </div>
              </div>

              <div class="typ7-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                  <h3 style="margin:0;">3. Select Lesson or Passage (<span id="typ7PassCnt">0</span>)</h3>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnCustomToggle">✍️ Custom Text</button>
                    <button type="button" class="btn btn-3d" id="typ7BtnStartNow">🚀 Start Typing Studio</button>
                  </div>
                </div>
                <div id="typ7CustomWrap" class="hidden" style="margin-bottom:10px;">
                  <textarea class="inp" id="typ7CustomTxt" rows="3" placeholder="Paste any custom English or Hindi text here for instant giant-font practice..."></textarea>
                </div>
                <div class="typ7-passage-grid" id="typ7PassageGrid"></div>
              </div>
            </div>

            <!-- 2. ACTIVE PRO TYPING ARENA (3-LINE GIANT TELEPROMPTER + MS WORD CARET) -->
            <div id="typ7ArenaPane" class="typ7-pane hidden">
              <div class="typ7-arena-bar">
                <div>
                  <strong id="typ7ArenaTitle" style="font-size:1.02rem;">Lesson Title</strong>
                  <div id="typ7ArenaMeta" style="font-size:0.76rem;color:var(--text-2);font-weight:700;"></div>
                </div>
                <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
                  <div class="typ7-font-ctrl" title="Adjust Giant Typist Font Size (22px - 52px)">
                    <span>A-</span>
                    <input type="range" id="typ7RngFont" min="22" max="52" step="2" value="32">
                    <span>A+</span>
                    <span id="typ7LblFont" style="min-width:34px;text-align:right;color:#0ea5e9;">32px</span>
                  </div>
                  <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnToggleTutor">🖐️ Hand Guide</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnRestart">↺ Restart</button>
                  <button type="button" class="btn btn-emerald btn-sm" id="typ7BtnFinish">✅ Finish</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnBackLobby">← Lobby</button>
                </div>
              </div>

              <div class="typ7-hud" id="typ7HudGrid">
                <div class="typ7-stat is-timer" id="typ7TimerBox">
                  <div class="typ7-stat-lbl">⏱️ Time Left</div>
                  <div class="typ7-stat-val" id="typ7HudTime">05:00</div>
                </div>
                <div class="typ7-stat">
                  <div class="typ7-stat-lbl">⚡ Net WPM</div>
                  <div class="typ7-stat-val" id="typ7HudNet">0</div>
                </div>
                <div class="typ7-stat">
                  <div class="typ7-stat-lbl">🚀 Gross WPM</div>
                  <div class="typ7-stat-val" id="typ7HudGross">0</div>
                </div>
                <div class="typ7-stat">
                  <div class="typ7-stat-lbl">🎯 Accuracy</div>
                  <div class="typ7-stat-val" id="typ7HudAcc">100%</div>
                </div>
                <div class="typ7-stat">
                  <div class="typ7-stat-lbl">❌ Errors / BS</div>
                  <div class="typ7-stat-val" id="typ7HudErr">0 / 0</div>
                </div>
              </div>

              <!-- Extension Slot inside Active Arena (e.g. Milestone 3 Live KPH / Alt-Code Quick Pill) -->
              <div id="typ7ExtArenaSlot"></div>

              <!-- GIANT 3-LINE TELEPROMPTER STAGE -->
              <div class="typ7-stage-shell is-focused" id="typ7StageShell">
                <div class="typ7-teleprompter" id="typ7Teleprompter">
                  <div class="typ7-track" id="typ7Track">
                    <div class="typ7-caret" id="typ7Caret"></div>
                  </div>
                </div>
                <input type="text" class="typ7-hidden-input" id="typ7DirectInput" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Typing input">
                <div class="typ7-focus-hint">✨ Click here or press any key to resume smooth typing</div>
              </div>

              <!-- Optional Classic Split Input Box -->
              <input type="text" class="typ7-split-input hidden" id="typ7SplitInput" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Type the active word here and press SPACE...">

              <div style="display:flex;justify-content:space-between;font-size:0.76rem;color:var(--text-2);font-weight:700;flex-wrap:wrap;gap:6px;">
                <span id="typ7LiveHint">MS-Word Smooth Caret Active • Timer begins on your first keystroke • Press SPACE after each word</span>
                <span id="typ7CandLiveTag"></span>
              </div>

              <!-- 10-FINGER COLOR KEYBOARD + DUAL-HAND VISUAL SVG -->
              <div class="typ7-tutor-dock" id="typ7TutorDock">
                <div class="typ7-kbd-grid" id="typ7KbdGrid"></div>
                <div class="typ7-hands-box" id="typ7HandsBox">${buildHandsSvgHtml()}</div>
              </div>
            </div>

            <!-- 3. PRO RESULT SCORECARD -->
            <div id="typ7ResultPane" class="typ7-pane hidden">
              <div class="typ7-card" id="typ7CertArea">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
                  <div>
                    <span id="typ7ResBadge" class="p2-badge p2-badge-free" style="font-size:0.78rem;padding:4px 12px;">PASS</span>
                    <h2 style="margin:6px 0 2px;font-size:1.34rem;">Official Typing Proficiency Scorecard</h2>
                    <div id="typ7ResMeta" style="font-size:0.82rem;color:var(--text-2);font-weight:700;"></div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-emerald btn-sm" id="typ7BtnPrint">🖨️ Print / Save PDF</button>
                    <button type="button" class="btn btn-3d btn-sm" id="typ7BtnRetry">↺ Retake</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnResLobby">← All Lessons</button>
                  </div>
                </div>

                <div class="typ7-res-grid" id="typ7ResKpis"></div>
                <div id="typ7ResSyncStatus" style="margin-top:10px;font-size:0.82rem;font-weight:800;padding:9px 12px;border-radius:11px;background:var(--surface-2);border:1px solid var(--border);"></div>

                <!-- Extension Slot inside Scorecard (Milestone 3 Weak-Key Heatmap + 1-Click Auto Drill + Full/Half Mistake Breakdown) -->
                <div id="typ7ExtResultSlot"></div>

                <div style="margin-top:12px;padding:10px 12px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border);">
                  <div style="font-size:0.78rem;font-weight:800;color:var(--text-2);margin-bottom:6px;">📈 Speed Consistency Curve (WPM Timeline)</div>
                  <div id="typ7WpmSvgSlot"></div>
                </div>

                <div style="margin-top:12px;">
                  <div style="font-size:0.78rem;font-weight:800;color:var(--text-2);margin-bottom:6px;">🔍 Word-by-Word Comparison (Typed → Expected)</div>
                  <div class="typ7-diff-box" id="typ7ResDiff"></div>
                </div>
              </div>
            </div>

            <!-- 4. HISTORY PANE -->
            <div id="typ7HistoryPane" class="typ7-pane hidden">
              <div class="typ7-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                  <h3 style="margin:0;">📜 Local Typing History &amp; Offline Sync Queue</h3>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-emerald btn-sm" id="typ7BtnForceSync">☁️ Sync Pending Now</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="typ7BtnHistBack">← Back to Lobby</button>
                  </div>
                </div>
                <div class="tbl-wrap">
                  <table class="data-tbl">
                    <thead>
                      <tr><th>Date</th><th>Candidate</th><th>Lesson / Passage</th><th>Lang</th><th>Net WPM</th><th>Accuracy</th><th>Sync</th></tr>
                    </thead>
                    <tbody id="typ7HistTbody"></tbody>
                  </table>
                </div>
              </div>
            </div>

          </div>
        </div>
      `;
      document.body.appendChild(ov);
      document.getElementById('typ7BrandSlot').appendChild(makeBrandPill('PRO TYPING'));
      this.bindEvents();
      this.invokeExt('onMountOverlay', ov);
    },

    getActiveInput() {
      if (this.run && this.run.inputStyle === 'split') return document.getElementById('typ7SplitInput');
      return document.getElementById('typ7DirectInput');
    },

    focusActiveInput() {
      const inp = this.getActiveInput();
      if (inp && !inp.disabled) {
        try { inp.focus({ preventScroll: true }); } catch (_) { inp.focus(); }
      }
    },

    bindEvents() {
      document.getElementById('typ7BtnExit').onclick = () => this.close();
      document.getElementById('typ7BtnFs').onclick = () => this.toggleFullscreen();
      document.getElementById('typ7SyncPill').onclick = () => this.flushSyncQueue(false);
      document.getElementById('typ7BtnHist').onclick = () => this.showSubPane('history');
      document.getElementById('typ7BtnHistBack').onclick = () => this.showSubPane('lobby');
      document.getElementById('typ7BtnForceSync').onclick = () => this.flushSyncQueue(false);

      document.getElementById('typ7BtnSound').onclick = () => {
        const order = ['thock', 'click', 'mute'];
        const next = order[(order.indexOf(this.cfg.soundMode || 'thock') + 1) % order.length];
        this.cfg.soundMode = next;
        TypingDB.setMeta('typing_cfg_v7', this.cfg).catch(() => {});
        this.paintSoundButton();
        if (next !== 'mute') SoundEngine.play('key', next);
      };

      document.getElementById('typ7CandBtn').onclick = async () => {
        const c = await this.askCandidateName('Typing Candidate Profile');
        if (c) { this.candidate = c; this.updateCandidateDisplay(); }
      };

      document.getElementById('typ7LangRow').querySelectorAll('[data-tlang]').forEach((b) => {
        b.onclick = () => {
          this.selectedLang = b.getAttribute('data-tlang');
          document.getElementById('typ7LangRow').querySelectorAll('.typ7-seg-btn').forEach((x) => x.classList.toggle('active', x === b));
          this.refreshLayoutOptions();
          this.renderPassageList();
        };
      });

      document.getElementById('typ7LevelRow').querySelectorAll('[data-tlevel]').forEach((b) => {
        b.onclick = () => {
          this.selectedLevel = b.getAttribute('data-tlevel');
          document.getElementById('typ7LevelRow').querySelectorAll('.typ7-seg-btn').forEach((x) => x.classList.toggle('active', x === b));
          this.renderPassageList();
        };
      });

      document.getElementById('typ7LayoutSel').onchange = (e) => { this.selectedLayout = e.target.value; };
      document.getElementById('typ7ModeSel').onchange = (e) => { this.selectedMode = e.target.value; };
      document.getElementById('typ7DurSel').onchange = (e) => { this.selectedDuration = Number(e.target.value); };
      document.getElementById('typ7StyleSel').onchange = (e) => { this.cfg.inputStyle = e.target.value; };

      document.getElementById('typ7BtnCustomToggle').onclick = () => {
        document.getElementById('typ7CustomWrap').classList.toggle('hidden');
      };
      document.getElementById('typ7BtnStartNow').onclick = () => this.startSelectedTest();

      // Arena Giant Font Slider (22px - 52px!)
      const rng = document.getElementById('typ7RngFont');
      rng.oninput = () => {
        this.cfg.fontSizePx = Number(rng.value || 32);
        this.applyFontSize();
        this.scheduleCaretSync();
        TypingDB.setMeta('typing_cfg_v7', this.cfg).catch(() => {});
      };

      document.getElementById('typ7BtnToggleTutor').onclick = () => {
        const dock = document.getElementById('typ7TutorDock');
        if (dock) dock.classList.toggle('hidden');
        this.focusActiveInput();
      };
      document.getElementById('typ7BtnRestart').onclick = () => { if (this.run) this.launchPassage(this.run.passage); };
      document.getElementById('typ7BtnFinish').onclick = () => this.finishTest('Submitted Manually');
      document.getElementById('typ7BtnBackLobby').onclick = () => {
        this.stopLoop();
        this.run = null;
        this.showSubPane('lobby');
      };

      document.getElementById('typ7BtnPrint').onclick = () => this.printCertificate();
      document.getElementById('typ7BtnRetry').onclick = () => { if (this._lastPassage) this.launchPassage(this._lastPassage); };
      document.getElementById('typ7BtnResLobby').onclick = () => this.showSubPane('lobby');

      // Click anywhere on teleprompter shell -> focus input seamlessly
      const shell = document.getElementById('typ7StageShell');
      shell.addEventListener('pointerdown', () => setTimeout(() => this.focusActiveInput(), 0));

      ['typ7DirectInput', 'typ7SplitInput'].forEach((id) => {
        const inp = document.getElementById(id);
        inp.addEventListener('focus', () => {
          shell.classList.add('is-focused');
          shell.classList.remove('needs-focus');
        });
        inp.addEventListener('blur', () => {
          if (this.run) {
            shell.classList.remove('is-focused');
            shell.classList.add('needs-focus');
          }
        });
        inp.addEventListener('paste', (e) => {
          if (this.run && this.run.mode === 'exam') {
            e.preventDefault();
            const C = getC();
            if (C && C.toast) C.toast('Paste is disabled during Exam Mode.', 'warn', 1400);
          }
        });
        inp.addEventListener('keydown', (e) => this.onKeyDown(e));
        inp.addEventListener('input', () => this.onInput());
      });

      window.addEventListener('resize', () => { if (this.run) this.scheduleCaretSync(); }, { passive: true });
    },

    paintSoundButton() {
      const btn = document.getElementById('typ7BtnSound');
      if (!btn) return;
      const m = this.cfg.soundMode || 'thock';
      btn.textContent = m === 'thock' ? '🔊 Thock' : (m === 'click' ? '🔈 Click' : '🔇 Mute');
    },

    refreshLayoutOptions() {
      const sel = document.getElementById('typ7LayoutSel');
      if (!sel) return;
      if (this.selectedLang === 'hi') {
        sel.innerHTML = `
          <option value="remington">🇮🇳 Remington GAIL / Kruti-Style (Built-in Offline)</option>
          <option value="inscript">🇮🇳 Mangal Inscript Govt. Standard (Built-in)</option>
          <option value="ime">⌨️ Direct OS / Mobile Hindi Keyboard (Gboard / Mangal IME)</option>
        `;
        this.selectedLayout = sel.value;
      } else {
        sel.innerHTML = `<option value="qwerty">🇬🇧 English Standard QWERTY</option>`;
        this.selectedLayout = 'qwerty';
      }
    },

    renderPassageList() {
      const grid = document.getElementById('typ7PassageGrid');
      if (!grid) return;
      const all = this.getAllPassages().filter((p) =>
        String(p.language || 'en').toLowerCase() === this.selectedLang &&
        String(p.level || 'exam').toLowerCase() === this.selectedLevel
      );
      document.getElementById('typ7PassCnt').textContent = all.length;

      if (!all.some((p) => p.id === this.selectedPassageId) && all.length) {
        this.selectedPassageId = all[0].id;
      }

      if (!all.length) {
        grid.innerHTML = '<div style="padding:16px;color:var(--text-2);font-size:0.84rem;">No lessons in this track yet — paste custom text or add from Admin Panel.</div>';
        return;
      }

      grid.innerHTML = all.map((p) => {
        const wc = p.wordCount || String(p.text || '').trim().split(/\s+/).filter(Boolean).length;
        return `
          <div class="typ7-p-item${p.id === this.selectedPassageId ? ' active' : ''}" data-tpid="${esc(p.id)}">
            <div class="typ7-p-title">${esc(p.title)}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <span class="p2-badge">${wc} Words</span>
              <span class="p2-badge p2-badge-free">${esc(p.category || p.level)}</span>
            </div>
            <div class="typ7-p-snippet">${esc(String(p.text || '').slice(0, 140))}</div>
          </div>
        `;
      }).join('');

      grid.querySelectorAll('[data-tpid]').forEach((card) => {
        card.onclick = () => {
          this.selectedPassageId = card.getAttribute('data-tpid');
          grid.querySelectorAll('.typ7-p-item').forEach((x) => x.classList.toggle('active', x === card));
        };
      });
    },

    updateCandidateDisplay() {
      const lbl = document.getElementById('typ7CandLbl');
      if (lbl) {
        lbl.textContent = this.candidate.name
          ? (this.candidate.name + (this.candidate.rollNo && this.candidate.rollNo !== 'SELF' ? ' • ' + this.candidate.rollNo : ''))
          : 'SET NAME (CAPS)';
      }
      const live = document.getElementById('typ7CandLiveTag');
      if (live) live.textContent = this.candidate.name ? `👤 ${this.candidate.name}` : '';
    },

    updateSyncBadge() {
      const pill = document.getElementById('typ7SyncPill');
      const hCnt = document.getElementById('typ7HistCnt');
      if (hCnt) hCnt.textContent = this.attempts.length;
      if (!pill) return;
      const n = this.syncQueue.length;
      pill.classList.remove('pending', 'offline');
      if (!navigator.onLine) {
        pill.classList.add('offline');
        pill.textContent = n ? `📡 Offline • ${n} Saved` : '📡 Offline-Ready';
      } else if (n > 0) {
        pill.classList.add('pending');
        pill.textContent = `⏳ ${n} Pending Sync`;
      } else {
        pill.textContent = '🟢 All Synced';
      }
    },

    requestFullscreenSafe() {
      try {
        const ov = document.getElementById('typ7Overlay');
        if (!document.fullscreenElement && ov && ov.requestFullscreen) {
          ov.requestFullscreen().catch(() => {});
        }
      } catch (_) {}
    },

    exitFullscreenSafe() {
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch (_) {}
    },

    toggleFullscreen() {
      if (document.fullscreenElement) this.exitFullscreenSafe();
      else this.requestFullscreenSafe();
    },

    showSubPane(name) {
      ['lobby', 'arena', 'result', 'history'].forEach((p) => {
        const el = document.getElementById('typ7' + p.charAt(0).toUpperCase() + p.slice(1) + 'Pane');
        if (el) el.classList.toggle('hidden', p !== name);
      });
      const ov = document.getElementById('typ7Overlay');
      if (ov) ov.classList.toggle('arena-focus', name === 'arena');
      if (name === 'history') this.renderHistoryTable();
      if (name === 'lobby') {
        this.renderPassageList();
        this.updateSyncBadge();
      }
    },

    open() {
      this.ensureOverlay();
      try {
        const raw = localStorage.getItem('guru_v62_candidate');
        if (raw) {
          const obj = JSON.parse(raw);
          if (obj.name && !this.candidate.name) this.candidate = { name: toCaps(obj.name), rollNo: toCaps(obj.rollNo || '') };
        }
      } catch (_) {}

      document.body.classList.add('typing-active');
      const ov = document.getElementById('typ7Overlay');
      ov.classList.remove('hidden');

      document.getElementById('typ7BsSel').value = this.cfg.defaultBackspace || 'full';
      document.getElementById('typ7StyleSel').value = this.cfg.inputStyle || 'direct';
      document.getElementById('typ7ChkHl').checked = this.cfg.defaultHighlight !== false;
      document.getElementById('typ7ChkKbd').checked = this.cfg.showKeyboardHelper !== false;
      document.getElementById('typ7ModeSel').disabled = this.cfg.allowPracticeMode === false;
      document.getElementById('typ7BtnCustomToggle').classList.toggle('hidden', this.cfg.allowCustomPassage === false);

      this.paintSoundButton();
      this.applyFontSize();
      this.refreshLayoutOptions();
      this.updateCandidateDisplay();
      this.updateSyncBadge();
      this.showSubPane('lobby');
      this.requestFullscreenSafe();
      if (getV() && getV().ViewportFit) getV().ViewportFit.update();
    },

    close() {
      this.stopLoop();
      this.run = null;
      this.exitFullscreenSafe();
      const ngCancel = document.getElementById('p2NameCancelBtn');
      const ngModal = document.getElementById('p2NameGateModal');
      if (ngModal && !ngModal.classList.contains('hidden') && ngCancel) ngCancel.click();
      document.body.classList.remove('typing-active');
      const ov = document.getElementById('typ7Overlay');
      if (ov) {
        ov.classList.remove('arena-focus');
        ov.classList.add('hidden');
      }
    },

    async askCandidateName(title) {
      const P2 = getP2();
      if (P2 && P2.NameGate && P2.NameGate.ask) {
        P2.NameGate.ensureModal();
        const ng = document.getElementById('p2NameGateModal');
        const ov = document.getElementById('typ7Overlay');
        if (ng) {
          ng.style.zIndex = '9600';
          if (ov && document.fullscreenElement === ov) ov.appendChild(ng);
        }
        try {
          return await P2.NameGate.ask(title, 0, this.candidate);
        } finally {
          if (ng && ng.parentNode !== document.body) document.body.appendChild(ng);
        }
      }
      const raw = prompt('Enter Candidate Full Name (CAPITAL LETTERS):', this.candidate.name || '');
      if (!raw || raw.trim().length < 2) return null;
      const clean = { name: toCaps(raw), rollNo: this.candidate.rollNo || 'SELF' };
      try { localStorage.setItem('guru_v62_candidate', JSON.stringify(clean)); } catch (_) {}
      return clean;
    },

    applyFontSize() {
      const px = Math.max(22, Math.min(52, Number(this.cfg.fontSizePx || 32)));
      const shell = document.getElementById('typ7StageShell');
      if (shell) shell.style.setProperty('--typ7-fs', px + 'px');
      const rng = document.getElementById('typ7RngFont');
      if (rng) rng.value = String(px);
      const lbl = document.getElementById('typ7LblFont');
      if (lbl) lbl.textContent = px + 'px';
      const llbl = document.getElementById('typ7LobbyFsVal');
      if (llbl) llbl.textContent = px + 'px';
    },

    async startSelectedTest() {
      let passage = null;
      const customWrap = document.getElementById('typ7CustomWrap');
      const customTxt = (document.getElementById('typ7CustomTxt').value || '').trim();
      if (!customWrap.classList.contains('hidden') && customTxt.length >= 12) {
        passage = {
          id: 'CUSTOM_' + Date.now(),
          title: 'Custom Practice Passage',
          language: this.selectedLang,
          level: this.selectedLevel,
          text: customTxt
        };
      } else {
        passage = this.getAllPassages().find((p) => p.id === this.selectedPassageId);
      }
      if (!passage) {
        const C = getC();
        if (C && C.toast) C.toast('Select a lesson or passage first.', 'warn');
        return;
      }
      const cand = await this.askCandidateName(`Typing Studio: ${passage.title}`);
      if (!cand) return;
      this.candidate = cand;
      this.updateCandidateDisplay();
      this.launchPassage(passage);
    },

    /* ==================== LAUNCH & O(1) CHARACTER TELEPROMPTER ENGINE ==================== */
    launchPassage(passage) {
      this.stopLoop();
      this.ensureOverlay();
      document.body.classList.add('typing-active');
      const ov = document.getElementById('typ7Overlay');
      if (ov) ov.classList.remove('hidden');
      this.requestFullscreenSafe();
      this._lastPassage = passage;

      const words = String(passage.text || '').trim().split(/\s+/).filter(Boolean);
      const mode = document.getElementById('typ7ModeSel').value;
      const durSecs = Number(document.getElementById('typ7DurSel').value || 0);
      const bsPolicy = document.getElementById('typ7BsSel').value;
      const highlight = document.getElementById('typ7ChkHl').checked;
      const showKbd = document.getElementById('typ7ChkKbd').checked;
      const layout = document.getElementById('typ7LayoutSel').value;
      const inputStyle = document.getElementById('typ7StyleSel').value || 'direct';

      this.run = {
        passage,
        words,
        typedWords: new Array(words.length).fill(''),
        wordResults: new Array(words.length).fill(0),
        curWordIdx: 0,
        mode,
        durSecs,
        bsPolicy,
        layout,
        inputStyle,
        language: passage.language || this.selectedLang,
        level: passage.level || this.selectedLevel,
        presetId: this.activePresetId || 'custom',
        startedAtPerf: 0,
        keystrokes: 0,
        correctKeystrokes: 0,
        backspaces: 0,
        pendingShortI: false,
        timeline: [],
        lastSnapSec: 0,
        keyStats: Object.create(null), // char -> { hits, misses } for Milestone 3 Weak-Key Heatmap!
        wordEls: [],
        charEls: []
      };

      // Pre-render ALL words & character spans ONCE in a single DocumentFragment
      const track = document.getElementById('typ7Track');
      track.className = `typ7-track lang-${this.run.language}${highlight ? '' : ' no-hl'}`;
      track.style.transform = 'translate3d(0, 0, 0)';
      track.innerHTML = '<div class="typ7-caret" id="typ7Caret"></div>';

      const frag = document.createDocumentFragment();
      for (let i = 0; i < words.length; i++) {
        const wEl = document.createElement('span');
        wEl.className = 'typ7-w' + (i === 0 ? ' cur' : '');
        const cArr = [];
        const chars = Array.from(words[i]);
        for (let c = 0; c < chars.length; c++) {
          const sp = document.createElement('span');
          sp.className = 'typ7-c';
          sp.textContent = chars[c];
          wEl.appendChild(sp);
          cArr.push(sp);
        }
        frag.appendChild(wEl);
        this.run.wordEls.push(wEl);
        this.run.charEls.push(cArr);
      }
      track.appendChild(frag);

      // Toggle Direct Seamless Input vs Classic Split Input
      const dInp = document.getElementById('typ7DirectInput');
      const sInp = document.getElementById('typ7SplitInput');
      dInp.value = ''; sInp.value = '';
      dInp.disabled = false; sInp.disabled = false;
      dInp.classList.toggle('hidden', inputStyle === 'split');
      sInp.classList.toggle('hidden', inputStyle !== 'split');
      sInp.className = `typ7-split-input lang-${this.run.language}${inputStyle !== 'split' ? ' hidden' : ''}`;

      document.getElementById('typ7ArenaTitle').textContent = passage.title;
      document.getElementById('typ7ArenaMeta').textContent =
        `${this.run.language.toUpperCase()} (${layout.toUpperCase()}) • ${this.run.level.toUpperCase()} • ${mode.toUpperCase()} • BS: ${bsPolicy.toUpperCase()}`;
      document.getElementById('typ7TimerBox').classList.remove('urgent');
      document.getElementById('typ7HudTime').textContent = durSecs > 0 ? this.fmtClock(durSecs) : '00:00';
      document.getElementById('typ7HudNet').textContent = '0';
      document.getElementById('typ7HudGross').textContent = '0';
      document.getElementById('typ7HudAcc').textContent = '100%';
      document.getElementById('typ7HudErr').textContent = '0 / 0';

      this.applyFontSize();
      this.render10FingerKeyboard(showKbd);
      this.showSubPane('arena');
      this.invokeExt('onArenaStart', this.run);

      requestAnimationFrame(() => {
        this.syncCaretAndScroll();
        this.updateFingerAndKeyHint();
        this.focusActiveInput();
      });
    },

    /* ==================== MS WORD SMOOTH FLOATING CARET + 3-LINE TELEPROMPTER ==================== */
    scheduleCaretSync() {
      if (this._caretRaf) return;
      this._caretRaf = requestAnimationFrame(() => {
        this._caretRaf = 0;
        this.syncCaretAndScroll();
      });
    },

    syncCaretAndScroll() {
      const r = this.run;
      if (!r) return;
      const caret = document.getElementById('typ7Caret');
      const track = document.getElementById('typ7Track');
      const vp = document.getElementById('typ7Teleprompter');
      if (!caret || !track || !vp) return;

      const wEl = r.wordEls[r.curWordIdx];
      if (!wEl) return;
      const chars = r.charEls[r.curWordIdx] || [];
      const typed = Array.from((this.getActiveInput() && this.getActiveInput().value) || '');
      const pos = typed.length;

      let cx = wEl.offsetLeft + 2;
      let cy = wEl.offsetTop;

      if (pos === 0) {
        if (chars[0]) {
          cx = chars[0].offsetLeft - 1;
          cy = chars[0].offsetTop;
        }
      } else if (pos < chars.length) {
        cx = chars[pos].offsetLeft - 1;
        cy = chars[pos].offsetTop;
      } else {
        // Caret sits right after last rendered character (or overflow extra span)
        const lastChild = wEl.lastElementChild;
        if (lastChild) {
          cx = lastChild.offsetLeft + lastChild.offsetWidth + 1;
          cy = lastChild.offsetTop;
        }
      }

      // Vertical centering of caret against Devanagari/Latin line height
      const fs = Number(this.cfg.fontSizePx || 32);
      const caretH = Math.round(fs * 1.24);
      const yOffset = Math.max(0, Math.round((wEl.offsetHeight - caretH) / 2));
      caret.style.transform = `translate3d(${Math.round(cx)}px, ${Math.round(wEl.offsetTop + yOffset)}px, 0)`;

      // Keep active line smoothly locked in the middle of the 3-line Teleprompter!
      const vpH = vp.clientHeight || 220;
      const desiredScroll = Math.max(0, Math.round(wEl.offsetTop - vpH * 0.30));
      track.style.transform = `translate3d(0, -${desiredScroll}px, 0)`;
    },

    pulseCaretSolid() {
      const caret = document.getElementById('typ7Caret');
      if (!caret) return;
      caret.classList.add('is-typing');
      clearTimeout(this._caretIdleTimer);
      this._caretIdleTimer = setTimeout(() => {
        if (caret) caret.classList.remove('is-typing');
      }, 420);
    },

    /* ==================== O(1) CHARACTER-BY-CHARACTER LIVE COLORING ==================== */
    paintWordChars(wordIdx, typedStr) {
      const r = this.run;
      if (!r || wordIdx < 0 || wordIdx >= r.words.length) return true;
      const wEl = r.wordEls[wordIdx];
      const charEls = r.charEls[wordIdx];
      const expChars = Array.from(r.words[wordIdx]);
      const typChars = Array.from(typedStr || '');

      // Remove any old extra overflow spans beyond expected length
      while (wEl.children.length > charEls.length) {
        wEl.removeChild(wEl.lastElementChild);
      }

      let allOk = true;
      for (let i = 0; i < charEls.length; i++) {
        const sp = charEls[i];
        if (i < typChars.length) {
          if (typChars[i] === expChars[i]) {
            sp.className = 'typ7-c ok';
          } else {
            sp.className = 'typ7-c err';
            allOk = false;
          }
        } else {
          sp.className = 'typ7-c';
        }
      }

      // Render extra overflow typed characters in crimson
      if (typChars.length > expChars.length) {
        allOk = false;
        const extraLimit = Math.min(typChars.length, expChars.length + 10);
        for (let e = expChars.length; e < extraLimit; e++) {
          const ex = document.createElement('span');
          ex.className = 'typ7-c extra';
          ex.textContent = typChars[e];
          wEl.appendChild(ex);
        }
      }

      const caret = document.getElementById('typ7Caret');
      if (caret) caret.classList.toggle('is-err', !allOk);
      return allOk;
    },

    recordKeyTelemetry(expectedChar, typedChar) {
      const r = this.run;
      if (!r || !expectedChar) return;
      const key = String(expectedChar);
      const slot = r.keyStats[key] || (r.keyStats[key] = { hits: 0, misses: 0 });
      if (typedChar === expectedChar) {
        slot.hits++;
        r.correctKeystrokes++;
        SoundEngine.play('key', this.cfg.soundMode);
      } else {
        slot.misses++;
        SoundEngine.play('err', this.cfg.soundMode);
        const sh = document.getElementById('typ7StageShell');
        if (sh) {
          sh.classList.add('is-error-flash');
          setTimeout(() => sh.classList.remove('is-error-flash'), 140);
        }
      }
    },

    /* ==================== 10-FINGER KEYBOARD & DUAL-HAND VISUAL GUIDE ==================== */
    render10FingerKeyboard(visible) {
      const dock = document.getElementById('typ7TutorDock');
      const grid = document.getElementById('typ7KbdGrid');
      const D = getData();
      if (!dock || !grid || !D) return;
      if (!visible || !this.run || this.run.layout === 'ime') {
        dock.classList.add('hidden');
        return;
      }
      dock.classList.remove('hidden');
      const map = this.run.layout === 'inscript' ? D.INSCRIPT_MAP : (this.run.layout === 'remington' ? D.REMINGTON_MAP : null);

      grid.innerHTML = D.KEYBOARD_ROWS.map((row, rIdx) => `
        <div class="typ7-kbd-row">
          ${rIdx === 3 ? `<div class="typ7-key k-shift" data-tk="shiftL" data-f="LP">SHIFT</div>` : ''}
          ${row.map((k) => {
            const fId = D.KEY_TO_FINGER[k] || 'RI';
            const mapped = map ? (map[k] === '__SHORT_I__' ? 'ि' : (map[k] || '')) : '';
            return `<div class="typ7-key" data-tk="${esc(k)}" data-f="${fId}">
              <span class="k-en">${esc(k.toUpperCase())}</span>
              ${mapped ? `<span class="k-hi">${esc(mapped)}</span>` : ''}
            </div>`;
          }).join('')}
          ${rIdx === 3 ? `<div class="typ7-key k-shift" data-tk="shiftR" data-f="RP">SHIFT</div>` : ''}
        </div>
      `).join('') + `<div class="typ7-kbd-row"><div class="typ7-key k-space" data-tk=" " data-f="RT">SPACE (Next Word)</div></div>`;
    },

    updateFingerAndKeyHint() {
      const dock = document.getElementById('typ7TutorDock');
      const D = getData();
      if (!dock || dock.classList.contains('hidden') || !this.run || !D) return;

      dock.querySelectorAll('.k-hint').forEach((k) => k.classList.remove('k-hint'));
      dock.querySelectorAll('.typ7-finger-seg.is-active').forEach((f) => f.classList.remove('is-active'));

      const expChars = Array.from(this.run.words[this.run.curWordIdx] || '');
      const typChars = Array.from((this.getActiveInput() && this.getActiveInput().value) || '');
      const nextChar = typChars.length >= expChars.length ? ' ' : expChars[typChars.length];

      const hint = D.resolveKeyHint(nextChar, this.run.layout);
      const badge = document.getElementById('typ7FingerBadge');
      if (!hint) {
        if (badge) badge.textContent = `Next: "${nextChar}"`;
        return;
      }

      const keySel = `[data-tk="${CSS.escape ? CSS.escape(hint.baseKey) : hint.baseKey}"]`;
      const kEl = dock.querySelector(keySel);
      if (kEl) kEl.classList.add('k-hint');

      if (hint.needShift) {
        // Opposite hand pinky presses Shift!
        const shiftKey = hint.finger.hand === 'left' ? 'shiftR' : 'shiftL';
        const sEl = dock.querySelector(`[data-tk="${shiftKey}"]`);
        if (sEl) sEl.classList.add('k-hint');
        const shiftFinger = hint.finger.hand === 'left' ? 'RP' : 'LP';
        const sf = dock.querySelector(`[data-hand-f="${shiftFinger}"]`);
        if (sf) sf.classList.add('is-active');
      }

      const fEl = dock.querySelector(`[data-hand-f="${hint.finger.id}"]`);
      if (fEl) fEl.classList.add('is-active');

      if (badge) {
        badge.textContent = this.run.language === 'hi'
          ? `${hint.finger.labelHi} • Key: ${hint.displayKey}`
          : `${hint.finger.labelEn} • Press ${hint.displayKey}`;
      }
    },

    /* ==================== MONOTONIC HARDWARE TIMER & KEYSTROKE ENGINE ==================== */
    ensureTimerStarted() {
      if (!this.run || this.run.startedAtPerf) return;
      this.run.startedAtPerf = performance.now();
      this._lastHudPaint = 0;
      const tick = (now) => {
        if (!this.run) return;
        const elapsedSecs = (now - this.run.startedAtPerf) / 1000;
        if (this.run.durSecs > 0 && elapsedSecs >= this.run.durSecs) {
          this.finishTest('Time Up');
          return;
        }
        if (now - this._lastHudPaint >= 220) {
          this._lastHudPaint = now;
          this.paintLiveHud(elapsedSecs);
        }
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    },

    stopLoop() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      if (this._caretRaf) cancelAnimationFrame(this._caretRaf);
      this._rafId = 0;
      this._caretRaf = 0;
    },

    onKeyDown(e) {
      const r = this.run;
      const D = getData();
      if (!r) return;
      const inp = this.getActiveInput();

      // Backspace Policy Enforcement
      if (e.key === 'Backspace') {
        if (r.bsPolicy === 'disabled') {
          e.preventDefault();
          return;
        }
        r.backspaces++;
        r.pendingShortI = false;
        this.pulseCaretSolid();
        SoundEngine.play('key', this.cfg.soundMode);
        if (inp.value === '' && r.bsPolicy === 'full' && r.curWordIdx > 0) {
          e.preventDefault();
          r.wordEls[r.curWordIdx].classList.remove('cur');
          r.curWordIdx--;
          r.wordResults[r.curWordIdx] = 0;
          r.wordEls[r.curWordIdx].className = 'typ7-w cur';
          inp.value = r.typedWords[r.curWordIdx] || '';
          this.paintWordChars(r.curWordIdx, inp.value);
          this.scheduleCaretSync();
          this.updateFingerAndKeyHint();
        }
        return;
      }

      // Space commits word in O(1)
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!r.startedAtPerf && inp.value.trim() === '') return;
        this.ensureTimerStarted();
        r.keystrokes++;
        r.pendingShortI = false;
        this.pulseCaretSolid();
        SoundEngine.play('space', this.cfg.soundMode);
        this.commitCurrentWord();
        return;
      }

      // Built-in Hindi Remington GAIL / Mangal Inscript mapping
      if (D && r.language === 'hi' && (r.layout === 'inscript' || r.layout === 'remington') && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1) {
        const mapped = D.applyHindiKeyMap(r.layout, e.key, inp.value, r.pendingShortI);
        if (mapped) {
          e.preventDefault();
          this.ensureTimerStarted();
          r.keystrokes++;
          r.pendingShortI = mapped.pendingShortI;
          const prevLen = Array.from(inp.value).length;
          inp.value = mapped.val;
          const newChars = Array.from(inp.value);
          const expChars = Array.from(r.words[r.curWordIdx] || '');
          if (newChars.length > prevLen && prevLen < expChars.length) {
            this.recordKeyTelemetry(expChars[prevLen], newChars[prevLen]);
          }
          this.pulseCaretSolid();
          this.paintWordChars(r.curWordIdx, inp.value);
          this.scheduleCaretSync();
          this.updateFingerAndKeyHint();
          return;
        }
      }

      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1) {
        this.ensureTimerStarted();
        r.keystrokes++;
        this.pulseCaretSolid();
        const curChars = Array.from(inp.value);
        const expChars = Array.from(r.words[r.curWordIdx] || '');
        if (curChars.length < expChars.length) {
          this.recordKeyTelemetry(expChars[curChars.length], e.key);
        } else {
          SoundEngine.play('err', this.cfg.soundMode);
        }
      }
    },

    onInput() {
      const r = this.run;
      if (!r) return;
      const inp = this.getActiveInput();
      let val = inp.value;

      if (val.endsWith(' ')) {
        inp.value = val.trimEnd();
        this.ensureTimerStarted();
        r.keystrokes++;
        SoundEngine.play('space', this.cfg.soundMode);
        this.commitCurrentWord();
        return;
      }
      if (val.length > 0 && !r.startedAtPerf) {
        this.ensureTimerStarted();
        r.keystrokes += val.length;
      }
      this.pulseCaretSolid();
      this.paintWordChars(r.curWordIdx, inp.value);
      this.scheduleCaretSync();
      this.updateFingerAndKeyHint();
    },

    commitCurrentWord() {
      const r = this.run;
      if (!r) return;
      const inp = this.getActiveInput();
      const typed = inp.value.trim();
      if (!typed && r.curWordIdx === 0) return;

      const idx = r.curWordIdx;
      const expected = r.words[idx] || '';
      const isOk = typed === expected;

      r.typedWords[idx] = typed;
      r.wordResults[idx] = isOk ? 1 : -1;
      this.paintWordChars(idx, typed);
      const wEl = r.wordEls[idx];
      if (wEl) {
        wEl.classList.remove('cur');
        if (!isOk) wEl.classList.add('w-err');
      }

      inp.value = '';
      r.curWordIdx++;

      if (r.curWordIdx >= r.words.length) {
        this.finishTest('Lesson Completed');
        return;
      }

      const nextW = r.wordEls[r.curWordIdx];
      if (nextW) nextW.classList.add('cur');
      const caret = document.getElementById('typ7Caret');
      if (caret) caret.classList.remove('is-err');

      this.scheduleCaretSync();
      this.updateFingerAndKeyHint();
    },

    computeMetrics(elapsedSecs) {
      const r = this.run;
      const mins = Math.max(elapsedSecs / 60, 1 / 60);
      let correctChars = 0;
      let totalTypedChars = 0;
      let correctWords = 0;
      let wrongWords = 0;

      for (let i = 0; i < r.curWordIdx; i++) {
        const tw = r.typedWords[i] || '';
        const ew = r.words[i] || '';
        totalTypedChars += tw.length + 1;
        if (r.wordResults[i] === 1) {
          correctWords++;
          correctChars += ew.length + 1;
        } else {
          wrongWords++;
        }
      }
      const curTyped = (this.getActiveInput() && this.getActiveInput().value) || '';
      if (curTyped.length && r.curWordIdx < r.words.length) {
        const exp = r.words[r.curWordIdx] || '';
        totalTypedChars += curTyped.length;
        for (let c = 0; c < Math.min(curTyped.length, exp.length); c++) {
          if (curTyped[c] === exp[c]) correctChars++;
        }
      }

      const grossWpm = Math.round((totalTypedChars / 5) / mins);
      const netWpmRaw = this.cfg.wpmFormula === 'ssc'
        ? Math.round(grossWpm - (wrongWords / mins))
        : Math.round((correctChars / 5) / mins);
      const netWpm = Math.max(0, netWpmRaw);
      const accuracy = totalTypedChars > 0
        ? Math.min(100, Math.round((correctChars / totalTypedChars) * 1000) / 10)
        : 100;
      const kph = Math.round((r.keystrokes / mins) * 60);

      const base = { grossWpm, netWpm, accuracy, kph, correctWords, wrongWords, correctChars, totalTypedChars };
      return this.invokeExt('onComputeMetrics', base);
    },

    paintLiveHud(elapsedSecs) {
      const r = this.run;
      if (!r) return;
      const m = this.computeMetrics(elapsedSecs);
      const rem = r.durSecs > 0 ? Math.max(0, Math.ceil(r.durSecs - elapsedSecs)) : Math.floor(elapsedSecs);
      document.getElementById('typ7HudTime').textContent = this.fmtClock(rem);
      document.getElementById('typ7TimerBox').classList.toggle('urgent', r.durSecs > 0 && rem <= 15);

      const hideWpm = r.mode === 'exam' && this.cfg.showLiveWpmInExam === false;
      document.getElementById('typ7HudNet').textContent = hideWpm ? '••' : String(m.netWpm);
      document.getElementById('typ7HudGross').textContent = hideWpm ? '••' : String(m.grossWpm);
      document.getElementById('typ7HudAcc').textContent = m.accuracy + '%';
      document.getElementById('typ7HudErr').textContent = `${m.wrongWords} / ${r.backspaces}`;

      const secBucket = Math.floor(elapsedSecs / 5) * 5;
      if (secBucket > r.lastSnapSec && secBucket > 0) {
        r.lastSnapSec = secBucket;
        r.timeline.push({ sec: secBucket, wpm: m.netWpm });
      }
      this.invokeExt('onHudTick', { elapsedSecs, metrics: m });
    },

    fmtClock(secs) {
      const s = Math.max(0, Math.floor(secs));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    },

    /* ==================== FINISH TEST -> INSTANT RESULT + AUTO-SYNC ==================== */
    async finishTest(reason) {
      const r = this.run;
      if (!r) return;
      this.stopLoop();

      const inp = this.getActiveInput();
      if (inp && inp.value.trim() && r.curWordIdx < r.words.length) {
        const tw = inp.value.trim();
        r.typedWords[r.curWordIdx] = tw;
        r.wordResults[r.curWordIdx] = (tw === r.words[r.curWordIdx]) ? 1 : -1;
        r.curWordIdx++;
      }
      if (inp) inp.disabled = true;

      const elapsedSecs = r.startedAtPerf ? Math.max(1, Math.round((performance.now() - r.startedAtPerf) / 1000)) : 1;
      const m = this.computeMetrics(elapsedSecs);
      r.timeline.push({ sec: elapsedSecs, wpm: m.netWpm });

      const targetWpm = r.language === 'hi' ? Number(this.cfg.passWpmHi || 30) : Number(this.cfg.passWpmEn || 35);
      const targetAcc = Number(this.cfg.passAccuracy || 90);
      const passed = (m.netWpm >= targetWpm && m.accuracy >= targetAcc);

      const attemptId = 'TYA_' + Date.now().toString(36).toUpperCase() + '_' + Math.random().toString(36).slice(2, 6).toUpperCase();
      const diffSnapshot = [];
      for (let i = 0; i < r.curWordIdx; i++) {
        diffSnapshot.push({ exp: r.words[i], typ: r.typedWords[i], ok: r.wordResults[i] === 1 });
      }

      let attempt = {
        attemptId,
        submittedAt: new Date().toISOString(),
        candidateName: toCaps(this.candidate.name || 'CANDIDATE'),
        rollNo: toCaps(this.candidate.rollNo || 'SELF'),
        language: r.language,
        layout: r.layout,
        level: r.level,
        mode: r.mode,
        presetId: r.presetId,
        passageTitle: r.passage.title,
        durationSecs: elapsedSecs,
        grossWpm: m.grossWpm,
        netWpm: m.netWpm,
        accuracy: m.accuracy,
        kph: m.kph,
        keystrokes: r.keystrokes,
        correctWords: m.correctWords,
        errors: m.wrongWords,
        backspaces: r.backspaces,
        passed,
        reason,
        keyStats: r.keyStats,
        diffSnapshot,
        timeline: r.timeline.slice(),
        synced: false,
        pdfUrl: ''
      };

      // Allow Milestone 3 scorer extension to enrich attempt with Full/Half Mistakes & Govt Qualification
      attempt = this.invokeExt('onScoreAttempt', attempt);
      this.run = null;

      // Save lean copy to IndexedDB
      const storedAttempt = Object.assign({}, attempt);
      delete storedAttempt.diffSnapshot;
      await TypingDB.put('attempts', storedAttempt);
      await TypingDB.put('sync_queue', storedAttempt);
      this.attempts.unshift(storedAttempt);
      this.syncQueue.push(storedAttempt);
      this.updateSyncBadge();

      this.renderResultScreen(attempt, targetWpm, targetAcc);
      this.showSubPane('result');
      this.flushSyncQueue(true);
    },

    renderWpmGraph(timeline) {
      const slot = document.getElementById('typ7WpmSvgSlot');
      if (!slot) return;
      if (!timeline || timeline.length < 2) {
        slot.innerHTML = '<div style="font-size:0.78rem;color:var(--text-2);">Type for more than 10 seconds to plot WPM timeline curve.</div>';
        return;
      }
      const W = 620, H = 115, pad = 18;
      const maxWpm = Math.max(20, ...timeline.map((p) => p.wpm));
      const maxSec = Math.max(1, timeline[timeline.length - 1].sec);
      const pts = timeline.map((p) => {
        const x = pad + ((W - pad * 2) * p.sec) / maxSec;
        const y = H - pad - ((H - pad * 2) * p.wpm) / maxWpm;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      slot.innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:115px;display:block;">
          <polyline fill="none" stroke="#14b8a6" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
          <text x="${pad}" y="14" fill="currentColor" opacity="0.68" font-size="11" font-weight="800">Peak: ${maxWpm} WPM</text>
          <text x="${W - pad - 56}" y="${H - 4}" fill="currentColor" opacity="0.68" font-size="11" font-weight="800">${maxSec}s</text>
        </svg>
      `;
    },

    renderResultScreen(att, targetWpm, targetAcc) {
      this._lastResultAttempt = att;
      const badge = document.getElementById('typ7ResBadge');
      badge.textContent = att.passed
        ? `✅ QUALIFIED (Target ${targetWpm} WPM • ${targetAcc}%)`
        : `📝 COMPLETED (Target ${targetWpm} WPM • ${targetAcc}%)`;
      badge.className = att.passed ? 'p2-badge p2-badge-free' : 'p2-badge p2-badge-lock';

      document.getElementById('typ7ResMeta').textContent =
        `👤 ${att.candidateName} (${att.rollNo}) • ${att.passageTitle} • ${att.language.toUpperCase()} (${att.layout.toUpperCase()}) • ${att.durationSecs}s`;

      document.getElementById('typ7ResKpis').innerHTML = [
        ['⚡ Net Speed', att.netWpm + ' WPM'],
        ['🚀 Gross Speed', att.grossWpm + ' WPM'],
        ['🎯 Accuracy', att.accuracy + '%'],
        ['⌨️ Speed (KPH)', att.kph || 0],
        ['✅ Correct Words', att.correctWords],
        ['❌ Wrong / BS', `${att.errors} / ${att.backspaces}`]
      ].map(([k, v]) => `<div class="typ7-res-kpi"><span style="font-size:0.74rem;color:var(--text-2);font-weight:800;">${k}</span><strong>${v}</strong></div>`).join('');

      document.getElementById('typ7ResSyncStatus').textContent = navigator.onLine
        ? '☁️ Submitting result to TheGuru-ExamO Cloud Sheet (Typing_Results)...'
        : '💾 Saved Locally in Offline Vault — Will Auto-Submit to Google Sheets on reconnect!';

      this.renderWpmGraph(att.timeline || []);

      const diffList = att.diffSnapshot || [];
      document.getElementById('typ7ResDiff').innerHTML = diffList.length
        ? diffList.map((d) => d.ok
          ? `<span class="typ7-diff-ok">${esc(d.exp)}</span>`
          : `<span class="typ7-diff-err">${esc(d.typ || '∅')} → ${esc(d.exp)}</span>`
        ).join(' ')
        : '<span style="color:var(--text-2);">No words submitted.</span>';

      this.invokeExt('onRenderResult', att);
    },

    async flushSyncQueue(silent = false) {
      const C = getC();
      this.syncQueue = await TypingDB.getAll('sync_queue');
      this.updateSyncBadge();
      if (!this.syncQueue.length) {
        if (!silent && C && C.toast) C.toast('All typing results are synced!', 'ok');
        return;
      }
      if (!navigator.onLine || !C || !C.AppState || !C.AppState.bridgeUrl) {
        if (!silent && C && C.toast) C.toast('Offline or Bridge not linked — results safe locally.', 'warn');
        return;
      }
      let syncedCount = 0;
      for (const att of this.syncQueue.slice()) {
        try {
          const resp = await C.Cloud.call('submitTypingAttempt', {
            attempt: att,
            generatePdf: this.cfg.generateDrivePdf !== false
          });
          if (resp && resp.ok) {
            att.synced = true;
            att.pdfUrl = resp.pdfUrl || '';
            await TypingDB.put('attempts', att);
            await TypingDB.del('sync_queue', att.attemptId);
            syncedCount++;
            if (this._lastResultAttempt && this._lastResultAttempt.attemptId === att.attemptId) {
              const box = document.getElementById('typ7ResSyncStatus');
              if (box) {
                box.innerHTML = `✅ Synced to Cloud Sheet (Row #${resp.sheetRow || 'OK'})${resp.pdfUrl ? ` • <a href="${esc(resp.pdfUrl)}" target="_blank" rel="noopener" style="color:var(--primary-2);text-decoration:underline;">Open Official PDF ↗</a>` : ''}`;
              }
            }
          }
        } catch (_) {}
      }
      this.attempts = (await TypingDB.getAll('attempts')).sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
      this.syncQueue = await TypingDB.getAll('sync_queue');
      this.updateSyncBadge();
      if (syncedCount > 0 && C && C.toast) C.toast(`Auto-Synced ${syncedCount} Typing Result(s)!`, 'ok', 2400);
    },

    renderHistoryTable() {
      const tb = document.getElementById('typ7HistTbody');
      if (!tb) return;
      if (!this.attempts.length) {
        tb.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-2);padding:18px;">No typing sessions completed yet.</td></tr>';
        return;
      }
      tb.innerHTML = this.attempts.slice(0, 60).map((a) => `
        <tr>
          <td class="col-compact">${esc(String(a.submittedAt || '').slice(0, 16).replace('T', ' '))}</td>
          <td><b>${esc(a.candidateName)}</b> <small>(${esc(a.rollNo)})</small></td>
          <td>${esc(a.passageTitle)}</td>
          <td class="col-compact">${esc(String(a.language || '').toUpperCase())} / ${esc(String(a.level || '').toUpperCase())}</td>
          <td class="col-compact"><b>${a.netWpm} WPM</b></td>
          <td class="col-compact">${a.accuracy}%</td>
          <td class="col-compact">${a.synced ? '<span class="p2-badge p2-badge-free">☁️ Synced</span>' : '<span class="p2-badge p2-badge-lock">💾 Pending</span>'}</td>
        </tr>
      `).join('');
    },

    printCertificate() {
      const a = this._lastResultAttempt;
      if (!a) return;
      const extraCertHtml = this.invokeExt('onBuildCertExtra', { attempt: a, html: '' });
      const w = window.open('', '_blank', 'width=880,height=680');
      if (!w) return;
      w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>TheGuru-ExamO Pro Typing Certificate</title>
        <style>body{font-family:'Noto Sans Devanagari',Arial,sans-serif;padding:28px;color:#0f172a;background:#f8fafc;}
        .cert{max-width:760px;margin:0 auto;background:#fff;border:4px double #1e3a8a;border-radius:18px;padding:28px;}
        .top{display:flex;justify-content:space-between;align-items:center;border-bottom:2.5px solid #14b8a6;padding-bottom:12px;margin-bottom:18px;}
        h1{margin:0;color:#1e3a8a;font-size:26px;} table{width:100%;border-collapse:collapse;margin:16px 0;}
        th,td{border:1px solid #cbd5e1;padding:10px;text-align:center;} th{background:#0f172a;color:#fff;}
        .big{font-size:22px;font-weight:900;color:#0d9488;}
        </style></head><body><div class="cert">
        <div class="top"><div><h1>TheGuru-ExamO</h1><div style="color:#475569;font-weight:700;">Flagship Pro Typing Proficiency Certificate</div></div>
        <div style="text-align:right;font-size:12px;"><b>Date:</b> ${esc(String(a.submittedAt).slice(0, 10))}<br><b>ID:</b> ${esc(a.attemptId)}</div></div>
        <p style="font-size:15px;"><b>CANDIDATE:</b> ${esc(a.candidateName)} &nbsp;&nbsp;|&nbsp;&nbsp; <b>ROLL NO:</b> ${esc(a.rollNo)}</p>
        <p style="font-size:13px;color:#475569;"><b>Lesson/Passage:</b> ${esc(a.passageTitle)} &bull; <b>Language:</b> ${esc(a.language.toUpperCase())} (${esc(a.layout.toUpperCase())}) &bull; <b>Duration:</b> ${a.durationSecs}s</p>
        <table><tr><th>NET SPEED</th><th>GROSS SPEED</th><th>ACCURACY</th><th>KPH</th><th>ERRORS / BS</th></tr>
        <tr><td class="big">${a.netWpm} WPM</td><td class="big">${a.grossWpm} WPM</td><td class="big">${a.accuracy}%</td><td class="big">${a.kph || 0}</td><td>${a.errors} / ${a.backspaces}</td></tr></table>
        ${(extraCertHtml && extraCertHtml.html) ? extraCertHtml.html : ''}
        <p style="font-size:12px;color:#64748b;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:10px;">Verified Offline by TheGuru-ExamO Pro Typing Studio v${TYP_VERSION}</p>
        </div><script>window.print();<\/script></body></html>`);
      w.document.close();
    }
  };

  /* ==================== 5. ADMIN PASSAGE MANAGER & CONTROLS ==================== */
  function renderAdminTypingPassages() {
    const tb = document.getElementById('p4AdminPassTbody');
    if (!tb) return;
    const all = GuruTyping.getAllPassages();
    tb.innerHTML = all.map((p) => {
      const isBuiltin = String(p.id || '').startsWith('BUILTIN_') || String(p.id || '').startsWith('COURSE_');
      const wc = p.wordCount || String(p.text || '').trim().split(/\s+/).filter(Boolean).length;
      return `
        <tr>
          <td><b>${esc(p.title)}</b></td>
          <td class="col-compact">${esc(String(p.language || 'en').toUpperCase())}</td>
          <td class="col-compact">${esc(String(p.level || 'exam').toUpperCase())}</td>
          <td class="col-compact">${wc}w</td>
          <td class="col-compact">${isBuiltin ? '<span class="p2-badge">Built-in</span>' : `<button class="btn btn-rose btn-sm" data-p4-delp="${esc(p.id)}" type="button">🗑️</button>`}</td>
        </tr>
      `;
    }).join('');
    tb.querySelectorAll('[data-p4-delp]').forEach((b) => {
      b.onclick = async () => {
        const id = b.getAttribute('data-p4-delp');
        if (!confirm('Delete this typing passage?')) return;
        await TypingDB.del('passages', id);
        GuruTyping.localPassages = await TypingDB.getAll('passages');
        GuruTyping.cloudPassages = GuruTyping.cloudPassages.filter((x) => x.id !== id);
        const C = getC();
        if (C && C.AppState.bridgeUrl) await C.Cloud.call('deleteTypingPassage', { passageId: id }).catch(() => {});
        renderAdminTypingPassages();
      };
    });
  }

  function mountAdminTypingControlCard() {
    const pane = document.getElementById('pane-controls');
    if (!pane || document.getElementById('p4TypingAdminCard')) return;

    const card = document.createElement('div');
    card.id = 'p4TypingAdminCard';
    card.className = 'adm-card v7-glass-card';
    card.style.borderColor = 'rgba(20, 184, 166, 0.48)';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">⌨️ v7.0 Pro Typing Studio — Controls &amp; Passage Manager</h3>
        <button class="btn btn-emerald btn-sm" id="p4BtnTestOpenTyp" type="button">🚀 Open Typing Studio</button>
      </div>
      <div class="form-grid" style="margin-bottom:12px;">
        <label class="toggle-row" style="margin:0;"><span>📖 Allow Guided Practice &amp; 10-Finger Hand</span><input type="checkbox" id="p4ChkTypPrac"></label>
        <label class="toggle-row" style="margin:0;"><span>👁️ Show Live WPM During Exam</span><input type="checkbox" id="p4ChkTypLiveWpm"></label>
        <div class="field">
          <label>Default Giant Font Size (px)</label>
          <input class="inp" id="p4InpFontPx" type="number" min="22" max="52">
        </div>
        <div class="field">
          <label>Default Key Sound</label>
          <select class="sel" id="p4SelSound">
            <option value="thock">🔊 Mechanical Thock</option>
            <option value="click">🔈 Soft Click</option>
            <option value="mute">🔇 Muted</option>
          </select>
        </div>
        <div class="field"><label>Passing English WPM</label><input class="inp" id="p4InpPassEn" type="number" min="10" max="120"></div>
        <div class="field"><label>Passing Hindi WPM</label><input class="inp" id="p4InpPassHi" type="number" min="10" max="100"></div>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:10px;">
        <h4 style="margin:0 0 8px;font-size:0.88rem;">➕ Add New Lesson / Passage (Syncs to Cloud Typing_Passages)</h4>
        <div class="form-grid" style="margin-bottom:8px;">
          <div class="field"><label>Title *</label><input class="inp" id="p4InpPassTitle" placeholder="e.g. Rajasthan High Court LDC 01"></div>
          <div class="field"><label>Language</label><select class="sel" id="p4SelPassLang"><option value="en">🇬🇧 English</option><option value="hi">🇮🇳 Hindi Unicode</option></select></div>
          <div class="field"><label>Track</label><select class="sel" id="p4SelPassLvl"><option value="course">🎯 Character Course</option><option value="easy">🌱 Easy</option><option value="exam" selected>🏛️ Exam</option><option value="advanced">🔥 Advanced</option></select></div>
          <div class="field"><label>Category</label><input class="inp" id="p4InpPassCat" placeholder="SSC / DSSSB / High Court"></div>
        </div>
        <textarea class="inp" id="p4TxtPassBody" rows="3" placeholder="Paste full English or Hindi text here..."></textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button class="btn btn-3d btn-sm" id="p4BtnSavePassage" type="button">💾 Save &amp; Sync Passage</button>
          <button class="btn btn-ghost btn-sm" id="p4BtnLoadTxtFile" type="button">📄 Load .TXT</button>
          <input type="file" id="p4TxtFileInp" accept=".txt" class="hidden">
        </div>
      </div>

      <div class="tbl-wrap" style="margin-top:10px;max-height:200px;overflow:auto;">
        <table class="data-tbl">
          <thead><tr><th>Lesson / Passage</th><th class="col-compact">Lang</th><th class="col-compact">Track</th><th class="col-compact">Words</th><th class="col-compact">Action</th></tr></thead>
          <tbody id="p4AdminPassTbody"></tbody>
        </table>
      </div>
    `;
    pane.appendChild(card);

    document.getElementById('p4ChkTypPrac').checked = GuruTyping.cfg.allowPracticeMode !== false;
    document.getElementById('p4ChkTypLiveWpm').checked = GuruTyping.cfg.showLiveWpmInExam !== false;
    document.getElementById('p4InpFontPx').value = GuruTyping.cfg.fontSizePx || 32;
    document.getElementById('p4SelSound').value = GuruTyping.cfg.soundMode || 'thock';
    document.getElementById('p4InpPassEn').value = GuruTyping.cfg.passWpmEn || 35;
    document.getElementById('p4InpPassHi').value = GuruTyping.cfg.passWpmHi || 30;

    const saveCfg = async () => {
      GuruTyping.cfg.allowPracticeMode = document.getElementById('p4ChkTypPrac').checked;
      GuruTyping.cfg.showLiveWpmInExam = document.getElementById('p4ChkTypLiveWpm').checked;
      GuruTyping.cfg.fontSizePx = Math.max(22, Math.min(52, Number(document.getElementById('p4InpFontPx').value || 32)));
      GuruTyping.cfg.soundMode = document.getElementById('p4SelSound').value;
      GuruTyping.cfg.passWpmEn = Number(document.getElementById('p4InpPassEn').value || 35);
      GuruTyping.cfg.passWpmHi = Number(document.getElementById('p4InpPassHi').value || 30);
      await TypingDB.setMeta('typing_cfg_v7', GuruTyping.cfg);
      const C = getC();
      if (C && C.toast) C.toast('Pro Typing setting saved!', 'ok', 1800);
    };
    ['p4ChkTypPrac', 'p4ChkTypLiveWpm', 'p4InpFontPx', 'p4SelSound', 'p4InpPassEn', 'p4InpPassHi'].forEach((id) => {
      document.getElementById(id).onchange = saveCfg;
    });

    document.getElementById('p4BtnTestOpenTyp').onclick = () => GuruTyping.open();
    document.getElementById('p4BtnLoadTxtFile').onclick = () => document.getElementById('p4TxtFileInp').click();
    document.getElementById('p4TxtFileInp').onchange = async (e) => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      document.getElementById('p4TxtPassBody').value = (await f.text()).trim();
      if (!document.getElementById('p4InpPassTitle').value.trim()) document.getElementById('p4InpPassTitle').value = f.name.replace(/\.txt$/i, '');
    };
    document.getElementById('p4BtnSavePassage').onclick = async () => {
      const C = getC();
      const title = document.getElementById('p4InpPassTitle').value.trim();
      const text = document.getElementById('p4TxtPassBody').value.trim();
      if (!title || text.length < 15) {
        if (C && C.toast) C.toast('Enter title and at least 15 chars.', 'warn');
        return;
      }
      const passage = {
        id: 'TYP_' + Date.now().toString(36).toUpperCase(),
        title,
        language: document.getElementById('p4SelPassLang').value,
        level: document.getElementById('p4SelPassLvl').value,
        category: document.getElementById('p4InpPassCat').value.trim() || 'Custom',
        wordCount: text.split(/\s+/).filter(Boolean).length,
        text,
        updatedAt: new Date().toISOString()
      };
      await TypingDB.put('passages', passage);
      GuruTyping.localPassages = await TypingDB.getAll('passages');
      if (C && C.AppState.bridgeUrl && navigator.onLine) {
        const r = await C.Cloud.call('saveTypingPassage', { passage });
        if (r && r.ok) C.toast('Saved & synced to Cloud Typing_Passages!', 'ok');
      }
      document.getElementById('p4InpPassTitle').value = '';
      document.getElementById('p4TxtPassBody').value = '';
      renderAdminTypingPassages();
    };
    renderAdminTypingPassages();
  }

  async function bootTypingV7() {
    await GuruTyping.initData();
    mountAdminTypingControlCard();

    const OS = getOS();
    if (OS && OS.bus) {
      OS.bus.on('view:change', (v) => { if (v === 'admin') mountAdminTypingControlCard(); });
      OS.bus.on('cloud:beforePublish', (payload) => { payload.typingConfig = GuruTyping.cfg; });
      OS.bus.on('cloud:bootstrap', (resp) => {
        if (resp && resp.typingConfig && typeof resp.typingConfig === 'object') {
          GuruTyping.cfg = Object.assign({}, DEFAULT_TYP_CFG, resp.typingConfig);
          TypingDB.setMeta('typing_cfg_v7', GuruTyping.cfg).catch(() => {});
        }
      });
    }
    window.addEventListener('online', () => { GuruTyping.updateSyncBadge(); GuruTyping.flushSyncQueue(true); });
    window.addEventListener('offline', () => GuruTyping.updateSyncBadge());

    const params = new URLSearchParams(location.search);
    if ((params.get('tab') || '').toLowerCase() === 'typing') {
      setTimeout(() => GuruTyping.open(), 240);
    }
  }

  window.GuruTyping = GuruTyping;

  if (getOS() && getOS().registerModule) {
    getOS().registerModule({
      id: 'phase4-typing',
      name: 'Pro Typing Studio v7.0',
      version: TYP_VERSION,
      open: () => GuruTyping.open(),
      init: () => bootTypingV7()
    });
  } else {
    bootTypingV7();
  }
})();
