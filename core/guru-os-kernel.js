/* ============================================================================
 * TheGuru-ExamO v7.0 — Open-Ended Plug-and-Play Micro-Kernel (GuruOS)
 * ============================================================================
 *  Open-Closed Architecture (Open for Extension, Closed for Modification):
 *   1. Dynamic Registry Bootloader (`./modules/registry.json` + Cloud merge)
 *      — Add future features by dropping a file in `modules/` + 1 registry entry!
 *      — NEVER edit `index.html` or `sw.js` again!
 *   2. On-Demand Lazy Module Loader (2GB-RAM Lightning Speed):
 *      — Heavy modules (Typing Studio, PDF Studio, future tools) take 0 KB RAM
 *        until clicked, then hydrate smoothly from offline SW cache in ~20ms.
 *   3. EventBus + Circuit-Breaker Sandbox:
 *      — Loose coupling via `GuruOS.bus.on/emit` + isolated error containment.
 *   4. Living Poetic Backdrop + Tiered GPU Governor (`cinema` / `balanced` / `lite`)
 *   5. Universal Template Parser (`GuruOS.Templates`) + Branded Pill Factory
 *   6. Delta-Sync Hook (`clientRevision` -> 200-byte unchanged responses)
 *   7. Admin Plug-and-Play Module Manager (Live ON/OFF, Reorder, + Add Custom Module)
 */
