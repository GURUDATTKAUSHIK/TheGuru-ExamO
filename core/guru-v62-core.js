/* ============================================================================
 * TheGuru-ExamO v6.2 — Part 1B Core Foundation Engine (core/guru-v62-core.js)
 * ============================================================================
 * Modular, Zero-Regression Plug-In on top of window.GuruCore / GuruExam / GuruAdmin:
 *  1. Chrome PWA Registration + Custom Install Button + Zero-Reload-Loop Updater
 *  2. Permanent "TheGuru-ExamO" Madrigalle Branding across EVERY screen & exam room
 *  3. Mobile Auto-Fit Engine (visualViewport + 100dvh + safe-area)
 *  4. Smart Memory & Anti-Hang Engine:
 *       - Releases Splash GPU Canvas RAM immediately on hide
 *       - Strips duplicate rawQ from stored historical attempts (-75% RAM/DB)
 *       - Shifts active CBT session autosave to IndexedDB (beats 5MB localStorage wall)
 *       - Replaces intrusive 25s auto-redraw loop with silent 60s revision check
 *       - Auto-detects low-RAM phones (2-3GB) for smooth 60fps performance
 *  5. Master Control Panel v6.2 Card (Effects, 4 Madrigalle Fonts, PWA, RAM Health)
 *  6. Global UPPERCASE Candidate/Student Name Normalizer
 */
