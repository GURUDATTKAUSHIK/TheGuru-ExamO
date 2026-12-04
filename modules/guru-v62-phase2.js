/* ============================================================================
 * TheGuru-ExamO v6.2 — Phase 2 Engine (modules/guru-v62-phase2.js)
 * ============================================================================
 *  1. Dynamic Student Zone Dashboard (Visual Pack Cards + Progress Rings + Open/Proctored)
 *  2. Smart Dynamic Test Launch Studio (Presets 15/25/30/50/100/Full, Auto-Sets,
 *     Custom Range From–To, Unattempted/Wrong/Starred Filters, Practice/Exam Mode, Custom Timer)
 *  3. Mandatory Pre-Test Candidate Name Gate — ALWAYS ENFORCED IN CAPITAL LETTERS
 *  4. Smart Excel (.xlsx) & CSV Student Roster Importer with Auto-Column Detection,
 *     Interactive Column Mapping, Auto Roll Number Generator & Cloud Upsert
 *  5. Admin Per-Pack Freedom Controller (Dynamic Freedom vs Official Locked Exam)
 */
(function () {
  'use strict';

  const DEFAULT_P2_OPTS = {
    alwaysAskName: true,
    allowOpenStudentZone: true,
    defaultPresets: '15,25,30,50,100'
  };

  function getC() { return window.GuruCore; }
  function getE() { return window.GuruExam; }
  function getP() { return window.GuruParser; }
  function getV() { return window.GuruV62; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toCaps(s) {
    return String(s || '').trim().toUpperCase();
  }

  function ensureP2ControlSchema() {
    const C = getC();
    if (!C || !C.AppState || !C.AppState.control) return { opts: DEFAULT_P2_OPTS, packFreedom: {} };
    const ctrl = C.AppState.control;
    if (!ctrl.phase2Opts || typeof ctrl.phase2Opts !== 'object') {
      ctrl.phase2Opts = Object.assign({}, DEFAULT_P2_OPTS);
    }
    if (!ctrl.packFreedom || typeof ctrl.packFreedom !== 'object') {
      ctrl.packFreedom = {};
    }
    return { opts: ctrl.phase2Opts, packFreedom: ctrl.packFreedom };
  }

  function isPackLockedOfficial(packOrSubId) {
    const { packFreedom } = ensureP2ControlSchema();
    return packFreedom[String(packOrSubId || '')] === 'locked';
  }

  function getStoredCandidate() {
    try {
      const raw = localStorage.getItem('guru_v62_candidate');
      const obj = raw ? JSON.parse(raw) : {};
      return {
        name: toCaps(obj.name || ''),
        rollNo: toCaps(obj.rollNo || '')
      };
    } catch (_) {
      return { name: '', rollNo: '' };
    }
  }

  function saveStoredCandidate(name, rollNo) {
    const clean = { name: toCaps(name), rollNo: toCaps(rollNo) };
    try { localStorage.setItem('guru_v62_candidate', JSON.stringify(clean)); } catch (_) {}
    updateCandidatePill();
    return clean;
  }

  function bindCapsField(el) {
    if (!el || el.dataset.p2CapsBound) return;
    el.dataset.p2CapsBound = '1';
    el.classList.add('p2-caps-input');
    el.addEventListener('input', () => {
      const pos = el.selectionStart;
      const up = el.value.toUpperCase();
      if (el.value !== up) {
        el.value = up;
        try { el.setSelectionRange(pos, pos); } catch (_) {}
      }
    });
  }

  function makeBrandPill() {
    const V = getV();
    if (V && V.BrandGuard && V.BrandGuard.createBrandPill) {
      return V.BrandGuard.createBrandPill();
    }
    const sp = document.createElement('span');
    sp.className = 'guru-perm-brand';
    sp.innerHTML = '<span class="guru-perm-brand-txt">TheGuru-ExamO</span>';
    return sp;
  }

  /* ==================== 1. MANDATORY CAPITAL-LETTERS CANDIDATE NAME GATE ==================== */
  const NameGate = {
    _resolver: null,

    ensureModal() {
      if (document.getElementById('p2NameGateModal')) return;
      const bg = document.createElement('div');
      bg.id = 'p2NameGateModal';
      bg.className = 'modal-bg hidden';
      bg.innerHTML = `
        <div class="p2-name-card" role="dialog" aria-modal="true" aria-label="Candidate Name Entry">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
            <span id="p2NameBrandSlot"></span>
            <button class="btn btn-ghost btn-sm" id="p2NameCloseBtn" type="button">✕</button>
          </div>
          <h3 style="margin:0 0 4px;font-size:1.15rem;">👤 Candidate Details (Before Starting Test)</h3>
          <div id="p2NameTestMeta" style="font-size:0.8rem;color:var(--text-2);font-weight:700;margin-bottom:14px;"></div>
          <div class="field" style="margin-bottom:10px;">
            <label>CANDIDATE FULL NAME (AUTO CAPITAL LETTERS) *</label>
            <input class="inp p2-caps-input" id="p2NameInp" placeholder="TYPE YOUR FULL NAME" autocomplete="name">
          </div>
          <div class="field" style="margin-bottom:12px;">
            <label>ROLL NUMBER / ID (OPTIONAL)</label>
            <input class="inp p2-caps-input" id="p2RollInp" placeholder="E.G. 101 OR LEAVE BLANK" autocomplete="off">
          </div>
          <div id="p2NameErr" style="color:var(--rose);font-size:0.8rem;font-weight:800;margin-bottom:10px;min-height:18px;"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-ghost" id="p2NameCancelBtn" type="button">Cancel</button>
            <button class="btn btn-3d" id="p2NameConfirmBtn" style="flex:1;" type="button">🚀 Confirm &amp; Start Test</button>
          </div>
        </div>
      `;
      document.body.appendChild(bg);
      document.getElementById('p2NameBrandSlot').appendChild(makeBrandPill());
      bindCapsField(document.getElementById('p2NameInp'));
      bindCapsField(document.getElementById('p2RollInp'));

      const cancel = () => {
        bg.classList.add('hidden');
        if (this._resolver) { const r = this._resolver; this._resolver = null; r(null); }
      };
      const confirmOk = () => {
        const nm = toCaps(document.getElementById('p2NameInp').value);
        const rn = toCaps(document.getElementById('p2RollInp').value);
        const err = document.getElementById('p2NameErr');
        if (nm.length < 2) {
          err.textContent = 'Please enter your full name (at least 2 letters).';
          document.getElementById('p2NameInp').focus();
          return;
        }
        err.textContent = '';
        saveStoredCandidate(nm, rn);
        bg.classList.add('hidden');
        if (this._resolver) { const r = this._resolver; this._resolver = null; r({ name: nm, rollNo: rn || 'SELF' }); }
      };

      document.getElementById('p2NameCloseBtn').onclick = cancel;
      document.getElementById('p2NameCancelBtn').onclick = cancel;
      document.getElementById('p2NameConfirmBtn').onclick = confirmOk;
      document.getElementById('p2NameInp').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); confirmOk(); }
      });
      document.getElementById('p2RollInp').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); confirmOk(); }
      });
    },

    ask(testTitle, qCount, prefillStudent) {
      this.ensureModal();
      const stored = getStoredCandidate();
      const preName = toCaps((prefillStudent && prefillStudent.name) || stored.name);
      const preRoll = toCaps((prefillStudent && prefillStudent.rollNo) || stored.rollNo);

      document.getElementById('p2NameTestMeta').textContent = `${testTitle || 'Assessment'} • ${qCount || 0} Questions`;
      document.getElementById('p2NameInp').value = preName;
      document.getElementById('p2RollInp').value = preRoll === 'SELF' ? '' : preRoll;
      document.getElementById('p2NameErr').textContent = '';

      const bg = document.getElementById('p2NameGateModal');
      bg.classList.remove('hidden');
      setTimeout(() => {
        const inp = document.getElementById('p2NameInp');
        if (inp) { inp.focus(); inp.select(); }
      }, 60);

      return new Promise((resolve) => { this._resolver = resolve; });
    }
  };

  /* ==================== 2. SUBJECT HISTORY & PROGRESS CALCULATOR ==================== */
  function getSubjectProgress(sub) {
    const C = getC();
    const qs = C.getVisibleQuestionsForSubject(sub);
    const total = qs.length;
    if (!total) return { total: 0, attempted: 0, pct: 0, bestScore: null, wrongIds: new Set(), attemptedIds: new Set() };

    const attemptedIds = new Set();
    const correctIds = new Set();
    const wrongIds = new Set();
    let bestScore = null;

    const attempts = (C.AppState.attempts || []).filter((a) =>
      String(a.subjectName || '').toLowerCase() === String(sub.name || '').toLowerCase()
    );
    attempts.forEach((a) => {
      const p = Number(a.percent || 0);
      if (bestScore === null || p > bestScore) bestScore = p;
      (a.items || []).forEach((it) => {
        const qid = it.id || (it.rawQ && it.rawQ.id);
        if (!qid) return;
        attemptedIds.add(qid);
        if (it.result === 'correct') {
          correctIds.add(qid);
          wrongIds.delete(qid);
        } else if (it.result === 'wrong' || it.result === 'skipped') {
          if (!correctIds.has(qid)) wrongIds.add(qid);
        }
      });
    });

    const pct = Math.min(100, Math.round((attemptedIds.size / total) * 100));
    return { total, attempted: attemptedIds.size, pct, bestScore, wrongIds, attemptedIds };
  }

  /* ==================== 3. DYNAMIC TEST LAUNCH STUDIO MODAL ==================== */
  const LaunchStudio = {
    _ctx: null,

    ensureModal() {
      if (document.getElementById('p2LaunchModal')) return;
      const bg = document.createElement('div');
      bg.id = 'p2LaunchModal';
      bg.className = 'modal-bg hidden';
      bg.innerHTML = `
        <div class="p2-studio-card" role="dialog" aria-modal="true" aria-label="Dynamic Test Launch Studio">
          <div class="p2-studio-hdr">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span id="p2StudioBrandSlot"></span>
              <div>
                <h3 id="p2StudioTitle" style="margin:0;font-size:1.1rem;">Dynamic Test Studio</h3>
                <div id="p2StudioSub" style="font-size:0.78rem;color:var(--text-2);font-weight:700;"></div>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" id="p2StudioClose" type="button">✕ Close</button>
          </div>

          <div class="p2-studio-block">
            <div class="p2-studio-block-title">1. Filter Questions (Unit &amp; Smart Selection)</div>
            <div class="form-grid">
              <div class="field">
                <label>Unit / Chapter</label>
                <select class="sel" id="p2StUnitSel"></select>
              </div>
              <div class="field">
                <label>Smart Question Filter</label>
                <select class="sel" id="p2StFilterSel">
                  <option value="all">All Questions in Pack</option>
                  <option value="unattempted">🆕 Only Unattempted Questions</option>
                  <option value="wrong">🎯 Only Wrong / Weak Revision</option>
                  <option value="starred">⭐ Only Starred / Bookmarked</option>
                </select>
              </div>
            </div>
          </div>

          <div class="p2-studio-block">
            <div class="p2-studio-block-title">2. Choose How Many Questions (Zero Static Lock!)</div>
            <div class="p2-preset-row" id="p2PresetRow"></div>
            <div class="form-grid" style="margin-top:10px;">
              <div class="field">
                <label>Selection Method</label>
                <select class="sel" id="p2StSliceType">
                  <option value="set">Smart Set (Auto-Divided Sets)</option>
                  <option value="count">Custom Question Count (Random / Sequential)</option>
                  <option value="range">Custom Range (From Q# to Q#)</option>
                </select>
              </div>
              <div class="field" id="p2CountField">
                <label>Custom Question Count</label>
                <input class="inp" id="p2StCustomCount" type="number" min="1" value="30">
              </div>
              <div class="field hidden" id="p2RangeFromField">
                <label>From Question #</label>
                <input class="inp" id="p2StRangeFrom" type="number" min="1" value="1">
              </div>
              <div class="field hidden" id="p2RangeToField">
                <label>To Question #</label>
                <input class="inp" id="p2StRangeTo" type="number" min="1" value="50">
              </div>
            </div>
            <div id="p2SetsWrap">
              <div style="font-size:0.74rem;font-weight:800;color:var(--text-2);margin-top:8px;">Pick Any Set:</div>
              <div class="p2-sets-strip" id="p2SetsStrip"></div>
            </div>
          </div>

          <div class="p2-studio-block">
            <div class="p2-studio-block-title">3. Test Mode, Timer &amp; Shuffle Controls</div>
            <div class="form-grid">
              <div class="field">
                <label>Assessment Mode</label>
                <select class="sel" id="p2StModeSel">
                  <option value="exam">⚡ Strict CBT Exam Mode (Timer + Scorecard)</option>
                  <option value="practice">📖 Practice / Learning Mode (Instant Answer + Exp)</option>
                </select>
              </div>
              <div class="field">
                <label>Timer Option</label>
                <select class="sel" id="p2StTimerSel">
                  <option value="auto">Auto (Default 1 min / Q)</option>
                  <option value="custom">Custom Minutes</option>
                  <option value="none">Relaxed (No Timer)</option>
                </select>
              </div>
              <div class="field hidden" id="p2CustomMinsField">
                <label>Custom Timer (Minutes)</label>
                <input class="inp" id="p2StCustomMins" type="number" min="1" max="360" value="30">
              </div>
            </div>
            <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-size:0.82rem;font-weight:700;">
              <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="p2StShuffleQ" checked> Shuffle Questions</label>
              <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="p2StShuffleO"> Shuffle Options</label>
              <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="p2StFs" checked> Fullscreen CBT View</label>
            </div>
          </div>

          <div class="p2-summary-strip">
            <span id="p2SummaryText">Ready: 0 Questions</span>
            <button class="btn btn-3d" id="p2StudioStartBtn" type="button">🚀 Launch Customized Test</button>
          </div>
        </div>
      `;
      document.body.appendChild(bg);
      document.getElementById('p2StudioBrandSlot').appendChild(makeBrandPill());

      document.getElementById('p2StudioClose').onclick = () => bg.classList.add('hidden');
      bg.addEventListener('click', (e) => { if (e.target === bg) bg.classList.add('hidden'); });

      ['p2StUnitSel', 'p2StFilterSel', 'p2StSliceType', 'p2StCustomCount', 'p2StRangeFrom', 'p2StRangeTo', 'p2StModeSel', 'p2StTimerSel', 'p2StCustomMins'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => this.recalc());
        if (el) el.addEventListener('change', () => this.recalc());
      });

      document.getElementById('p2StudioStartBtn').onclick = () => this.launchSelected();
    },

    open(sub, options = {}) {
      this.ensureModal();
      const C = getC();
      const allQs = C.getVisibleQuestionsForSubject(sub);
      if (!allQs.length) {
        C.toast('This pack has 0 active questions.', 'warn');
        return;
      }

      const prog = getSubjectProgress(sub);
      const { opts } = ensureP2ControlSchema();
      const presetNums = String(opts.defaultPresets || '15,25,30,50,100')
        .split(',').map((n) => Number(n.trim())).filter((n) => n > 0 && n < allQs.length);

      this._ctx = {
        sub,
        allQs,
        prog,
        selectedSetIdx: 0,
        presetSize: presetNums.includes(30) ? 30 : (presetNums[0] || allQs.length),
        isProctored: !!options.isProctored,
        student: options.student || null
      };

      document.getElementById('p2StudioTitle').textContent = sub.name;
      document.getElementById('p2StudioSub').textContent = `${allQs.length} Total Questions • ${prog.pct}% Attempted${prog.bestScore !== null ? ' • Best: ' + prog.bestScore + '%' : ''}`;

      // Populate Units
      const units = Array.from(new Set(allQs.map((q) => q.unit || 'UNIT 01')));
      const uSel = document.getElementById('p2StUnitSel');
      uSel.innerHTML = `<option value="ALL">All Units (${allQs.length} Qs)</option>` +
        units.map((u) => {
          const cnt = allQs.filter((q) => (q.unit || 'UNIT 01') === u).length;
          return `<option value="${esc(u)}">${esc(u)} (${cnt} Qs)</option>`;
        }).join('');

      // Populate Smart Filters with live counts
      const fSel = document.getElementById('p2StFilterSel');
      const unattCnt = allQs.filter((q) => !prog.attemptedIds.has(q.id)).length;
      const wrongCnt = allQs.filter((q) => prog.wrongIds.has(q.id)).length;
      const starCnt = allQs.filter((q) => !!(C.AppState.bookmarks && C.AppState.bookmarks[q.id])).length;
      fSel.innerHTML = `
        <option value="all">All Questions (${allQs.length})</option>
        <option value="unattempted">🆕 Only Unattempted (${unattCnt})</option>
        <option value="wrong">🎯 Wrong / Weak Revision (${wrongCnt})</option>
        <option value="starred">⭐ Starred / Bookmarked (${starCnt})</option>
      `;

      // Render Preset Chips
      const pRow = document.getElementById('p2PresetRow');
      const chips = presetNums.map((n) => ({ label: `${n} Qs`, val: n }));
      chips.push({ label: `Full Pack (${allQs.length} Qs)`, val: allQs.length });
      pRow.innerHTML = chips.map((ch) =>
        `<button type="button" class="p2-chip-btn${ch.val === this._ctx.presetSize ? ' active' : ''}" data-p2-preset="${ch.val}">${esc(ch.label)}</button>`
      ).join('');
      pRow.querySelectorAll('[data-p2-preset]').forEach((b) => {
        b.onclick = () => {
          const v = Number(b.getAttribute('data-p2-preset'));
          this._ctx.presetSize = v;
          this._ctx.selectedSetIdx = 0;
          document.getElementById('p2StCustomCount').value = v;
          if (v >= this.getFilteredPool().length) {
            document.getElementById('p2StSliceType').value = 'count';
          } else {
            document.getElementById('p2StSliceType').value = 'set';
          }
          pRow.querySelectorAll('.p2-chip-btn').forEach((x) => x.classList.toggle('active', x === b));
          this.recalc();
        };
      });

      document.getElementById('p2StSliceType').value = allQs.length > 50 ? 'set' : 'count';
      document.getElementById('p2StCustomCount').value = Math.min(30, allQs.length);
      document.getElementById('p2StRangeFrom').value = 1;
      document.getElementById('p2StRangeTo').value = Math.min(50, allQs.length);
      document.getElementById('p2StModeSel').value = options.defaultMode || 'exam';
      document.getElementById('p2StTimerSel').value = 'auto';

      this.recalc();
      document.getElementById('p2LaunchModal').classList.remove('hidden');
    },

    getFilteredPool() {
      const C = getC();
      if (!this._ctx) return [];
      const u = document.getElementById('p2StUnitSel').value;
      const flt = document.getElementById('p2StFilterSel').value;
      let pool = this._ctx.allQs;
      if (u && u !== 'ALL') pool = pool.filter((q) => (q.unit || 'UNIT 01') === u);
      if (flt === 'unattempted') pool = pool.filter((q) => !this._ctx.prog.attemptedIds.has(q.id));
      else if (flt === 'wrong') pool = pool.filter((q) => this._ctx.prog.wrongIds.has(q.id));
      else if (flt === 'starred') pool = pool.filter((q) => !!(C.AppState.bookmarks && C.AppState.bookmarks[q.id]));
      return pool;
    },

    getChosenQuestions() {
      const pool = this.getFilteredPool();
      if (!pool.length) return [];
      const sliceType = document.getElementById('p2StSliceType').value;

      if (sliceType === 'range') {
        const from = Math.max(1, Math.min(pool.length, Number(document.getElementById('p2StRangeFrom').value || 1)));
        const to = Math.max(from, Math.min(pool.length, Number(document.getElementById('p2StRangeTo').value || pool.length)));
        return pool.slice(from - 1, to);
      }

      if (sliceType === 'set') {
        const sz = Math.max(1, Number(this._ctx.presetSize || document.getElementById('p2StCustomCount').value || 30));
        const totalSets = Math.max(1, Math.ceil(pool.length / sz));
        const idx = Math.min(this._ctx.selectedSetIdx || 0, totalSets - 1);
        return pool.slice(idx * sz, (idx + 1) * sz);
      }

      // Custom count
      const cnt = Math.max(1, Math.min(pool.length, Number(document.getElementById('p2StCustomCount').value || pool.length)));
      const copy = pool.slice();
      if (document.getElementById('p2StShuffleQ').checked) {
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
      }
      return copy.slice(0, cnt);
    },

    recalc() {
      if (!this._ctx) return;
      const pool = this.getFilteredPool();
      const sliceType = document.getElementById('p2StSliceType').value;
      const timerType = document.getElementById('p2StTimerSel').value;

      document.getElementById('p2CountField').classList.toggle('hidden', sliceType === 'range');
      document.getElementById('p2RangeFromField').classList.toggle('hidden', sliceType !== 'range');
      document.getElementById('p2RangeToField').classList.toggle('hidden', sliceType !== 'range');
      document.getElementById('p2SetsWrap').classList.toggle('hidden', sliceType !== 'set');
      document.getElementById('p2CustomMinsField').classList.toggle('hidden', timerType !== 'custom');

      if (sliceType === 'set') {
        const sz = Math.max(1, Number(document.getElementById('p2StCustomCount').value || this._ctx.presetSize || 30));
        this._ctx.presetSize = sz;
        const totalSets = Math.max(1, Math.ceil(pool.length / sz));
        if (this._ctx.selectedSetIdx >= totalSets) this._ctx.selectedSetIdx = 0;
        const strip = document.getElementById('p2SetsStrip');
        const html = [];
        for (let i = 0; i < totalSets; i++) {
          const a = i * sz + 1;
          const b = Math.min(pool.length, (i + 1) * sz);
          html.push(`<button type="button" class="p2-chip-btn${i === this._ctx.selectedSetIdx ? ' active' : ''}" data-p2-set="${i}">Set ${i + 1} (Q${a}–${b})</button>`);
        }
        strip.innerHTML = html.join('') || '<span style="font-size:0.78rem;color:var(--text-2);">0 matching questions</span>';
        strip.querySelectorAll('[data-p2-set]').forEach((btn) => {
          btn.onclick = () => {
            this._ctx.selectedSetIdx = Number(btn.getAttribute('data-p2-set'));
            this.recalc();
          };
        });
      }

      const chosen = this.getChosenQuestions();
      const mode = document.getElementById('p2StModeSel').value;
      const secPerQ = Number((getC().AppState.boss && getC().AppState.boss.secPerQ) || 60);
      const minsLabel = timerType === 'none'
        ? 'No Timer'
        : timerType === 'custom'
          ? (Number(document.getElementById('p2StCustomMins').value || 30) + ' mins')
          : (Math.max(1, Math.round((chosen.length * secPerQ) / 60)) + ' mins');

      document.getElementById('p2SummaryText').textContent =
        chosen.length
          ? `Ready: ${chosen.length} Questions • ${mode === 'practice' ? 'Practice Mode' : 'CBT Exam'} • ${minsLabel}`
          : '0 questions match this filter — switch filter to All Questions.';
      document.getElementById('p2StudioStartBtn').disabled = chosen.length === 0;
    },

    launchSelected() {
      const C = getC();
      const E = getE();
      if (!this._ctx || !E) return;
      const chosen = this.getChosenQuestions();
      if (!chosen.length) { C.toast('No questions matched this filter.', 'warn'); return; }

      const mode = document.getElementById('p2StModeSel').value;
      const timerType = document.getElementById('p2StTimerSel').value;
      const customMins = Number(document.getElementById('p2StCustomMins').value || 30);
      const shufQ = document.getElementById('p2StShuffleQ').checked;
      const shufO = document.getElementById('p2StShuffleO').checked;
      const useFs = document.getElementById('p2StFs').checked && mode === 'exam';
      const sliceType = document.getElementById('p2StSliceType').value;

      // Sync global shuffle toggles cleanly for ExamEngine
      if (document.getElementById('chkShuffleQ')) document.getElementById('chkShuffleQ').checked = shufQ;
      if (document.getElementById('chkShuffleO')) document.getElementById('chkShuffleO').checked = shufO;

      // Temporarily apply custom timer settings on Boss config, restored immediately after launch
      const prevTimerMode = C.AppState.boss.timerMode;
      const prevFixedMins = C.AppState.boss.fixedExamMins;
      if (timerType === 'none') {
        C.AppState.boss.timerMode = 'none';
      } else if (timerType === 'custom') {
        C.AppState.boss.timerMode = 'overall';
        C.AppState.boss.fixedExamMins = customMins;
      } else {
        C.AppState.boss.timerMode = 'overall';
        C.AppState.boss.fixedExamMins = 0;
      }

      const tag = sliceType === 'set'
        ? `Set ${(this._ctx.selectedSetIdx || 0) + 1}`
        : sliceType === 'range'
          ? `Q${document.getElementById('p2StRangeFrom').value}–Q${document.getElementById('p2StRangeTo').value}`
          : `${chosen.length} Qs`;

      document.getElementById('p2LaunchModal').classList.add('hidden');

      E.launch({
        subjectName: this._ctx.sub.name,
        title: `${this._ctx.sub.name} — ${tag}`,
        questions: chosen,
        mode,
        isStudent: !!this._ctx.isProctored,
        student: this._ctx.student || null,
        forceFullscreen: useFs && C.AppState.control.features.proFullscreenLock !== false
      });

      // Restore timer defaults right after ExamEngine snapshots them
      setTimeout(() => {
        C.AppState.boss.timerMode = prevTimerMode;
        C.AppState.boss.fixedExamMins = prevFixedMins;
      }, 200);
    }
  };

  /* ==================== 4. ENHANCED DYNAMIC STUDENT ZONE UI ==================== */
  let activeStudentTab = 'dynamic';

  function updateCandidatePill() {
    const pill = document.getElementById('p2CandPillText');
    if (!pill) return;
    const C = getC();
    const stu = (C && C.AppState && C.AppState.verifiedStudent) || getStoredCandidate();
    if (stu && stu.name) {
      pill.textContent = toCaps(stu.name) + (stu.rollNo && stu.rollNo !== 'SELF' ? ' • ' + toCaps(stu.rollNo) : '');
    } else {
      pill.textContent = 'SET CANDIDATE NAME';
    }
  }

  function enhanceStudentView() {
    const view = document.getElementById('studentView');
    if (!view || document.getElementById('p2StudentShell')) return;

    const origGate = view.querySelector('.student-gate-card');
    if (!origGate) return;

    const shell = document.createElement('div');
    shell.id = 'p2StudentShell';
    shell.className = 'p2-stu-shell';

    shell.innerHTML = `
      <div class="p2-stu-hero">
        <div>
          <div class="hero-badge" style="background:rgba(255,255,255,0.16);color:#bae6fd;margin-bottom:6px;">🎓 SMART STUDENT ASSESSMENT HUB</div>
          <h2>Dynamic Practice &amp; Proctored CBT Zone</h2>
          <p>Choose any Question Pack with complete freedom (15, 25, 30, 50, Custom Sets, Range &amp; Weak-Q Revision) — or enter your Official Proctored Exam with Roll &amp; PIN.</p>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;">
          <button type="button" class="p2-cand-pill" id="p2BtnEditCand" title="Click to change candidate name">
            <span>👤</span>
            <span id="p2CandPillText">SET CANDIDATE NAME</span>
            <span style="opacity:0.8;">✏️</span>
          </button>
        </div>
      </div>

      <div class="p2-mode-tabs">
        <button type="button" class="p2-mode-tab active" data-p2-stutab="dynamic">⚡ Dynamic Pack Library (Custom Sets &amp; Practice)</button>
        <button type="button" class="p2-mode-tab" data-p2-stutab="proctored">🔒 Official Proctored Exam (Roll No + PIN)</button>
      </div>

      <div id="p2StuDynamicPane">
        <div class="p2-pack-toolbar">
          <div style="font-weight:800;font-size:0.94rem;">📚 Available Question Packs (<span id="p2PackTotalCnt">0</span>)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input class="inp responsive-inp-md" id="p2PackSearch" type="search" placeholder="Search subject or pack...">
            <button class="btn btn-ghost btn-sm" id="p2BtnRefreshPacks" type="button">🔄 Refresh</button>
          </div>
        </div>
        <div id="p2StuResumeSlot" style="margin-top:10px;"></div>
        <div class="p2-pack-grid" id="p2StuPackGrid" style="margin-top:12px;"></div>
      </div>

      <div id="p2StuProctoredPane" class="hidden"></div>
    `;

    // Move original Proctored Gate Card cleanly into #p2StuProctoredPane (100% preserved!)
    origGate.parentNode.insertBefore(shell, origGate);
    document.getElementById('p2StuProctoredPane').appendChild(origGate);

    // Tab switching
    shell.querySelectorAll('[data-p2-stutab]').forEach((btn) => {
      btn.onclick = () => {
        activeStudentTab = btn.getAttribute('data-p2-stutab');
        shell.querySelectorAll('[data-p2-stutab]').forEach((b) => b.classList.toggle('active', b === btn));
        document.getElementById('p2StuDynamicPane').classList.toggle('hidden', activeStudentTab !== 'dynamic');
        document.getElementById('p2StuProctoredPane').classList.toggle('hidden', activeStudentTab !== 'proctored');
        if (activeStudentTab === 'dynamic') renderStudentPackCards();
      };
    });

    document.getElementById('p2BtnEditCand').onclick = async () => {
      await NameGate.ask('Candidate Profile Update', 0, null);
      updateCandidatePill();
    };

    document.getElementById('p2PackSearch').addEventListener('input', () => renderStudentPackCards());
    document.getElementById('p2BtnRefreshPacks').onclick = async () => {
      const C = getC();
      if (C && C.Cloud && C.AppState.bridgeUrl) {
        await C.Cloud.bootstrap();
      }
      renderStudentPackCards();
      if (C && C.toast) C.toast('Student packs refreshed!', 'ok', 1600);
    };

    // Upgrade Proctored Start button: if selected pack is NOT locked, allow Launch Studio OR direct full paper
    const origStartBtn = document.getElementById('btnStuStartExam');
    if (origStartBtn && !origStartBtn.dataset.p2Enhanced) {
      origStartBtn.dataset.p2Enhanced = '1';
      const dynBtn = document.createElement('button');
      dynBtn.id = 'btnStuStartDynamic';
      dynBtn.type = 'button';
      dynBtn.className = 'btn btn-emerald hidden';
      dynBtn.textContent = '🎛️ Customize Set & Start';
      dynBtn.onclick = () => {
        const C = getC();
        if (!C.AppState.verifiedStudent) return;
        const sid = document.getElementById('stuSubjectSel').value;
        const sub = C.getVisibleSubjects().find((s) => s.id === sid);
        if (!sub) return;
        if (isPackLockedOfficial(sub.id) || isPackLockedOfficial(sub.packId)) {
          C.toast('This paper is Locked as an Official Full Exam by Admin.', 'warn');
          return;
        }
        LaunchStudio.open(sub, { isProctored: true, student: C.AppState.verifiedStudent, defaultMode: 'exam' });
      };
      origStartBtn.parentNode.appendChild(dynBtn);

      // Show customize button whenever verified start button becomes visible (unless pack is locked)
      const obs = new MutationObserver(() => {
        const sid = document.getElementById('stuSubjectSel') ? document.getElementById('stuSubjectSel').value : '';
        const locked = isPackLockedOfficial(sid);
        const hidden = origStartBtn.classList.contains('hidden');
        dynBtn.classList.toggle('hidden', hidden || locked);
      });
      obs.observe(origStartBtn, { attributes: true, attributeFilter: ['class'] });
    }

    updateCandidatePill();
    renderStudentPackCards();
  }

  function renderStudentPackCards() {
    const grid = document.getElementById('p2StuPackGrid');
    const C = getC();
    if (!grid || !C) return;

    const { opts } = ensureP2ControlSchema();
    const term = (document.getElementById('p2PackSearch') ? document.getElementById('p2PackSearch').value : '').trim().toLowerCase();

    const localSubs = C.getVisibleSubjects();
    const visPacks = (C.AppState.packs || []).filter((p) => !(C.AppState.control.hiddenPacks || {})[p.packId]);

    // Merge local subjects + not-yet-downloaded cloud packs cleanly
    const cards = [];
    const seenPackIds = new Set();

    localSubs.forEach((sub) => {
      if (sub.packId) seenPackIds.add(sub.packId.toLowerCase());
      const qs = C.getVisibleQuestionsForSubject(sub);
      if (!qs.length) return;
      if (term && !sub.name.toLowerCase().includes(term)) return;
      cards.push({ kind: 'local', id: sub.id, packId: sub.packId || '', title: sub.name, qCount: qs.length, sub });
    });

    visPacks.forEach((p) => {
      if (seenPackIds.has(String(p.packId || '').toLowerCase())) return;
      if (term && !String(p.title || p.packId).toLowerCase().includes(term)) return;
      cards.push({ kind: 'cloud', id: 'PACK_' + p.packId, packId: p.packId, title: p.title || p.packId, qCount: Number(p.questionCount || 0), packMeta: p });
    });

    const cntEl = document.getElementById('p2PackTotalCnt');
    if (cntEl) cntEl.textContent = cards.length;

    // Show Resume banner inside Student Zone too
    const resSlot = document.getElementById('p2StuResumeSlot');
    if (resSlot && C.loadSavedExamSession) {
      const saved = C.loadSavedExamSession();
      if (saved && Array.isArray(saved.questions) && saved.questions.length) {
        resSlot.innerHTML = `<div class="dup-banner" style="margin:0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <span>⏸️ <b>Resume Unfinished Test:</b> ${esc(saved.title)} (Q.${(saved.curIdx || 0) + 1}/${saved.questions.length})</span>
          <button class="btn btn-emerald btn-sm" id="p2BtnResumeStu" type="button">▶ Resume Now</button>
        </div>`;
        document.getElementById('p2BtnResumeStu').onclick = () => { if (getE()) getE().resumeSaved(saved); };
      } else {
        resSlot.innerHTML = '';
      }
    }

    if (!cards.length) {
      grid.innerHTML = `<div class="adm-card" style="grid-column:1/-1;text-align:center;color:var(--text-2);padding:26px;">
        No question packs loaded yet. Go to Practice Portal to load Demo / Cloud Packs or publish from Admin Studio.
      </div>`;
      return;
    }

    const r = 21;
    const circ = 2 * Math.PI * r;

    grid.innerHTML = cards.map((item, idx) => {
      const locked = isPackLockedOfficial(item.id) || isPackLockedOfficial(item.packId) || opts.allowOpenStudentZone === false;
      const prog = item.kind === 'local' ? getSubjectProgress(item.sub) : { pct: 0, attempted: 0, bestScore: null };
      const offset = circ - (circ * prog.pct) / 100;
      const unitsCount = item.kind === 'local'
        ? new Set(C.getVisibleQuestionsForSubject(item.sub).map((q) => q.unit || 'UNIT 01')).size
        : 'Cloud';

      return `
        <div class="p2-pack-card">
          <div class="p2-pack-top">
            <div style="min-width:0;flex:1;">
              <div class="p2-pack-title">${esc(item.title)}</div>
              <div class="p2-pack-meta">
                <span class="p2-badge">📖 ${item.qCount} Qs</span>
                ${item.kind === 'cloud' ? '<span class="p2-badge p2-badge-cloud">☁️ Cloud Pack</span>' : `<span class="p2-badge">🗂️ ${unitsCount} Units</span>`}
                ${locked
                  ? '<span class="p2-badge p2-badge-lock">🔒 Official Locked</span>'
                  : '<span class="p2-badge p2-badge-free">✨ Dynamic Freedom</span>'}
              </div>
            </div>
            <div class="p2-ring-wrap" title="${prog.pct}% Attempted">
              <svg viewBox="0 0 54 54">
                <circle class="p2-ring-bg" cx="27" cy="27" r="${r}"></circle>
                <circle class="p2-ring-fg" cx="27" cy="27" r="${r}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
              </svg>
              <span class="p2-ring-txt">${prog.pct}%</span>
            </div>
          </div>
          <div class="p2-pack-stats">
            <span>Done: ${prog.attempted}/${item.qCount}</span>
            <span>${prog.bestScore !== null ? '🏆 Best: ' + prog.bestScore + '%' : 'Not Attempted Yet'}</span>
          </div>
          <div class="p2-pack-actions">
            ${locked
              ? `<button class="btn btn-gold btn-sm" data-p2-goto-pin="${esc(item.id)}" type="button">🔒 Open With Roll &amp; PIN</button>`
              : `<button class="btn btn-3d btn-sm" data-p2-open-studio="${idx}" type="button">🎛️ Customize &amp; Start</button>
                 <button class="btn btn-ghost btn-sm" data-p2-quick-practice="${idx}" type="button">📖 Quick 25Q</button>`}
          </div>
        </div>
      `;
    }).join('');

    grid._cards = cards;

    grid.querySelectorAll('[data-p2-goto-pin]').forEach((b) => {
      b.onclick = () => {
        const tabBtn = document.querySelector('[data-p2-stutab="proctored"]');
        if (tabBtn) tabBtn.click();
        const sel = document.getElementById('stuSubjectSel');
        if (sel) sel.value = b.getAttribute('data-p2-goto-pin');
      };
    });

    const ensureLoadedSub = async (cardItem) => {
      if (cardItem.kind === 'local') return cardItem.sub;
      let loadedSub = null;
      await C.CenterFX.runSlow('Downloading Cloud Pack: ' + cardItem.title + '...', async () => {
        const resp = await C.Cloud.call('fetchPublishedPack', { packId: cardItem.packId });
        if (resp && resp.ok && resp.cartridge) {
          await C.mergeCartridgeIntoVault(resp.cartridge, resp.meta || cardItem.packMeta);
          C.renderPublicPortal();
          loadedSub = C.AppState.subjects.find((s) => s.id === 'PACK_' + cardItem.packId.replace(/[^A-Za-z0-9_-]+/g, '_').toUpperCase())
            || C.AppState.subjects.find((s) => s.name.toLowerCase() === cardItem.title.toLowerCase());
          return { ok: true };
        }
        return { ok: false, error: (resp && resp.error) || 'Failed to download pack.' };
      });
      renderStudentPackCards();
      return loadedSub;
    };

    grid.querySelectorAll('[data-p2-open-studio]').forEach((b) => {
      b.onclick = async () => {
        const item = grid._cards[Number(b.getAttribute('data-p2-open-studio'))];
        if (!item) return;
        const sub = await ensureLoadedSub(item);
        if (sub) LaunchStudio.open(sub, { isProctored: false, defaultMode: 'exam' });
      };
    });

    grid.querySelectorAll('[data-p2-quick-practice]').forEach((b) => {
      b.onclick = async () => {
        const item = grid._cards[Number(b.getAttribute('data-p2-quick-practice'))];
        if (!item) return;
        const sub = await ensureLoadedSub(item);
        if (!sub) return;
        const qs = C.getVisibleQuestionsForSubject(sub).slice(0, 25);
        getE().launch({
          subjectName: sub.name,
          title: `${sub.name} — Quick 25Q Practice`,
          questions: qs,
          mode: 'practice',
          isStudent: false,
          forceFullscreen: false
        });
      };
    });
  }

  /* ==================== 5. EXCEL (.xlsx) & CSV SMART COLUMN-MAPPED ROSTER IMPORTER ==================== */
  const RosterImporter = {
    rawRows: [],
    headers: [],
    mapping: { name: -1, roll: -1, cls: -1, pin: -1 },

    async readZipEntries(arrayBuffer) {
      const u8 = new Uint8Array(arrayBuffer);
      const dv = new DataView(arrayBuffer);
      let eocd = -1;
      for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) {
        if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
      }
      if (eocd < 0) throw new Error('Invalid Excel (.xlsx) file.');
      const cdSize = dv.getUint32(eocd + 12, true);
      const cdOff = dv.getUint32(eocd + 16, true);
      const dec = new TextDecoder('utf-8');
      const files = {};
      let pos = cdOff;
      while (pos < cdOff + cdSize) {
        if (dv.getUint32(pos, true) !== 0x02014b50) break;
        const compMethod = dv.getUint16(pos + 10, true);
        const compSize = dv.getUint32(pos + 20, true);
        const nameLen = dv.getUint16(pos + 28, true);
        const extraLen = dv.getUint16(pos + 30, true);
        const cmtLen = dv.getUint16(pos + 32, true);
        const lfhOff = dv.getUint32(pos + 42, true);
        const name = dec.decode(u8.subarray(pos + 46, pos + 46 + nameLen));
        pos += 46 + nameLen + extraLen + cmtLen;
        const lNameLen = dv.getUint16(lfhOff + 26, true);
        const lExtraLen = dv.getUint16(lfhOff + 28, true);
        const dataStart = lfhOff + 30 + lNameLen + lExtraLen;
        const slice = u8.subarray(dataStart, dataStart + compSize);
        if (compMethod === 0) {
          files[name] = slice;
        } else if (compMethod === 8 && typeof DecompressionStream !== 'undefined') {
          try {
            const ds = new DecompressionStream('deflate-raw');
            const w = ds.writable.getWriter();
            w.write(slice); w.close();
            files[name] = new Uint8Array(await new Response(ds.readable).arrayBuffer());
          } catch (_) {}
        }
      }
      return files;
    },

    async parseXlsxRows(buf) {
      const entries = await this.readZipEntries(buf);
      const dec = new TextDecoder('utf-8');
      const dp = new DOMParser();
      const shared = [];
      if (entries['xl/sharedStrings.xml']) {
        const sDoc = dp.parseFromString(dec.decode(entries['xl/sharedStrings.xml']), 'application/xml');
        sDoc.querySelectorAll('si').forEach((si) => {
          let t = '';
          si.querySelectorAll('t').forEach((n) => { t += n.textContent || ''; });
          shared.push(t);
        });
      }
      const sheets = Object.keys(entries)
        .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
        .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
      if (!sheets.length) throw new Error('No worksheet found in .xlsx file.');
      const doc = dp.parseFromString(dec.decode(entries[sheets[0]]), 'application/xml');
      const rows = [];
      doc.querySelectorAll('sheetData > row').forEach((rowEl) => {
        const map = {};
        let maxIdx = -1;
        rowEl.querySelectorAll('c').forEach((c) => {
          const ref = c.getAttribute('r') || '';
          const letters = ref.replace(/\d+/g, '');
          let idx = 0;
          for (let i = 0; i < letters.length; i++) idx = idx * 26 + (letters.charCodeAt(i) - 64);
          idx = Math.max(0, idx - 1);
          if (idx > maxIdx) maxIdx = idx;
          const t = c.getAttribute('t') || '';
          let val = '';
          if (t === 's') {
            const vEl = c.querySelector('v');
            val = vEl ? (shared[Number(vEl.textContent)] || '') : '';
          } else if (t === 'inlineStr') {
            c.querySelectorAll('t').forEach((tn) => { val += tn.textContent || ''; });
          } else {
            const vEl = c.querySelector('v');
            val = vEl ? (vEl.textContent || '') : '';
          }
          map[idx] = val.trim();
        });
        if (maxIdx >= 0) {
          const arr = [];
          for (let i = 0; i <= maxIdx; i++) arr.push(map[i] || '');
          if (arr.some(Boolean)) rows.push(arr);
        }
      });
      return rows;
    },

    parseCsvRows(text) {
      const clean = String(text || '').replace(/^\uFEFF/, '');
      const rows = [];
      let row = [], cell = '', inQ = false;
      for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        if (inQ) {
          if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
          else if (ch === '"') inQ = false;
          else cell += ch;
        } else {
          if (ch === '"') inQ = true;
          else if (ch === ',') { row.push(cell.trim()); cell = ''; }
          else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && clean[i + 1] === '\n') i++;
            row.push(cell.trim());
            if (row.some(Boolean)) rows.push(row);
            row = []; cell = '';
          } else cell += ch;
        }
      }
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      return rows;
    },

    autoDetectColumns(headers) {
      const norm = headers.map((h) => String(h || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, ''));
      const find = (patterns) => {
        for (const p of patterns) {
          const i = norm.findIndex((h) => h === p || h.includes(p));
          if (i >= 0) return i;
        }
        return -1;
      };
      const nameIdx = find(['studentname', 'candidatename', 'fullname', 'name', 'student', 'नाम']);
      const rollIdx = find(['rollno', 'rollnumber', 'roll', 'regno', 'regid', 'enrollment', 'srno', 'id', 'अनुक्रमांक']);
      const clsIdx = find(['class', 'batch', 'section', 'course', 'grade', 'कक्षा']);
      const pinIdx = find(['pin', 'password', 'pass', 'otp', 'code', 'पासवर्ड']);
      return {
        name: nameIdx >= 0 ? nameIdx : 0,
        roll: rollIdx,
        cls: clsIdx,
        pin: pinIdx
      };
    },

    buildMappedStudents() {
      const nameCol = Number(document.getElementById('p2MapName').value);
      const rollCol = Number(document.getElementById('p2MapRoll').value);
      const clsCol = Number(document.getElementById('p2MapClass').value);
      const pinCol = Number(document.getElementById('p2MapPin').value);
      const hasHeader = document.getElementById('p2ChkHasHeader').checked;
      const prefix = toCaps(document.getElementById('p2AutoRollPrefix').value);
      const startNum = Math.max(1, Number(document.getElementById('p2AutoRollStart').value || 101));
      const defClass = (document.getElementById('p2DefClassInp').value || '').trim();

      const dataRows = hasHeader ? this.rawRows.slice(1) : this.rawRows;
      const out = [];
      let seq = startNum;

      dataRows.forEach((r) => {
        const rawName = nameCol >= 0 && nameCol < r.length ? String(r[nameCol] || '').trim() : '';
        const name = toCaps(rawName);
        if (!name) return;

        let rollNo = (rollCol >= 0 && rollCol < r.length) ? toCaps(r[rollCol]) : '';
        if (!rollNo) {
          rollNo = prefix ? `${prefix}${String(seq).padStart(3, '0')}` : String(seq);
          seq++;
        }

        const className = (clsCol >= 0 && clsCol < r.length && r[clsCol]) ? String(r[clsCol]).trim() : defClass;
        const pin = (pinCol >= 0 && pinCol < r.length && String(r[pinCol] || '').trim())
          ? String(r[pinCol]).trim()
          : String(Math.floor(100000 + Math.random() * 900000));

        out.push({ rollNo, name, className, pin, attemptsUsed: 0 });
      });
      return out;
    },

    renderPreview() {
      const students = this.buildMappedStudents();
      const box = document.getElementById('p2RosterPreviewBox');
      const tbody = document.getElementById('p2RosterPreviewTbody');
      const stat = document.getElementById('p2RosterMapStat');
      if (!box || !tbody) return;
      box.classList.remove('hidden');

      const rollAuto = Number(document.getElementById('p2MapRoll').value) < 0;
      document.getElementById('p2AutoRollWrap').classList.toggle('hidden', !rollAuto);

      stat.textContent = `Ready to import ${students.length} student(s) (All names auto-converted to CAPITAL LETTERS)`;
      tbody.innerHTML = students.slice(0, 8).map((s, i) => `
        <tr>
          <td class="col-compact">${i + 1}</td>
          <td class="col-compact"><b>${esc(s.rollNo)}</b></td>
          <td><b>${esc(s.name)}</b></td>
          <td class="col-compact">${esc(s.className || '—')}</td>
          <td class="col-compact"><code>${esc(s.pin)}</code></td>
        </tr>
      `).join('') + (students.length > 8 ? `<tr><td colspan="5" style="text-align:center;color:var(--text-2);font-weight:700;">...and ${students.length - 8} more student(s)</td></tr>` : '');
    },

    mountIntoRosterPane() {
      const pane = document.getElementById('pane-roster');
      if (!pane || document.getElementById('p2RosterImportCard')) return;

      const card = document.createElement('div');
      card.id = 'p2RosterImportCard';
      card.className = 'adm-card p2-import-card';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <h3 style="margin:0;">📊 Smart Excel (.xlsx) &amp; CSV Student Sheet Importer</h3>
          <button class="btn btn-ghost btn-sm" id="p2BtnDlStuCsv" type="button">📄 Sample Student CSV</button>
        </div>
        <p style="font-size:0.82rem;color:var(--text-2);margin:0 0 10px;">
          Upload any <b>.XLSX</b> or <b>.CSV</b> student sheet. Columns are auto-detected — confirm which column holds <b>Name</b>, <b>Roll No</b>, <b>Class</b>, and <b>Password/PIN</b>. If your sheet only has Names, Roll Numbers &amp; PINs auto-generate!
        </p>
        <div class="drop-zone" id="p2RosDropZone" style="padding:18px 14px;">
          <div style="font-size:1.5rem;">📥</div>
          <b>Click or Drop Student Excel (.xlsx) / CSV Sheet Here</b>
          <div style="font-size:0.78rem;color:var(--text-2);margin-top:3px;">100% offline parser • Auto CAPITAL LETTERS • Merge or Replace</div>
          <input type="file" id="p2RosFileInp" accept=".xlsx,.csv,.txt" class="hidden">
        </div>

        <div id="p2RosMappingPanel" class="hidden" style="margin-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <strong id="p2RosFileLabel" style="font-size:0.84rem;color:var(--primary-2);"></strong>
            <label style="font-size:0.8rem;font-weight:700;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
              <input type="checkbox" id="p2ChkHasHeader" checked> First Row Contains Column Headings
            </label>
          </div>
          <div class="p2-map-grid">
            <div class="field">
              <label>👤 Student Name Column *</label>
              <select class="sel" id="p2MapName"></select>
            </div>
            <div class="field">
              <label>🔢 Roll Number Column</label>
              <select class="sel" id="p2MapRoll"></select>
            </div>
            <div class="field">
              <label>🏫 Class / Batch Column</label>
              <select class="sel" id="p2MapClass"></select>
            </div>
            <div class="field">
              <label>🔑 Password / PIN Column</label>
              <select class="sel" id="p2MapPin"></select>
            </div>
          </div>

          <div class="p2-auto-roll-box" id="p2AutoRollWrap">
            <div style="font-size:0.78rem;font-weight:800;color:var(--emerald);margin-bottom:6px;">⚡ Auto Roll Number Generator (Active when Roll No column is blank / missing)</div>
            <div class="form-grid">
              <div class="field"><label>Roll Prefix (Blank = Numbers Only)</label><input class="inp p2-caps-input" id="p2AutoRollPrefix" value="GURU" placeholder="E.G. GURU OR BLANK"></div>
              <div class="field"><label>Starting Number</label><input class="inp" id="p2AutoRollStart" type="number" min="1" value="101"></div>
              <div class="field"><label>Default Class / Batch</label><input class="inp" id="p2DefClassInp" placeholder="e.g. Class 10 / Batch A"></div>
            </div>
          </div>

          <div id="p2RosterPreviewBox" class="hidden" style="margin-top:10px;">
            <div id="p2RosterMapStat" style="font-size:0.82rem;font-weight:800;color:var(--emerald);margin-bottom:6px;"></div>
            <div class="tbl-wrap">
              <table class="data-tbl">
                <thead><tr><th class="col-compact">#</th><th class="col-compact">Roll No</th><th>Candidate Name (CAPS)</th><th class="col-compact">Class</th><th class="col-compact">PIN</th></tr></thead>
                <tbody id="p2RosterPreviewTbody"></tbody>
              </table>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px;">
              <select class="tool-sel" id="p2ImportModeSel">
                <option value="merge">Merge with Existing Roster</option>
                <option value="replace">Replace Entire Roster</option>
              </select>
              <button class="btn btn-3d btn-sm" id="p2BtnImportLocal" type="button">✅ Import to Roster</button>
              <button class="btn btn-emerald btn-sm" id="p2BtnImportCloud" type="button">☁️ Import &amp; Sync Live Sheet</button>
              <button class="btn btn-ghost btn-sm" id="p2BtnImportCancel" type="button">Cancel</button>
            </div>
          </div>
        </div>
      `;

      pane.insertBefore(card, pane.firstChild);
      bindCapsField(document.getElementById('p2AutoRollPrefix'));

      const dz = document.getElementById('p2RosDropZone');
      const fi = document.getElementById('p2RosFileInp');
      dz.onclick = () => fi.click();
      dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
      dz.ondragleave = () => dz.classList.remove('over');
      dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); this.handleFile(e.dataTransfer.files[0]); };
      fi.onchange = () => { this.handleFile(fi.files[0]); fi.value = ''; };

      ['p2MapName', 'p2MapRoll', 'p2MapClass', 'p2MapPin', 'p2ChkHasHeader', 'p2AutoRollPrefix', 'p2AutoRollStart', 'p2DefClassInp'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('change', () => this.renderPreview());
          el.addEventListener('input', () => this.renderPreview());
        }
      });

      document.getElementById('p2BtnDlStuCsv').onclick = () => {
        const csv = '\uFEFFRollNo,Name,Class,PIN\r\n101,RAHUL SHARMA,Class 10,482910\r\n102,PRIYA VERMA,Class 10,739104\r\n,AMIT KUMAR,Class 10,\r\n';
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'TheGuru-ExamO_Student_Roster_Template.csv';
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600);
      };

      document.getElementById('p2BtnImportCancel').onclick = () => {
        this.rawRows = [];
        document.getElementById('p2RosMappingPanel').classList.add('hidden');
      };

      document.getElementById('p2BtnImportLocal').onclick = () => this.commitImport(false);
      document.getElementById('p2BtnImportCloud').onclick = () => this.commitImport(true);
    },

    async handleFile(file) {
      const C = getC();
      if (!file) return;
      try {
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        let rows = [];
        if (ext === 'xlsx') {
          rows = await this.parseXlsxRows(await file.arrayBuffer());
        } else {
          rows = this.parseCsvRows(await file.text());
        }
        if (!rows.length) { C.toast('Sheet appears empty.', 'warn'); return; }
        this.rawRows = rows;
        const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
        this.headers = [];
        for (let i = 0; i < maxCols; i++) {
          this.headers.push(rows[0][i] || ('Column ' + (i + 1)));
        }
        this.mapping = this.autoDetectColumns(this.headers);

        const colOpts = (allowAuto, autoLabel) => {
          let html = allowAuto ? `<option value="-1">${esc(autoLabel)}</option>` : '';
          this.headers.forEach((h, idx) => {
            const sample = rows[1] && rows[1][idx] ? ` (e.g. ${String(rows[1][idx]).slice(0, 18)})` : '';
            html += `<option value="${idx}">Col ${idx + 1}: ${esc(h)}${esc(sample)}</option>`;
          });
          return html;
        };

        document.getElementById('p2MapName').innerHTML = colOpts(false);
        document.getElementById('p2MapRoll').innerHTML = colOpts(true, '⚡ Auto-Generate Roll Numbers');
        document.getElementById('p2MapClass').innerHTML = colOpts(true, '— Use Default Class / Blank —');
        document.getElementById('p2MapPin').innerHTML = colOpts(true, '⚡ Auto-Generate 6-Digit PINs');

        document.getElementById('p2MapName').value = String(this.mapping.name >= 0 ? this.mapping.name : 0);
        document.getElementById('p2MapRoll').value = String(this.mapping.roll);
        document.getElementById('p2MapClass').value = String(this.mapping.cls);
        document.getElementById('p2MapPin').value = String(this.mapping.pin);

        document.getElementById('p2RosFileLabel').textContent = `📄 ${file.name} (${rows.length} rows, ${maxCols} columns detected)`;
        document.getElementById('p2RosMappingPanel').classList.remove('hidden');
        this.renderPreview();
        C.toast(`Detected ${maxCols} columns! Verify mapping & click Import.`, 'ok');
      } catch (err) {
        C.toast('Failed to read student sheet: ' + err.message, 'err');
      }
    },

    async commitImport(pushToCloud) {
      const C = getC();
      const incoming = this.buildMappedStudents();
      if (!incoming.length) { C.toast('No valid student rows found.', 'warn'); return; }
      const mode = document.getElementById('p2ImportModeSel').value;
      const prefix = toCaps(document.getElementById('p2AutoRollPrefix').value);

      if (mode === 'replace') {
        C.AppState.roster = incoming;
      } else {
        const byRoll = {};
        (C.AppState.roster || []).forEach((r) => { byRoll[toCaps(r.rollNo)] = r; });
        incoming.forEach((s) => {
          const k = toCaps(s.rollNo);
          if (byRoll[k]) {
            byRoll[k].name = s.name;
            if (s.className) byRoll[k].className = s.className;
            if (s.pin) byRoll[k].pin = s.pin;
          } else {
            byRoll[k] = s;
          }
        });
        C.AppState.roster = Object.values(byRoll);
      }

      await C.VaultDB.setSetting('v6_roster', C.AppState.roster);

      // Re-render native roster table cleanly
      const pullBtn = document.getElementById('btnRegenAllPins');
      if (window.GuruAdmin && window.GuruAdmin.onOpen) {
        // Trigger clean DOM refresh by clicking roster tab refresh or rewriting tbody
        const tb = document.getElementById('rosterTbody');
        if (tb) {
          tb.innerHTML = C.AppState.roster.map((r, i) => `
            <tr>
              <td class="col-compact"><b>${esc(r.rollNo)}</b></td>
              <td>${esc(r.name)}</td>
              <td class="col-compact">${esc(r.className || '')}</td>
              <td class="col-compact"><code style="font-family:var(--font-code);font-weight:800;">${esc(r.pin || '—')}</code></td>
              <td class="col-compact">${Number(r.attemptsUsed || 0)}</td>
              <td class="col-compact"><span class="p2-badge p2-badge-free">Synced</span></td>
            </tr>`).join('');
        }
      }

      if (pushToCloud && C.AppState.bridgeUrl) {
        await C.CenterFX.runSlow(`Syncing ${incoming.length} students to Cloud Sheet...`, async () => {
          const resp = await C.Cloud.call('syncRosterUpsert', {
            roster: incoming,
            mode,
            rollPrefix: prefix || 'GURU'
          });
          if (resp && resp.ok) {
            if (Array.isArray(resp.roster)) {
              C.AppState.roster = resp.roster;
              await C.VaultDB.setSetting('v6_roster', C.AppState.roster);
            }
            C.toast(`Cloud Roster Synced! Added: ${resp.added}, Updated: ${resp.updated} (Total: ${resp.totalCount})`, 'ok', 3200);
            return { ok: true };
          }
          // Fallback to syncRosterPush if user hasn't upgraded Bridge yet
          const fb = await C.Cloud.call('syncRosterPush', { roster: C.AppState.roster });
          if (fb && fb.ok) {
            C.toast(`Cloud Roster Pushed (${fb.count} students)!`, 'ok');
            return { ok: true };
          }
          return { ok: false, error: (resp && resp.error) || 'Cloud sync failed.' };
        });
      } else {
        C.toast(`Imported ${incoming.length} student(s) locally (Total: ${C.AppState.roster.length}). Click Sync Roster Live to push to Sheets.`, 'ok', 3000);
      }

      document.getElementById('p2RosMappingPanel').classList.add('hidden');
      this.rawRows = [];
    }
  };

  /* ==================== 6. ADMIN PER-PACK FREEDOM CONTROLLER ==================== */
  function mountAdminFreedomCard() {
    const pane = document.getElementById('pane-controls');
    if (!pane || document.getElementById('p2FreedomAdminCard')) return;

    const card = document.createElement('div');
    card.id = 'p2FreedomAdminCard';
    card.className = 'adm-card';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">🎛️ Phase 2 — Student Zone Freedom &amp; Candidate Name Gate</h3>
        <button class="btn btn-ghost btn-sm" id="p2BtnRefreshFreedom" type="button">🔄 Refresh Packs</button>
      </div>
      <div class="form-grid" style="margin-bottom:12px;">
        <label class="toggle-row" style="margin:0;">
          <span>👤 Ask Candidate Name Before Every Test (CAPITAL)</span>
          <input type="checkbox" id="p2ChkAlwaysName">
        </label>
        <label class="toggle-row" style="margin:0;">
          <span>✨ Enable Open Dynamic Pack Library in Student Zone</span>
          <input type="checkbox" id="p2ChkOpenStu">
        </label>
        <div class="field">
          <label>Quick Question Presets (Comma-separated)</label>
          <input class="inp" id="p2PresetsInp" value="15,25,30,50,100">
        </div>
      </div>
      <div style="font-size:0.78rem;font-weight:800;color:var(--text-2);margin-bottom:6px;text-transform:uppercase;">
        Per-Pack Freedom Override (Dynamic Freedom vs Official Locked Proctored Exam)
      </div>
      <div id="p2FreedomList" class="toggle-grid"></div>
    `;

    const coreCard = document.getElementById('v62CoreControlCard');
    if (coreCard && coreCard.nextSibling) pane.insertBefore(card, coreCard.nextSibling);
    else pane.insertBefore(card, pane.firstChild);

    const renderFreedomList = () => {
      const C = getC();
      const { opts, packFreedom } = ensureP2ControlSchema();
      document.getElementById('p2ChkAlwaysName').checked = opts.alwaysAskName !== false;
      document.getElementById('p2ChkOpenStu').checked = opts.allowOpenStudentZone !== false;
      document.getElementById('p2PresetsInp').value = opts.defaultPresets || '15,25,30,50,100';

      const items = [];
      (C.AppState.subjects || []).forEach((s) => items.push({ key: s.id, name: s.name, cnt: s.questions.length }));
      (C.AppState.packs || []).forEach((p) => {
        if (!items.some((x) => x.key === 'PACK_' + p.packId)) {
          items.push({ key: p.packId, name: '☁️ ' + (p.title || p.packId), cnt: p.questionCount });
        }
      });

      const listEl = document.getElementById('p2FreedomList');
      listEl.innerHTML = items.map((it) => {
        const locked = packFreedom[it.key] === 'locked';
        return `
          <div class="toggle-row" style="flex-direction:column;align-items:stretch;gap:6px;">
            <span style="font-size:0.8rem;">${esc(it.name)} (${it.cnt} Qs)</span>
            <select class="sel" data-p2-pfkey="${esc(it.key)}" style="min-height:34px;font-size:0.78rem;">
              <option value="free" ${!locked ? 'selected' : ''}>🟢 Dynamic Freedom (Sets/Range/Practice)</option>
              <option value="locked" ${locked ? 'selected' : ''}>🔒 Official Locked Exam (PIN + Full Paper)</option>
            </select>
          </div>
        `;
      }).join('') || '<div style="font-size:0.8rem;color:var(--text-2);">No packs yet.</div>';

      listEl.querySelectorAll('[data-p2-pfkey]').forEach((sel) => {
        sel.onchange = () => {
          const { packFreedom: pf } = ensureP2ControlSchema();
          pf[sel.getAttribute('data-p2-pfkey')] = sel.value;
          C.VaultDB.setSetting('v6_control', C.AppState.control);
          renderStudentPackCards();
          C.toast('Pack freedom updated! Click SUBMIT & PUBLISH LIVE to sync Cloud.', 'ok', 2000);
        };
      });
    };

    const saveOpts = () => {
      const C = getC();
      const { opts } = ensureP2ControlSchema();
      opts.alwaysAskName = document.getElementById('p2ChkAlwaysName').checked;
      opts.allowOpenStudentZone = document.getElementById('p2ChkOpenStu').checked;
      opts.defaultPresets = document.getElementById('p2PresetsInp').value.trim() || '15,25,30,50,100';
      C.VaultDB.setSetting('v6_control', C.AppState.control);
      renderStudentPackCards();
    };

    document.getElementById('p2ChkAlwaysName').onchange = saveOpts;
    document.getElementById('p2ChkOpenStu').onchange = saveOpts;
    document.getElementById('p2PresetsInp').onchange = saveOpts;
    document.getElementById('p2BtnRefreshFreedom').onclick = renderFreedomList;
    renderFreedomList();
  }

  /* ==================== 7. HOOK ExamEngine.launch + ExamEngine.submit + Practice Studio Button ==================== */
  function installPhase2Hooks() {
    const C = getC();
    const E = getE();
    if (!C || !E) return;

    // 1. Wrap ExamEngine.launch with Mandatory CAPITAL-LETTERS Candidate Name Gate
    if (!E._p2LaunchWrapped) {
      const origLaunch = E.launch.bind(E);
      E.launch = async function (cfg) {
        const { opts } = ensureP2ControlSchema();
        const nextCfg = Object.assign({}, cfg);

        // If verified proctored student already exists, normalize name to UPPERCASE immediately
        if (nextCfg.isStudent && nextCfg.student && nextCfg.student.name) {
          nextCfg.student = Object.assign({}, nextCfg.student, {
            name: toCaps(nextCfg.student.name),
            rollNo: toCaps(nextCfg.student.rollNo || '')
          });
          return origLaunch(nextCfg);
        }

        // Ask name before starting test (Always CAPITAL LETTERS!)
        if (opts.alwaysAskName !== false && !nextCfg._nameConfirmed) {
          const cand = await NameGate.ask(nextCfg.title || nextCfg.subjectName, (nextCfg.questions || []).length, nextCfg.student);
          if (!cand) return; // user cancelled
          nextCfg.student = { name: cand.name, rollNo: cand.rollNo || 'SELF' };
          nextCfg._nameConfirmed = true;
        } else if (!nextCfg.student) {
          const st = getStoredCandidate();
          if (st.name) nextCfg.student = { name: st.name, rollNo: st.rollNo || 'SELF' };
        } else if (nextCfg.student.name) {
          nextCfg.student.name = toCaps(nextCfg.student.name);
        }

        return origLaunch(nextCfg);
      };
      E._p2LaunchWrapped = true;
    }

    // 2. Also inject "🎛️ Customize Set" button inside Practice Portal command strip
    const fullBtn = document.getElementById('btnLaunchFullPractice');
    if (fullBtn && !document.getElementById('p2BtnPracticeStudio')) {
      const btn = document.createElement('button');
      btn.id = 'p2BtnPracticeStudio';
      btn.type = 'button';
      btn.className = 'btn btn-emerald';
      btn.textContent = '🎛️ Custom Studio';
      btn.title = 'Pick custom question count, range, sets, mode & timer';
      btn.onclick = () => {
        const sub = C.getSelectedSubject();
        if (!sub || !C.getVisibleQuestionsForSubject(sub).length) {
          C.toast('Select a subject with questions first.', 'warn');
          return;
        }
        LaunchStudio.open(sub, { isProctored: false, defaultMode: 'exam' });
      };
      fullBtn.parentNode.appendChild(btn);
    }

    // 3. Re-render Student Pack Cards whenever renderPublicPortal or showView('student') runs
    if (C.renderPublicPortal && !C._p2PortalHook) {
      const origPortal = C.renderPublicPortal;
      C.renderPublicPortal = function () {
        origPortal();
        renderStudentPackCards();
      };
      C._p2PortalHook = true;
    }

    if (C.showView && !C._p2ViewHook) {
      const origShow = C.showView;
      C.showView = function (v) {
        origShow(v);
        if (v === 'student') {
          enhanceStudentView();
          updateCandidatePill();
          renderStudentPackCards();
        } else if (v === 'admin') {
          mountAdminFreedomCard();
          RosterImporter.mountIntoRosterPane();
        }
      };
      C._p2ViewHook = true;
    }
  }

  /* ==================== 8. SAFE BOOT ==================== */
  function bootPhase2() {
    ensureP2ControlSchema();
    installPhase2Hooks();
    enhanceStudentView();
    mountAdminFreedomCard();
    RosterImporter.mountIntoRosterPane();
    updateCandidatePill();
  }

  window.GuruPhase2 = {
    version: '6.2.2',
    NameGate,
    LaunchStudio,
    RosterImporter,
    renderStudentPackCards,
    toCaps
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(bootPhase2, 120));
  } else {
    setTimeout(bootPhase2, 120);
  }
})();