(function () {
  'use strict';

  const OS_VERSION = '7.0.0';
  const REGISTRY_URL = './modules/registry.json';
  const ICON_PATH = './icons/icon-192.png';

  const FALLBACK_REGISTRY = [
    {
      id: 'v70-shayari',
      name: 'Kinetic Shayari & Quotes Studio',
      icon: '✨',
      version: '7.0.0',
      slot: 'home-ribbon',
      loadMode: 'eager',
      enabled: true,
      order: 10,
      css: './modules/guru-v70-shayari.css',
      js: './modules/guru-v70-shayari.js',
      desc: 'Template-driven moving Shayari ribbon + PDF processing flasher + branded card exporter.'
    },
    {
      id: 'phase2-student',
      name: 'Dynamic Student Zone & Roster Importer',
      icon: '🎓',
      version: '6.2.6',
      slot: 'student-hub',
      loadMode: 'eager',
      enabled: true,
      order: 20,
      css: './modules/guru-v62-phase2.css',
      js: './modules/guru-v62-phase2.js',
      desc: 'Custom question sets, CAPITAL Name Gate, Progress Rings & Excel/CSV Roster Importer.'
    },
    {
      id: 'phase3-media',
      name: '3D Coverflow Gallery, Cropper & Drive Hub',
      icon: '🖼️',
      version: '6.2.3',
      slot: 'home-ribbon',
      loadMode: 'eager',
      enabled: true,
      order: 30,
      css: './modules/guru-v62-phase3.css',
      js: './modules/guru-v62-phase3.js',
      desc: 'Instant local WebP cropper, 3D interactive gallery & Google Drive Command Center.'
    },
    {
      id: 'phase4-typing',
      name: 'Pro Typing Studio v7.0',
      shortLabel: 'Typing Studio',
      icon: '⌨️',
      version: '7.0.0',
      slot: 'topbar-dock',
      styleVariant: 'teal',
      loadMode: 'lazy',
      enabled: true,
      order: 40,
      css: ['./modules/guru-v70-typing.css', './modules/guru-v70-typing-pro.css'],
      js: ['./modules/guru-v70-typing-data.js', './modules/guru-v70-typing.js', './modules/guru-v70-typing-pro.js'],
      globalExport: 'GuruTyping',
      openMethod: 'open',
      deepLinkTab: 'typing',
      desc: 'Flagship MS-Word smooth-caret typing studio: 30-52px giant teleprompter, 10-finger hand tutor, EN/HI courses & mechanical sound (0 KB idle RAM).'
    },
    {
      id: 'phase5-pdfcomp',
      name: 'Pro Hybrid PDF Studio v7.0',
      shortLabel: 'PDF Studio',
      icon: '🗜️',
      version: '7.0.0',
      slot: 'topbar-dock',
      styleVariant: 'violet',
      loadMode: 'lazy',
      enabled: true,
      order: 50,
      css: ['./modules/guru-v70-pdf.css', './modules/guru-v70-pdf-tools.css'],
      js: ['./modules/guru-v70-pdf-engine.js', './modules/guru-v70-pdf.js', './modules/guru-v70-pdf-tools.js'],
      globalExport: 'GuruPdfComp',
      openMethod: 'open',
      deepLinkTab: 'pdf',
      desc: 'Crash-free Web Worker + Disk-Spill PDF studio: True Hybrid Vector compression, Exam KB Presets, Before/After preview & live Shayari stage (0 KB idle RAM).'
    },
    {
      id: 'v70-doctor',
      name: 'System Health & Sheet Troubleshooter',
      icon: '🩺',
      version: '7.1.0',
      slot: 'admin-controls',
      loadMode: 'lazy',
      enabled: true,
      order: 60,
      css: './modules/guru-v70-doctor.css',
      js: './modules/guru-v70-doctor.js',
      globalExport: 'GuruDoctor',
      desc: 'Live Admin health monitor & safe auto-repair for Google Sheets redundant/duplicate/blank rows, orphaned Drive files & local RAM/IndexedDB (0 KB idle RAM for students).'
    }
  ];

  function getC() { return window.GuruCore; }
  function getV() { return window.GuruV62; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeParse(str, fb) {
    try { return str ? JSON.parse(str) : fb; } catch (_) { return fb; }
  }

  /* ==================== 1. LOOSE-COUPLING EVENT BUS ==================== */
  const EventBus = {
    _map: Object.create(null),
    on(evt, fn) {
      if (!evt || typeof fn !== 'function') return () => {};
      (this._map[evt] || (this._map[evt] = [])).push(fn);
      return () => this.off(evt, fn);
    },
    off(evt, fn) {
      const list = this._map[evt];
      if (!list) return;
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    emit(evt, payload) {
      const list = this._map[evt];
      if (!list || !list.length) return;
      list.slice().forEach((fn) => {
        try { fn(payload); } catch (err) { console.warn('[GuruOS bus]', evt, err); }
      });
    }
  };

  /* ==================== 2. 2GB-RAM TIERED GPU GOVERNOR & LIVING BACKDROP ==================== */
  const PerfGovernor = {
    pref: localStorage.getItem('guru_v7_motion_pref') || 'auto', // auto | cinema | lite

    detectTier() {
      if (this.pref === 'cinema' || this.pref === 'lite') return this.pref;
      const mem = Number(navigator.deviceMemory || 0);
      const cores = Number(navigator.hardwareConcurrency || 0);
      const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (reduced || (mem > 0 && mem <= 2) || (cores > 0 && cores <= 2)) return 'lite';
      if (mem > 0 && mem <= 3) return 'balanced';
      return 'cinema';
    },

    mountLivingBackdrop() {
      if (document.getElementById('guruV7Backdrop')) return;
      const bg = document.createElement('div');
      bg.id = 'guruV7Backdrop';
      bg.setAttribute('aria-hidden', 'true');
      bg.innerHTML = `
        <div class="v7-aurora-wave v7-aw-1"></div>
        <div class="v7-aurora-wave v7-aw-2"></div>
        <div class="v7-aurora-wave v7-aw-3"></div>
        <div class="v7-starlight v7-sl-a"></div>
        <div class="v7-starlight v7-sl-b"></div>
      `;
      document.body.insertBefore(bg, document.body.firstChild);
    },

    apply() {
      const tier = this.detectTier();
      document.documentElement.setAttribute('data-v7-tier', tier);
      this.mountLivingBackdrop();
      const btn = document.getElementById('v7MotionToggle');
      if (btn) {
        btn.textContent = tier === 'lite' ? '⚡ Ultra-Fast' : '✨ Cinematic';
        btn.title = 'Switch between Cinematic 3D Motion and Ultra-Fast 2GB-RAM Mode';
      }
    },

    toggleUserMode() {
      const cur = this.detectTier();
      this.pref = cur === 'lite' ? 'cinema' : 'lite';
      try { localStorage.setItem('guru_v7_motion_pref', this.pref); } catch (_) {}
      this.apply();
      const C = getC();
      if (C && C.toast) {
        C.toast(this.pref === 'lite' ? '⚡ Ultra-Fast 2GB-RAM Mode Active' : '✨ Cinematic 3D Poetic Mode Active', 'ok', 1800);
      }
    },

    mountMotionToggle() {
      const tools = document.querySelector('#topBar .top-tools');
      if (!tools || document.getElementById('v7MotionToggle')) return;
      const btn = document.createElement('button');
      btn.id = 'v7MotionToggle';
      btn.type = 'button';
      btn.onclick = () => this.toggleUserMode();
      tools.appendChild(btn);
      this.apply();
    }
  };

  /* ==================== 3. UNIVERSAL TEMPLATE PARSER (NO-CODE VALUE ADDITION) ==================== */
  const Templates = {
    parsePipeLines(rawText, defaultAuthor, defaultTag) {
      const lines = String(rawText || '').replace(/\r/g, '').split('\n');
      const items = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith('#') || line.startsWith('//')) continue;
        const parts = line.split('|').map((x) => x.trim());
        const text = parts[0] || '';
        if (text.length < 4) continue;
        items.push({
          id: 'Q_' + (i + 1) + '_' + Math.abs(hashStr(text)).toString(36),
          text,
          author: parts[1] || defaultAuthor || 'TheGuru-ExamO',
          tag: parts[2] || defaultTag || 'Inspiration'
        });
      }
      return items;
    },
    formatPipeLines(items) {
      return (Array.isArray(items) ? items : [])
        .map((it) => `${it.text || ''} | ${it.author || 'TheGuru-ExamO'} | ${it.tag || 'Shayari'}`)
        .join('\n');
    },
    async copyText(str, okMsg) {
      const C = getC();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(str);
        } else {
          const ta = document.createElement('textarea');
          ta.value = str;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        if (C && C.toast) C.toast(okMsg || 'Copied to clipboard!', 'ok', 1800);
        return true;
      } catch (_) {
        if (C && C.toast) C.toast('Copy failed — please select and copy manually.', 'warn');
        return false;
      }
    }
  };

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* ==================== 4. PERMANENT BRANDING & EXTENSION SLOTS ==================== */
  function createBrandPill(tag) {
    const V = getV();
    if (V && V.BrandGuard && V.BrandGuard.createBrandPill) return V.BrandGuard.createBrandPill(tag);
    const wrap = document.createElement('span');
    wrap.className = 'guru-perm-brand';
    wrap.innerHTML = `<img src="${ICON_PATH}" alt="TheGuru-ExamO"><span class="guru-perm-brand-txt">TheGuru-ExamO</span>` +
      (tag ? `<span style="font-size:0.68rem;opacity:0.8;margin-left:3px;font-weight:800;">${esc(tag)}</span>` : '');
    return wrap;
  }

  const Slots = {
    get(slotName) {
      if (slotName === 'topbar-dock') {
        return document.querySelector('#topBar .top-tools');
      }
      if (slotName === 'home-ribbon') {
        let el = document.getElementById('v7SlotHomeRibbon');
        if (!el) {
          const pv = document.getElementById('practiceView') || document.getElementById('appMain');
          if (!pv) return null;
          el = document.createElement('div');
          el.id = 'v7SlotHomeRibbon';
          el.className = 'v7-slot-container';
          // Place right after hero/banner card if present, else top of practiceView
          const hero = pv.querySelector('.hero-card, .hero, .brand-hero, #heroCard');
          if (hero && hero.nextSibling) pv.insertBefore(el, hero.nextSibling);
          else pv.insertBefore(el, pv.firstChild);
        }
        return el;
      }
      if (slotName === 'admin-controls') {
        return document.getElementById('pane-controls');
      }
      if (slotName === 'student-hub') {
        return document.getElementById('studentView');
      }
      return null;
    }
  };

  /* ==================== 5. MICRO-KERNEL MODULE LOADER + CIRCUIT BREAKER ==================== */
  const loadedCss = new Set();
  const loadedJs = new Map(); // url -> Promise
  const registeredPlugins = new Map();
  const moduleHealth = Object.create(null);

  function showLazyToast(msg) {
    let t = document.getElementById('v7LazyToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'v7LazyToast';
      document.body.appendChild(t);
    }
    t.innerHTML = '';
    t.appendChild(createBrandPill('LOADING'));
    const sp = document.createElement('span');
    sp.textContent = msg || 'Opening studio...';
    t.appendChild(sp);
    t.classList.remove('hidden');
  }

  function hideLazyToast() {
    const t = document.getElementById('v7LazyToast');
    if (t) t.classList.add('hidden');
  }

  function injectCssOnce(href) {
    if (!href) return Promise.resolve();
    const norm = String(href).trim();
    if (loadedCss.has(norm) || document.querySelector(`link[href="${norm}"]`)) {
      loadedCss.add(norm);
      return Promise.resolve();
    }
    loadedCss.add(norm);
    return new Promise((resolve) => {
      const ln = document.createElement('link');
      ln.rel = 'stylesheet';
      ln.href = norm;
      ln.onload = () => resolve();
      ln.onerror = () => resolve();
      document.head.appendChild(ln);
    });
  }

  function injectJsOnce(src) {
    if (!src) return Promise.resolve();
    const norm = String(src).trim();
    if (loadedJs.has(norm)) return loadedJs.get(norm);
    if (document.querySelector(`script[src="${norm}"]`)) {
      const p = Promise.resolve();
      loadedJs.set(norm, p);
      return p;
    }
    const p = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = norm;
      sc.async = false;
      sc.onload = () => resolve();
      sc.onerror = () => {
        loadedJs.delete(norm);
        reject(new Error('Failed to load module script: ' + norm));
      };
      document.head.appendChild(sc);
    });
    loadedJs.set(norm, p);
    return p;
  }

  const GuruOS = {
    version: OS_VERSION,
    bus: EventBus,
    Perf: PerfGovernor,
    Templates,
    Slots,
    createBrandPill,
    registry: [],
    health: moduleHealth,
    _adminLazyHydrated: false,

    safeRun(modId, fn) {
      try {
        return fn();
      } catch (err) {
        moduleHealth[modId] = { status: 'error', error: err.message || String(err), at: Date.now() };
        console.warn(`[GuruOS CircuitBreaker] Module "${modId}" isolated:`, err);
        EventBus.emit('module:error', { id: modId, error: err });
        return null;
      }
    },

    registerModule(def) {
      if (!def || !def.id) return;
      registeredPlugins.set(def.id, def);
      moduleHealth[def.id] = { status: 'loaded', version: def.version || '1.0', at: Date.now() };
      EventBus.emit('module:registered', def);
      if (typeof def.init === 'function') {
        this.safeRun(def.id, () => def.init(this));
      }
    },

    getPlugin(id) {
      return registeredPlugins.get(id) || null;
    },

    mergeRegistries(baseList, overrideList) {
      const byId = Object.create(null);
      (baseList || []).forEach((m) => { if (m && m.id) byId[m.id] = Object.assign({}, m); });
      (overrideList || []).forEach((ov) => {
        if (!ov || !ov.id) return;
        byId[ov.id] = byId[ov.id] ? Object.assign({}, byId[ov.id], ov) : Object.assign({}, ov);
      });
      return Object.values(byId).sort((a, b) => Number(a.order || 100) - Number(b.order || 100));
    },

    async loadRegistry() {
      let fileReg = FALLBACK_REGISTRY.slice();
      try {
        const res = await fetch(REGISTRY_URL, { cache: 'no-cache' });
        if (res && res.ok) {
          const parsed = await res.json();
          if (Array.isArray(parsed) && parsed.length) fileReg = parsed;
        }
      } catch (_) {}

      const localOverride = safeParse(localStorage.getItem('guru_v7_mod_registry'), []);
      this.registry = this.mergeRegistries(fileReg, localOverride);
      return this.registry;
    },

    saveRegistryOverride() {
      try {
        localStorage.setItem('guru_v7_mod_registry', JSON.stringify(this.registry));
      } catch (_) {}
    },

    async ensureModuleLoaded(mod) {
      if (!mod || mod.enabled === false) return false;
      if (moduleHealth[mod.id] && moduleHealth[mod.id].status === 'loaded') return true;
      try {
        moduleHealth[mod.id] = { status: 'loading', at: Date.now() };
        const cssList = Array.isArray(mod.css) ? mod.css : (mod.css ? [mod.css] : []);
        const jsList = Array.isArray(mod.js) ? mod.js : (mod.js ? [mod.js] : []);
        for (const cUrl of cssList) await injectCssOnce(cUrl);
        for (const jUrl of jsList) await injectJsOnce(jUrl);
        // Wait briefly for module boot setTimeout if it exposes a global object
        if (mod.globalExport) {
          for (let tries = 0; tries < 25; tries++) {
            if (window[mod.globalExport]) break;
            await new Promise((r) => setTimeout(r, 25));
          }
        }
        moduleHealth[mod.id] = { status: 'loaded', version: mod.version || '1.0', at: Date.now() };
        // Clean up duplicate native topbar buttons if Kernel already renders the unified dock button
        this.dedupeDockButtons(mod);
        EventBus.emit('module:loaded', mod);
        this.renderAdminModuleManager();
        return true;
      } catch (err) {
        moduleHealth[mod.id] = { status: 'error', error: err.message || String(err), at: Date.now() };
        const C = getC();
        if (C && C.toast) C.toast(`Module "${mod.name}" failed to load: ${err.message}`, 'err');
        this.renderAdminModuleManager();
        return false;
      }
    },

    dedupeDockButtons(mod) {
      if (!mod || mod.loadMode !== 'lazy') return;
      // Existing v6.2 Typing & PDF modules inject #btnOpenTypingStudio / #btnOpenPdfStudio on load.
      // Keep the unified v7 dock button to prevent 2 buttons for the same tool!
      const mapLegacyId = {
        'phase4-typing': 'btnOpenTypingStudio',
        'phase5-pdfcomp': 'btnOpenPdfStudio'
      };
      const legId = mapLegacyId[mod.id];
      if (legId) {
        setTimeout(() => {
          const leg = document.getElementById(legId);
          const dockBtn = document.getElementById('v7Dock_' + mod.id);
          if (leg && dockBtn) leg.classList.add('hidden');
        }, 360);
      }
    },

    mountLazyDockLauncher(mod) {
      const dock = Slots.get('topbar-dock');
      if (!dock) return;
      const btnId = 'v7Dock_' + mod.id;
      let btn = document.getElementById(btnId);
      if (!btn) {
        btn = document.createElement('button');
        btn.id = btnId;
        btn.type = 'button';
        btn.className = 'v7-dock-btn' + (mod.styleVariant === 'violet' ? ' is-violet' : '');
        btn.innerHTML = `<span>${esc(mod.icon || '🧩')}</span><span>${esc(mod.shortLabel || mod.name)}</span>`;
        btn.onclick = async () => {
          btn.classList.add('is-loading');
          showLazyToast(`Opening ${mod.name}...`);
          try {
            const ok = await this.ensureModuleLoaded(mod);
            if (ok) {
              // Allow module boot routine to initialize cleanly
              await new Promise((r) => setTimeout(r, 80));
              const targetObj = mod.globalExport ? window[mod.globalExport] : registeredPlugins.get(mod.id);
              const fnName = mod.openMethod || 'open';
              if (targetObj && typeof targetObj[fnName] === 'function') {
                this.safeRun(mod.id, () => targetObj[fnName]());
              }
            }
          } finally {
            btn.classList.remove('is-loading');
            hideLazyToast();
          }
        };
        dock.insertBefore(btn, dock.firstChild);
      }
      btn.classList.toggle('hidden', mod.enabled === false);
    },

    async bootModules() {
      await this.loadRegistry();
      const params = new URLSearchParams(location.search);
      const reqTab = (params.get('tab') || '').toLowerCase();

      for (const mod of this.registry) {
        if (mod.enabled === false) {
          moduleHealth[mod.id] = { status: 'disabled' };
          continue;
        }
        const isDeepLinked = mod.deepLinkTab && reqTab === String(mod.deepLinkTab).toLowerCase();
        if (mod.loadMode === 'lazy' && !isDeepLinked) {
          moduleHealth[mod.id] = { status: 'idle-0kb' };
          if (mod.slot === 'topbar-dock') this.mountLazyDockLauncher(mod);
        } else {
          if (mod.slot === 'topbar-dock') this.mountLazyDockLauncher(mod);
          await this.ensureModuleLoaded(mod);
        }
      }
      this.renderAdminModuleManager();
    },

    /* ==================== 6. DELTA-SYNC & CLOUD PERSISTENCE HOOK ==================== */
    installKernelHooks() {
      const C = getC();
      if (!C) return;

      // View transition event emission + auto-hydrate admin control cards for lazy modules when Admin opens
      if (C.showView && !C._v7KernelViewHook) {
        const origShow = C.showView;
        C.showView = function (v) {
          origShow(v);
          EventBus.emit('view:change', v);
          if (v === 'admin') {
            GuruOS.renderAdminModuleManager();
            if (!GuruOS._adminLazyHydrated) {
              GuruOS._adminLazyHydrated = true;
              // Hydrate enabled lazy modules when Admin unlocks panel so their Control Cards appear
              GuruOS.registry.filter((m) => m.enabled !== false && m.loadMode === 'lazy').forEach((m) => {
                GuruOS.ensureModuleLoaded(m);
              });
            }
          }
        };
        C._v7KernelViewHook = true;
      }

      // Delta-Sync + Module Registry Cloud Sync Hook
      if (C.Cloud && C.Cloud.call && !C.Cloud._v7DeltaHook) {
        const origCall = C.Cloud.call.bind(C.Cloud);
        C.Cloud.call = async function (action, data) {
          let payload = Object.assign({}, data || {});
          if (action === 'bootstrapBundle' && !payload.forceFull && C.AppState && Number(C.AppState.revision || 0) > 0 && !C.AppState.isAdminUnlocked) {
            payload.clientRevision = Number(C.AppState.revision || 0);
          }
          if (action === 'publishAllChanges') {
            payload.moduleRegistry = GuruOS.registry;
            EventBus.emit('cloud:beforePublish', payload);
          }
          const resp = await origCall(action, payload);
          if (action === 'bootstrapBundle' && resp && resp.ok) {
            if (resp.unchanged) {
              EventBus.emit('sync:delta', { unchanged: true, revision: resp.revision });
            } else {
              if (Array.isArray(resp.moduleRegistry) && resp.moduleRegistry.length) {
                GuruOS.registry = GuruOS.mergeRegistries(GuruOS.registry, resp.moduleRegistry);
                GuruOS.saveRegistryOverride();
                GuruOS.registry.forEach((m) => {
                  const dockBtn = document.getElementById('v7Dock_' + m.id);
                  if (dockBtn) dockBtn.classList.toggle('hidden', m.enabled === false);
                });
              }
              EventBus.emit('cloud:bootstrap', resp);
            }
          }
          return resp;
        };
        C.Cloud._v7DeltaHook = true;
      }
    },

    /* ==================== 7. ADMIN PLUG-AND-PLAY MODULE MANAGER ==================== */
    renderAdminModuleManager() {
      const pane = document.getElementById('pane-controls');
      if (!pane) return;
      let card = document.getElementById('v7ModuleManagerCard');
      if (!card) {
        card = document.createElement('div');
        card.id = 'v7ModuleManagerCard';
        card.className = 'adm-card v7-glass-card';
        card.style.borderColor = 'rgba(14, 165, 233, 0.48)';
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <div>
              <h3 style="margin:0;">🧩 v7.0 Open-Ended Plug-and-Play Module Manager</h3>
              <div style="font-size:0.76rem;color:var(--text-2);font-weight:700;">Enable/disable, reorder, or plug in future modules anytime — zero index.html or sw.js editing!</div>
            </div>
            <button type="button" class="btn btn-3d btn-sm" id="v7BtnToggleAddMod">➕ Plug In New Module</button>
          </div>

          <div id="v7AddModForm" class="hidden" style="padding:12px;border-radius:14px;background:var(--surface-2);border:1.5px dashed var(--v7-cyan);margin-bottom:12px;">
            <div style="font-weight:800;font-size:0.84rem;margin-bottom:8px;">🔌 Register a New External / Future Module</div>
            <div class="form-grid">
              <div class="field"><label>Module ID *</label><input class="inp" id="v7NewModId" placeholder="e.g. flashcards-pro"></div>
              <div class="field"><label>Display Name *</label><input class="inp" id="v7NewModName" placeholder="e.g. Flashcards Studio"></div>
              <div class="field"><label>Icon</label><input class="inp" id="v7NewModIcon" value="✨" placeholder="Emoji"></div>
              <div class="field">
                <label>Load Strategy (RAM)</label>
                <select class="sel" id="v7NewModLoad">
                  <option value="lazy">⚡ Lazy (0 KB Idle — Best for 2GB RAM)</option>
                  <option value="eager">🚀 Eager (Load on Startup)</option>
                </select>
              </div>
              <div class="field"><label>JS File Path *</label><input class="inp" id="v7NewModJs" placeholder="./modules/my-tool.js"></div>
              <div class="field"><label>CSS File Path (Optional)</label><input class="inp" id="v7NewModCss" placeholder="./modules/my-tool.css"></div>
              <div class="field"><label>Global Export Name (For Lazy Open)</label><input class="inp" id="v7NewModExp" placeholder="e.g. GuruFlashcards"></div>
              <div class="field">
                <label>Extension Slot</label>
                <select class="sel" id="v7NewModSlot">
                  <option value="topbar-dock">Topbar Command Dock</option>
                  <option value="home-ribbon">Home Page Ribbon</option>
                  <option value="student-hub">Student Hub</option>
                  <option value="admin-controls">Admin Only</option>
                </select>
              </div>
            </div>
            <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-emerald btn-sm" id="v7BtnSaveNewMod">✅ Add &amp; Activate Module</button>
              <button type="button" class="btn btn-ghost btn-sm" id="v7BtnCancelNewMod">Cancel</button>
            </div>
          </div>

          <div id="v7ModListWrap" style="display:grid;gap:8px;"></div>
        `;
        pane.insertBefore(card, pane.firstChild);

        document.getElementById('v7BtnToggleAddMod').onclick = () => {
          document.getElementById('v7AddModForm').classList.toggle('hidden');
        };
        document.getElementById('v7BtnCancelNewMod').onclick = () => {
          document.getElementById('v7AddModForm').classList.add('hidden');
        };
        document.getElementById('v7BtnSaveNewMod').onclick = async () => {
          const C = getC();
          const id = (document.getElementById('v7NewModId').value || '').trim().replace(/[^A-Za-z0-9_-]+/g, '-').toLowerCase();
          const name = (document.getElementById('v7NewModName').value || '').trim();
          const js = (document.getElementById('v7NewModJs').value || '').trim();
          if (!id || !name || !js) {
            if (C && C.toast) C.toast('Module ID, Name, and JS Path are required.', 'warn');
            return;
          }
          const newMod = {
            id,
            name,
            shortLabel: name.slice(0, 14),
            icon: (document.getElementById('v7NewModIcon').value || '🧩').trim(),
            version: '1.0.0',
            slot: document.getElementById('v7NewModSlot').value,
            loadMode: document.getElementById('v7NewModLoad').value,
            enabled: true,
            order: (this.registry.length + 1) * 10,
            css: (document.getElementById('v7NewModCss').value || '').trim(),
            js,
            globalExport: (document.getElementById('v7NewModExp').value || '').trim(),
            openMethod: 'open',
            custom: true,
            desc: 'Custom plug-in module added via Admin Plug-and-Play Manager.'
          };
          this.registry = this.mergeRegistries(this.registry, [newMod]);
          this.saveRegistryOverride();
          if (newMod.slot === 'topbar-dock') this.mountLazyDockLauncher(newMod);
          if (newMod.loadMode === 'eager') await this.ensureModuleLoaded(newMod);
          document.getElementById('v7AddModForm').classList.add('hidden');
          this.renderAdminModuleManager();
          if (C && C.toast) C.toast(`Module "${name}" plugged in! Click SUBMIT & PUBLISH LIVE to sync Cloud.`, 'ok', 2600);
        };
      }

      const listEl = document.getElementById('v7ModListWrap');
      if (!listEl) return;

      listEl.innerHTML = this.registry.map((m, idx) => {
        const h = moduleHealth[m.id] || { status: m.enabled === false ? 'disabled' : 'idle-0kb' };
        const stBadge = h.status === 'loaded'
          ? '<span class="v7-pill-tag">🟢 Loaded</span>'
          : h.status === 'idle-0kb'
            ? '<span class="v7-pill-tag is-lazy">⚡ Idle (0 KB RAM)</span>'
            : h.status === 'error'
              ? '<span class="v7-pill-tag is-err">⚠️ Isolated Error</span>'
              : '<span class="v7-pill-tag" style="opacity:0.55;">⏸️ Disabled</span>';
        return `
          <div class="v7-mod-row">
            <div class="v7-mod-meta">
              <div class="v7-mod-title">
                <span>${esc(m.icon || '🧩')} ${esc(m.name)}</span>
                <span class="v7-pill-tag">${esc(m.loadMode === 'lazy' ? 'LAZY' : 'EAGER')}</span>
                ${stBadge}
              </div>
              <div class="v7-mod-sub">${esc(m.desc || m.js)}</div>
            </div>
            <div class="v7-mod-actions">
              <button type="button" class="btn btn-ghost btn-sm" data-v7-mv="${idx}" data-dir="-1" title="Move Up">▲</button>
              <button type="button" class="btn btn-ghost btn-sm" data-v7-mv="${idx}" data-dir="1" title="Move Down">▼</button>
              <label style="display:inline-flex;align-items:center;gap:5px;font-size:0.78rem;font-weight:800;cursor:pointer;">
                <input type="checkbox" data-v7-en="${esc(m.id)}" ${m.enabled !== false ? 'checked' : ''}> ON
              </label>
              ${m.custom ? `<button type="button" class="btn btn-rose btn-sm" data-v7-del="${esc(m.id)}">🗑️</button>` : ''}
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-v7-en]').forEach((chk) => {
        chk.onchange = async () => {
          const id = chk.getAttribute('data-v7-en');
          const mod = this.registry.find((x) => x.id === id);
          if (!mod) return;
          mod.enabled = chk.checked;
          this.saveRegistryOverride();
          const dockBtn = document.getElementById('v7Dock_' + id);
          if (dockBtn) dockBtn.classList.toggle('hidden', !mod.enabled);
          if (mod.enabled && mod.loadMode === 'eager') await this.ensureModuleLoaded(mod);
          EventBus.emit('module:toggle', { id, enabled: mod.enabled });
          this.renderAdminModuleManager();
          const C = getC();
          if (C && C.toast) C.toast(`${mod.name} ${mod.enabled ? 'enabled' : 'disabled'}. Publish Live to sync.`, 'ok', 2000);
        };
      });

      listEl.querySelectorAll('[data-v7-mv]').forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.getAttribute('data-v7-mv'));
          const ni = i + Number(btn.getAttribute('data-dir'));
          if (ni < 0 || ni >= this.registry.length) return;
          [this.registry[i], this.registry[ni]] = [this.registry[ni], this.registry[i]];
          this.registry.forEach((m, k) => { m.order = (k + 1) * 10; });
          this.saveRegistryOverride();
          this.renderAdminModuleManager();
        };
      });

      listEl.querySelectorAll('[data-v7-del]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-v7-del');
          this.registry = this.registry.filter((x) => x.id !== id);
          this.saveRegistryOverride();
          const dockBtn = document.getElementById('v7Dock_' + id);
          if (dockBtn) dockBtn.remove();
          this.renderAdminModuleManager();
        };
      });
    }
  };

  window.GuruOS = GuruOS;

  function startKernel() {
    PerfGovernor.apply();
    PerfGovernor.mountMotionToggle();
    GuruOS.installKernelHooks();
    GuruOS.bootModules();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(startKernel, 75));
  } else {
    setTimeout(startKernel, 75);
  }
})();