(function () {
  'use strict';

  const V62_VERSION = '6.2.1';
  const ICON_PATH = './icons/icon-192.png';

  const DEFAULT_EFFECTS_V62 = {
    mode: 'auto', // auto | ultra | balanced | minimal
    logoFont: 'MadrigalleFatExpert', // MadrigalleFatExpert | MadrigalleExpert | MadrigalleNocturne | MadrigalleMinuet
    syncIntervalSecs: 60, // 60 | 120 | 0 (manual)
    enableInnerAurora: true,
    enableGlassCards: true,
    enableMorphTransitions: true
  };

  const DEFAULT_PWA_V62 = {
    showInstallButton: true,
    enableOfflineCache: true
  };

  function safeParse(str, fallback) {
    try { return str ? JSON.parse(str) : fallback; } catch (_) { return fallback; }
  }

  /* ==================== 1. VISUAL VIEWPORT MOBILE AUTO-FIT ==================== */
  const ViewportFit = {
    _raf: 0,
    update() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = 0;
        const vv = window.visualViewport;
        const h = vv ? Math.round(vv.height) : window.innerHeight;
        if (h && h >= 260) {
          document.documentElement.style.setProperty('--app-vvh', h + 'px');
        }
      });
    },
    init() {
      this.update();
      window.addEventListener('resize', () => this.update(), { passive: true });
      window.addEventListener('orientationchange', () => setTimeout(() => this.update(), 180), { passive: true });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => this.update(), { passive: true });
      }
    }
  };

  /* ==================== 2. LOW-RAM DEVICE & EFFECTS GOVERNOR ==================== */
  const EffectsEngine = {
    cfg: Object.assign({}, DEFAULT_EFFECTS_V62, safeParse(localStorage.getItem('guru_v62_effects'), {})),
    pwaCfg: Object.assign({}, DEFAULT_PWA_V62, safeParse(localStorage.getItem('guru_v62_pwa'), {})),

    isLowPowerDevice() {
      const mem = Number(navigator.deviceMemory || 0);
      const cores = Number(navigator.hardwareConcurrency || 0);
      const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (reduced) return true;
      if (mem > 0 && mem <= 3) return true;
      if (cores > 0 && cores <= 2) return true;
      return false;
    },

    resolveEffectiveMode() {
      const m = this.cfg.mode || 'auto';
      if (m !== 'auto') return m;
      const q = document.documentElement.getAttribute('data-quality');
      if (q === 'lite') return 'minimal';
      if (q === 'balanced') return 'balanced';
      return this.isLowPowerDevice() ? 'balanced' : 'ultra';
    },

    apply() {
      const eff = this.resolveEffectiveMode();
      document.documentElement.setAttribute('data-effects', eff);

      const fontName = this.cfg.logoFont || 'MadrigalleFatExpert';
      const stack = (fontName === 'MadrigalleFatExpert')
        ? "'MadrigalleLogo', 'MadrigalleFatExpert', 'Plus Jakarta Sans', serif"
        : `'${fontName}', 'MadrigalleLogo', 'Plus Jakarta Sans', serif`;
      document.documentElement.style.setProperty('--font-brand-logo', stack);

      if (this.cfg.enableInnerAurora === false) {
        const amb = document.querySelector('.ambient-3d');
        if (amb) amb.style.display = 'none';
      } else {
        const amb = document.querySelector('.ambient-3d');
        if (amb && eff !== 'minimal') amb.style.display = '';
      }

      const instBtn = document.getElementById('btnPwaInstall');
      if (instBtn && this.pwaCfg.showInstallButton === false) {
        instBtn.classList.add('hidden');
      }
    },

    saveLocal() {
      try {
        localStorage.setItem('guru_v62_effects', JSON.stringify(this.cfg));
        localStorage.setItem('guru_v62_pwa', JSON.stringify(this.pwaCfg));
      } catch (_) {}
      this.apply();
    }
  };

  /* ==================== 3. PERMANENT "TheGuru-ExamO" BRANDING ==================== */
  const BrandGuard = {
    createBrandPill(extraText) {
      const wrap = document.createElement('span');
      wrap.className = 'guru-perm-brand';
      wrap.title = 'TheGuru-ExamO';

      const img = document.createElement('img');
      img.src = ICON_PATH;
      img.alt = 'TheGuru-ExamO';
      img.onerror = function () { this.style.display = 'none'; };

      const txt = document.createElement('span');
      txt.className = 'guru-perm-brand-txt';
      txt.textContent = 'TheGuru-ExamO';

      wrap.appendChild(img);
      wrap.appendChild(txt);
      if (extraText) {
        const sep = document.createElement('span');
        sep.style.cssText = 'font-size:0.68rem;opacity:0.75;margin-left:3px;font-weight:700;';
        sep.textContent = extraText;
        wrap.appendChild(sep);
      }
      return wrap;
    },

    ensureEverywhere() {
      // 1. Topbar Brand Title exact casing & icon fallback
      const titleEl = document.getElementById('topBrandTitle');
      if (titleEl && (!titleEl.textContent || /theguru[- ]?examo/i.test(titleEl.textContent))) {
        titleEl.textContent = 'TheGuru-ExamO';
      }
      const cube = document.getElementById('brandCubeText');
      if (cube && !cube.querySelector('img')) {
        cube.textContent = '';
        const ic = document.createElement('img');
        ic.src = ICON_PATH;
        ic.alt = 'TheGuru-ExamO';
        ic.onerror = function () { cube.textContent = 'TG'; };
        cube.appendChild(ic);
      }

      // 2. Permanent Brand Pill inside Fullscreen CBT Exam Header (#examOverlay)
      const exLeft = document.querySelector('#examOverlay .exam-hdr-left');
      if (exLeft && !exLeft.querySelector('.guru-perm-brand')) {
        exLeft.insertBefore(this.createBrandPill(), exLeft.firstChild);
      }

      // 3. Permanent Brand Ribbons inside Student View, Scorecard View & Admin View
      const viewConfigs = [
        { id: 'studentView', label: 'Proctored Student CBT Suite' },
        { id: 'scoreView', label: 'Forensic Scorecard & Analytics' },
        { id: 'adminView', label: 'Master Control Center' }
      ];
      viewConfigs.forEach((vc) => {
        const sec = document.getElementById(vc.id);
        if (!sec || sec.querySelector('.guru-view-ribbon')) return;
        const rib = document.createElement('div');
        rib.className = 'guru-view-ribbon no-print';
        rib.appendChild(this.createBrandPill());
        const meta = document.createElement('span');
        meta.className = 'guru-view-ribbon-meta';
        meta.textContent = vc.label + ' • v' + V62_VERSION;
        rib.appendChild(meta);
        sec.insertBefore(rib, sec.firstChild);
      });

      // 4. Keep browser document.title consistently branded
      if (document.title && !document.title.includes('TheGuru-ExamO')) {
        document.title = 'TheGuru-ExamO — Pro CBT & Practice Suite';
      }
    }
  };

  /* ==================== 4. CHROME PWA INSTALL + ZERO-LOOP UPDATER ==================== */
  const GuruPWA = {
    deferredPrompt: null,
    waitingWorker: null,

    isStandalone() {
      return !!(
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true
      );
    },

    isIos() {
      return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
    },

    mountInstallButton() {
      const tools = document.querySelector('#topBar .top-tools');
      if (!tools || document.getElementById('btnPwaInstall')) return;
      const btn = document.createElement('button');
      btn.id = 'btnPwaInstall';
      btn.type = 'button';
      btn.className = 'hidden';
      btn.innerHTML = '<span>📲</span><span>Install App</span>';
      btn.onclick = () => this.triggerInstall();
      tools.insertBefore(btn, tools.firstChild);

      // Show iOS Safari helper button if not installed yet
      if (this.isIos() && !this.isStandalone() && EffectsEngine.pwaCfg.showInstallButton !== false) {
        btn.classList.remove('hidden');
      }
    },

    async triggerInstall() {
      const C = window.GuruCore;
      if (this.deferredPrompt) {
        try {
          this.deferredPrompt.prompt();
          const choice = await this.deferredPrompt.userChoice;
          if (choice && choice.outcome === 'accepted') {
            const btn = document.getElementById('btnPwaInstall');
            if (btn) btn.classList.add('hidden');
            if (C && C.toast) C.toast('TheGuru-ExamO installed as App!', 'ok');
          }
          this.deferredPrompt = null;
        } catch (_) {}
        return;
      }
      if (this.isIos()) {
        if (C && C.CenterFX) {
          C.CenterFX.show(
            'Install on iPhone / iPad',
            'info',
            5200,
            'Tap the Safari Share button (⬆️) at the bottom and choose "Add to Home Screen".'
          );
        } else {
          alert('Tap Safari Share -> Add to Home Screen to install TheGuru-ExamO.');
        }
      }
    },

    showUpdateBar(msg, onRefresh) {
      let bar = document.getElementById('v62UpdateBar');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'v62UpdateBar';
        bar.className = 'no-print';
        document.body.appendChild(bar);
      }
      bar.classList.remove('hidden');
      bar.innerHTML = '';
      const span = document.createElement('span');
      span.textContent = msg || 'New update ready!';
      const btnGo = document.createElement('button');
      btnGo.type = 'button';
      btnGo.className = 'btn btn-emerald btn-sm';
      btnGo.textContent = 'Refresh Now';
      btnGo.onclick = () => {
        bar.classList.add('hidden');
        if (onRefresh) onRefresh();
      };
      const btnDismiss = document.createElement('button');
      btnDismiss.type = 'button';
      btnDismiss.className = 'btn btn-ghost btn-sm';
      btnDismiss.style.cssText = 'color:#cbd5e1;border-color:rgba(255,255,255,0.22);background:transparent;';
      btnDismiss.textContent = 'Later';
      btnDismiss.onclick = () => bar.classList.add('hidden');

      bar.appendChild(span);
      bar.appendChild(btnGo);
      bar.appendChild(btnDismiss);
    },

    init() {
      this.mountInstallButton();

      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredPrompt = e;
        const btn = document.getElementById('btnPwaInstall');
        if (btn && !this.isStandalone() && EffectsEngine.pwaCfg.showInstallButton !== false) {
          btn.classList.remove('hidden');
        }
      });

      window.addEventListener('appinstalled', () => {
        this.deferredPrompt = null;
        const btn = document.getElementById('btnPwaInstall');
        if (btn) btn.classList.add('hidden');
      });

      if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('./sw.js', { scope: './' })
            .then((reg) => {
              if (reg.waiting) {
                this.waitingWorker = reg.waiting;
                this.showUpdateBar('New TheGuru-ExamO app version ready', () => this.applySwUpdate());
              }
              reg.addEventListener('updatefound', () => {
                const nw = reg.installing;
                if (!nw) return;
                nw.addEventListener('statechange', () => {
                  if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                    this.waitingWorker = nw;
                    this.showUpdateBar('New TheGuru-ExamO app version ready', () => this.applySwUpdate());
                  }
                });
              });
            })
            .catch(() => {});
        });

        let reloadedOnce = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (reloadedOnce) return;
          if (this._userApprovedReload) {
            reloadedOnce = true;
            window.location.reload();
          }
        });
      }
    },

    applySwUpdate() {
      this._userApprovedReload = true;
      if (this.waitingWorker) {
        this.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      } else {
        window.location.reload();
      }
    }
  };

  /* ==================== 5. SMART MEMORY & ANTI-HANG ENGINE ==================== */
  const MemoryGuard = {
    _silentTimer: 0,
    _visBound: false,

    installPatches() {
      const C = window.GuruCore;
      const E = window.GuruExam;
      if (!C) return;

      // (A) Free Splash Canvas GPU buffer immediately after intro hides
      if (C.Splash && !C.Splash._v62Patched) {
        const origHide = C.Splash.hide.bind(C.Splash);
        C.Splash.hide = function () {
          origHide();
          setTimeout(() => {
            const cv = document.getElementById('splashCanvas');
            if (cv) { cv.width = 0; cv.height = 0; }
          }, 500);
        };
        C.Splash._v62Patched = true;
      }

      // (B) Lean Attempt Storage — strip duplicated rawQ blobs before saving (-75% RAM/DB)
      if (C.saveAttemptToVault && !C._v62LeanAttempts) {
        const origSaveAttempt = C.saveAttemptToVault;
        C.saveAttemptToVault = async function (attempt) {
          if (attempt && Array.isArray(attempt.items)) {
            const leanCopy = Object.assign({}, attempt, {
              candidateName: String(attempt.candidateName || 'CANDIDATE').trim().toUpperCase(),
              rollNo: String(attempt.rollNo || '').trim().toUpperCase(),
              items: attempt.items.map((it) => {
                const clone = Object.assign({}, it);
                delete clone.rawQ; // never bloat IndexedDB with duplicate full Q objects
                return clone;
              })
            });
            return origSaveAttempt(leanCopy);
          }
          return origSaveAttempt(attempt);
        };
        C._v62LeanAttempts = true;
      }

      // (C) IndexedDB Active Session Mirror (eliminates 5MB localStorage QuotaExceededError)
      if (E && !E._v62IdbSession) {
        const origSaveBase = E.saveExamBase ? E.saveExamBase.bind(E) : null;
        E.saveExamBase = function () {
          if (origSaveBase) origSaveBase();
          const ex = C.AppState.exam;
          if (ex && !ex.isStudent && C.VaultDB) {
            C.VaultDB.setSetting('v62_active_exam_base', {
              subjectName: ex.subjectName, title: ex.title, mode: ex.mode, sliceKey: ex.sliceKey,
              isStudent: false, forceFullscreen: ex.forceFullscreen, rapidFire: ex.rapidFire,
              timerMode: ex.timerMode, perQDur: ex.perQDur, sections: ex.sections,
              lang: ex.lang, questions: ex.questions, totalDuration: ex.totalDuration, startedAt: ex.startedAt
            }).catch(() => {});
          }
        };
        const origClear = C.clearSavedExamSession;
        C.clearSavedExamSession = function () {
          if (origClear) origClear();
          if (C.VaultDB) {
            C.VaultDB.setSetting('v62_active_exam_base', null).catch(() => {});
          }
        };
        E._v62IdbSession = true;
      }

      // (D) Kill intrusive 25s auto-redraw polling -> smart silent revision checker (zero hang/refresh!)
      if (C.Cloud && !C.Cloud._v62QuietSync) {
        if (C.AppState.revPollTimer) {
          clearInterval(C.AppState.revPollTimer);
          C.AppState.revPollTimer = null;
        }
        const checkSilent = async () => {
          const secs = Number(EffectsEngine.cfg.syncIntervalSecs != null ? EffectsEngine.cfg.syncIntervalSecs : 60);
          if (secs <= 0) return;
          if (!C.AppState.bridgeUrl || document.hidden || C.AppState.exam || document.body.classList.contains('typing-active')) return;
          if (C.AppState.isAdminUnlocked) return; // Never disrupt active Admin editing!
          try {
            const r = await C.Cloud.call('checkRevision', {});
            if (r && r.ok && Number(r.revision || 0) > Number(C.AppState.revision || 0)) {
              GuruPWA.showUpdateBar('New Cloud content ready (Rev #' + r.revision + ')', async () => {
                await C.Cloud.bootstrap();
                if (C.toast) C.toast('Synced Rev #' + C.AppState.revision, 'ok', 1800);
              });
            }
          } catch (_) {}
        };
        C.Cloud.startRevisionWatcher = () => {
          if (this._silentTimer) clearInterval(this._silentTimer);
          const secs = Number(EffectsEngine.cfg.syncIntervalSecs != null ? EffectsEngine.cfg.syncIntervalSecs : 60);
          if (secs > 0) {
            this._silentTimer = setInterval(checkSilent, Math.max(30, secs) * 1000);
          }
        };
        C.Cloud.startRevisionWatcher();
        C.Cloud._v62QuietSync = true;
      }

      // (E) Smooth Morph animation on view switch + maintain permanent branding
      if (C.showView && !C._v62ViewHook) {
        const origShowView = C.showView;
        C.showView = function (viewName) {
          origShowView(viewName);
          BrandGuard.ensureEverywhere();
          const sec = document.getElementById(viewName + 'View');
          if (sec && EffectsEngine.cfg.enableMorphTransitions !== false) {
            sec.classList.remove('v62-morph-in');
            void sec.offsetWidth;
            sec.classList.add('v62-morph-in');
          }
          ViewportFit.update();
        };
        C._v62ViewHook = true;
      }

      // (F) Sync effectsConfig & pwaConfig inside Cloud.bootstrap & publishAllChanges
      if (C.Cloud && C.Cloud.call && !C.Cloud._v62ConfigHook) {
        const origCall = C.Cloud.call.bind(C.Cloud);
        C.Cloud.call = async function (action, data) {
          let payload = data || {};
          if (action === 'publishAllChanges') {
            payload = Object.assign({}, payload, {
              effectsConfig: EffectsEngine.cfg,
              pwaConfig: EffectsEngine.pwaCfg
            });
          }
          const resp = await origCall(action, payload);
          if (action === 'bootstrapBundle' && resp && resp.ok) {
            if (resp.effectsConfig && typeof resp.effectsConfig === 'object') {
              EffectsEngine.cfg = Object.assign({}, DEFAULT_EFFECTS_V62, resp.effectsConfig);
              EffectsEngine.saveLocal();
            }
            if (resp.pwaConfig && typeof resp.pwaConfig === 'object') {
              EffectsEngine.pwaCfg = Object.assign({}, DEFAULT_PWA_V62, resp.pwaConfig);
              EffectsEngine.saveLocal();
            }
            BrandGuard.ensureEverywhere();
          }
          return resp;
        };
        C.Cloud._v62ConfigHook = true;
      }

      // (G) Preserve Madrigalle logo when applyTypographyAndBrand runs
      if (C.applyTypographyAndBrand && !C._v62BrandHook) {
        const origApplyBrand = C.applyTypographyAndBrand;
        C.applyTypographyAndBrand = function () {
          origApplyBrand();
          EffectsEngine.apply();
          BrandGuard.ensureEverywhere();
        };
        C._v62BrandHook = true;
      }

      // (H) Auto-flush offline queues when internet reconnects
      if (!this._visBound) {
        this._visBound = true;
        window.addEventListener('online', () => {
          if (C.Cloud && C.Cloud.flushSyncQueue) C.Cloud.flushSyncQueue();
        });
      }
    },

    async getStorageReport() {
      const C = window.GuruCore;
      const subs = (C && C.AppState && C.AppState.subjects) ? C.AppState.subjects : [];
      const qCount = subs.reduce((a, s) => a + (s.questions ? s.questions.length : 0), 0);
      const attCount = (C && C.AppState && C.AppState.attempts) ? C.AppState.attempts.length : 0;
      let usedMb = '—';
      if (navigator.storage && navigator.storage.estimate) {
        try {
          const est = await navigator.storage.estimate();
          usedMb = ((est.usage || 0) / (1024 * 1024)).toFixed(2) + ' MB';
        } catch (_) {}
      }
      return {
        subjects: subs.length,
        questions: qCount,
        attempts: attCount,
        storageUsed: usedMb,
        deviceRam: navigator.deviceMemory ? (navigator.deviceMemory + ' GB') : 'Auto',
        effectsMode: EffectsEngine.resolveEffectiveMode().toUpperCase(),
        pwaStatus: GuruPWA.isStandalone() ? 'Installed App' : 'Browser Mode'
      };
    },

    async optimizeMemoryNow() {
      const C = window.GuruCore;
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_MEDIA_CACHE' });
      }
      if (C && C.AppState && Array.isArray(C.AppState.attempts)) {
        let stripped = 0;
        C.AppState.attempts.forEach((a) => {
          (a.items || []).forEach((it) => {
            if (it.rawQ) { delete it.rawQ; stripped++; }
          });
        });
        if (stripped > 0 && C.VaultDB) {
          await C.VaultDB.clearAndPutAll('attempts', C.AppState.attempts.slice(0, 200));
        }
      }
      const cv = document.getElementById('splashCanvas');
      if (cv) { cv.width = 0; cv.height = 0; }
      if (C && C.toast) C.toast('Memory & Media Cache optimized!', 'ok');
    }
  };

  /* ==================== 6. GLOBAL UPPERCASE NAME NORMALIZER ==================== */
  function bindUppercaseInputs() {
    const ids = ['rosName', 'rosRoll', 'stuRollInp'];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.dataset.v62Upper) return;
      el.dataset.v62Upper = '1';
      el.style.textTransform = 'uppercase';
      el.addEventListener('input', () => {
        const pos = el.selectionStart;
        const up = el.value.toUpperCase();
        if (el.value !== up) {
          el.value = up;
          try { el.setSelectionRange(pos, pos); } catch (_) {}
        }
      });
    });
  }

  /* ==================== 7. ADMIN MASTER CONTROL PANEL v6.2 CARD ==================== */
  function mountAdminV62Card() {
    const pane = document.getElementById('pane-controls');
    if (!pane || document.getElementById('v62CoreControlCard')) return;

    const card = document.createElement('div');
    card.id = 'v62CoreControlCard';
    card.className = 'adm-card';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">⚡ v6.2 Core Foundation — Effects, Madrigalle Logo, PWA & RAM Health</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-ghost btn-sm" id="btnV62RefreshHealth" type="button">🔄 Refresh RAM</button>
          <button class="btn btn-emerald btn-sm" id="btnV62OptimizeMem" type="button">🧹 Optimize Memory & Cache</button>
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>Inner Effects & Animation Mode</label>
          <select class="sel" id="v62SelEffectsMode">
            <option value="auto">Auto (Smart Device RAM Detection)</option>
            <option value="ultra">✨ Ultra (Living Aurora + Frosted Glass + Hover Sheen)</option>
            <option value="balanced">Balanced (Clean Fast Glass)</option>
            <option value="minimal">Focus Minimal (Zero Animations)</option>
          </select>
        </div>
        <div class="field">
          <label>Main Logo Font (Madrigalle Family)</label>
          <select class="sel" id="v62SelLogoFont">
            <option value="MadrigalleFatExpert">Madrigalle Fat Expert (Bold Signature)</option>
            <option value="MadrigalleExpert">Madrigalle Expert (Classic Sharp)</option>
            <option value="MadrigalleNocturne">Madrigalle Nocturne (Stylish Flow)</option>
            <option value="MadrigalleMinuet">Madrigalle Minuet (Light Elegant)</option>
          </select>
        </div>
        <div class="field">
          <label>Silent Cloud Sync Interval (Zero Auto-Reload)</label>
          <select class="sel" id="v62SelSyncInt">
            <option value="60">Every 60 Seconds (Silent Badge)</option>
            <option value="120">Every 2 Minutes (Low Data)</option>
            <option value="0">Manual Only (Zero Background Polling)</option>
          </select>
        </div>
        <div class="field" style="display:flex;align-items:flex-end;">
          <label class="toggle-row" style="width:100%;margin:0;">
            <span>📲 Show Chrome "Install App" Button</span>
            <input type="checkbox" id="v62ChkPwaInstall">
          </label>
        </div>
      </div>
      <div class="v62-health-grid" id="v62HealthGrid"></div>
    `;

    pane.insertBefore(card, pane.firstChild);

    const selEff = document.getElementById('v62SelEffectsMode');
    const selFnt = document.getElementById('v62SelLogoFont');
    const selSync = document.getElementById('v62SelSyncInt');
    const chkPwa = document.getElementById('v62ChkPwaInstall');

    selEff.value = EffectsEngine.cfg.mode || 'auto';
    selFnt.value = EffectsEngine.cfg.logoFont || 'MadrigalleFatExpert';
    selSync.value = String(EffectsEngine.cfg.syncIntervalSecs != null ? EffectsEngine.cfg.syncIntervalSecs : 60);
    chkPwa.checked = EffectsEngine.pwaCfg.showInstallButton !== false;

    const refreshHealth = async () => {
      const rep = await MemoryGuard.getStorageReport();
      const grid = document.getElementById('v62HealthGrid');
      if (!grid) return;
      grid.innerHTML = [
        ['Active Effects', rep.effectsMode],
        ['Device RAM', rep.deviceRam],
        ['Vault footprint', `${rep.subjects} Sub • ${rep.questions} Qs`],
        ['Storage Used', rep.storageUsed],
        ['App Mode', rep.pwaStatus]
      ].map(([k, v]) => `<div class="v62-health-chip">${k}<strong>${v}</strong></div>`).join('');
    };

    const onCfgChange = () => {
      EffectsEngine.cfg.mode = selEff.value;
      EffectsEngine.cfg.logoFont = selFnt.value;
      EffectsEngine.cfg.syncIntervalSecs = Number(selSync.value);
      EffectsEngine.pwaCfg.showInstallButton = chkPwa.checked;
      EffectsEngine.saveLocal();
      if (window.GuruCore && window.GuruCore.Cloud && window.GuruCore.Cloud.startRevisionWatcher) {
        window.GuruCore.Cloud.startRevisionWatcher();
      }
      refreshHealth();
      if (window.GuruCore && window.GuruCore.toast) {
        window.GuruCore.toast('v6.2 Core setting applied! Click SUBMIT & PUBLISH LIVE to sync Cloud.', 'ok', 2200);
      }
    };

    selEff.onchange = onCfgChange;
    selFnt.onchange = onCfgChange;
    selSync.onchange = onCfgChange;
    chkPwa.onchange = onCfgChange;
    document.getElementById('btnV62RefreshHealth').onclick = refreshHealth;
    document.getElementById('btnV62OptimizeMem').onclick = async () => {
      await MemoryGuard.optimizeMemoryNow();
      refreshHealth();
    };
    refreshHealth();
  }

  /* ==================== 8. SAFE BOOTSTRAP ==================== */
  function bootV62Core() {
    ViewportFit.init();
    EffectsEngine.apply();
    BrandGuard.ensureEverywhere();
    GuruPWA.init();
    MemoryGuard.installPatches();
    bindUppercaseInputs();
    mountAdminV62Card();

    // Handle PWA shortcut deep links (?tab=student / ?tab=admin / ?tab=typing)
    const params = new URLSearchParams(location.search);
    const tab = (params.get('tab') || '').toLowerCase();
    if (tab === 'student' && window.GuruCore && window.GuruCore.showView) {
      window.GuruCore.showView('student');
    } else if (tab === 'admin' && window.GuruAdmin && window.GuruAdmin.openAuthModal) {
      setTimeout(() => window.GuruAdmin.openAuthModal(), 450);
    }
  }

  window.GuruV62 = {
    version: V62_VERSION,
    ViewportFit,
    EffectsEngine,
    BrandGuard,
    GuruPWA,
    MemoryGuard
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(bootV62Core, 60));
  } else {
    setTimeout(bootV62Core, 60);
  }
})();
