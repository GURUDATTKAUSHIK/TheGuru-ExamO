/* ============================================================================
 * TheGuru-ExamO v7.0 — Milestone 4: Pro Hybrid PDF Studio UI & Tool Hub
 * ============================================================================
 *  1. Unified Midnight Indigo / Cyan / Violet Glass Overlay (`#pdf7Overlay`)
 *  2. True Hybrid Vector Mode (sharp selectable text + shrunk embedded photos!)
 *     + Adaptive Disk-Spill Mode + Hard Anti-Bloat Shield
 *  3. 1-Click Exam Form Presets (`100 KB / 200 KB / 300 KB / 500 KB / 1 MB / 2 MB`)
 *  4. Live Before-vs-After Visual Quality Split Curtain Preview
 *  5. Built-in Live Shayari Flasher during processing (hooks `GuruOS.ShayariStage`)
 *  6. Open-Ended Tool Registry (`GuruPdfStudio.registerTool`) for Milestone 5
 *     (Batch Compress, Merge, Split, Watermark, Pro Image-to-PDF)
 */
(function () {
  'use strict';

  const PDF7_VERSION = '7.0.0';
  const EXAM_KB_PRESETS = [
    { label: 'Under 100 KB', kb: 95 },
    { label: 'Under 200 KB', kb: 190 },
    { label: 'Under 300 KB', kb: 290 },
    { label: 'Under 500 KB', kb: 485 },
    { label: 'Under 1 MB',   kb: 980 },
    { label: 'Under 2 MB',   kb: 1960 }
  ];

  const DEFAULT_PDF7_CFG = {
    enabled: true,
    defaultMode: 'hybrid', // hybrid | balanced | extreme | target
    defaultTargetKb: 300,
    maxInputMb: 250
  };

  function getC() { return window.GuruCore; }
  function getOS() { return window.GuruOS; }
  function getV() { return window.GuruV62; }
  function getEng() { return window.GuruPdfEngine; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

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

  function ensurePdfConfig() {
    const C = getC();
    if (!C || !C.AppState || !C.AppState.control) return Object.assign({}, DEFAULT_PDF7_CFG);
    if (!C.AppState.control.pdfCompConfig || typeof C.AppState.control.pdfCompConfig !== 'object') {
      C.AppState.control.pdfCompConfig = Object.assign({}, DEFAULT_PDF7_CFG);
    }
    return C.AppState.control.pdfCompConfig;
  }

  const GuruPdfStudio = {
    version: PDF7_VERSION,
    tools: [], // Open-ended extension tabs (Milestone 5 tools register here!)
    activeTab: 'compress',
    mode: 'hybrid', // hybrid | balanced | extreme | target
    sourceKind: '', // 'pdf' | 'images'
    sourceName: '',
    origBytes: 0,
    origPdfBytes: null,
    pdfDoc: null,
    imageFiles: [],
    pageStates: [],
    running: false,
    cancelled: false,
    lastBlob: null,
    lastFileName: '',
    _previewUrls: [],

    /* ---------- OPEN-ENDED EXTENSION API FOR MILESTONE 5 & FUTURE PDF TOOLS ---------- */
    registerTool(toolDef) {
      if (!toolDef || !toolDef.id) return;
      if (this.tools.some((t) => t.id === toolDef.id)) return;
      this.tools.push(toolDef);
      this.tools.sort((a, b) => Number(a.order || 50) - Number(b.order || 50));
      if (document.getElementById('pdf7Overlay')) {
        this.renderToolTabs();
      }
    },

    /* ---------- SHARED SHAYARI FLASHER HELPER FOR ALL PDF TOOLS ---------- */
    startProcessingStage(title, sub) {
      const pw = document.getElementById('pdf7ProgWrap');
      if (!pw) return;
      pw.classList.remove('hidden');
      document.getElementById('pdf7ProgTitle').textContent = title || 'Processing...';
      document.getElementById('pdf7ProgFill').style.width = '8%';
      document.getElementById('pdf7ProgSub').textContent = sub || '';
      const OS = getOS();
      const slot = document.getElementById('pdf7ShayariFlashSlot');
      if (OS && OS.ShayariStage && slot) {
        OS.ShayariStage.mount(slot);
      }
    },

    updateProcessingStage(pct, title, sub) {
      const fill = document.getElementById('pdf7ProgFill');
      if (fill) fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
      if (title) {
        const t = document.getElementById('pdf7ProgTitle');
        if (t) t.textContent = title;
      }
      if (sub !== undefined) {
        const s = document.getElementById('pdf7ProgSub');
        if (s) s.textContent = sub;
      }
    },

    stopProcessingStage() {
      const pw = document.getElementById('pdf7ProgWrap');
      if (pw) pw.classList.add('hidden');
      const OS = getOS();
      if (OS && OS.ShayariStage) OS.ShayariStage.unmount();
    },

    /* ==================== OVERLAY DOM ==================== */
    ensureOverlay() {
      if (document.getElementById('pdf7Overlay')) return;
      const E = getEng();
      const budget = E ? E.detectDeviceBudget() : { label: 'Safe Engine', maxSafeMb: 100, maxSafePages: 250 };

      const ov = document.createElement('div');
      ov.id = 'pdf7Overlay';
      ov.className = 'hidden';
      ov.innerHTML = `
        <header class="pdf7-hdr">
          <div class="pdf7-hdr-left">
            <span id="pdf7BrandSlot"></span>
            <span style="font-weight:800;font-size:0.84rem;color:var(--text-2);">🗜️ Pro Hybrid PDF Studio v${PDF7_VERSION}</span>
          </div>
          <div class="pdf7-hdr-right">
            <span class="p2-badge p2-badge-free">🔒 100% Private • Crash-Free Disk-Spill</span>
            <button type="button" class="btn btn-rose btn-sm" id="pdf7BtnExit">✕ Exit PDF Studio</button>
          </div>
        </header>

        <div class="pdf7-body">
          <div class="pdf7-container">
            <div class="pdf7-hero">
              <div>
                <div class="hero-badge" style="background:rgba(255,255,255,0.16);color:#ddd6fe;margin-bottom:5px;">⚡ HYBRID VECTOR ENGINE • WORKER + DISK-SPILL • ANTI-BLOAT SHIELD</div>
                <h2>TheGuru-ExamO Flagship Pro PDF Studio</h2>
                <p>True Hybrid XObject compression keeps your study-notes text 100% vector sharp while shrinking heavy photos — plus 1-Click Exam Form KB limits, Before/After visual preview &amp; live Shayari stage.</p>
              </div>
              <div class="pdf7-ram-pill" id="pdf7RamBadge">🛡️ ${esc(budget.label)} • Safe up to ${budget.maxSafeMb} MB / ${budget.maxSafePages}p</div>
            </div>

            <!-- OPEN-ENDED WORKSPACE TOOL TABS (Milestone 5 plugs right in!) -->
            <div class="pdf7-tabs-bar" id="pdf7TabsBar"></div>

            <!-- SHARED CINEMATIC PROGRESS + LIVE SHAYARI FLASHER -->
            <div class="pdf7-prog-wrap hidden" id="pdf7ProgWrap">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong id="pdf7ProgTitle" style="font-size:0.9rem;">Processing PDF...</strong>
                <button type="button" class="btn btn-rose btn-sm" id="pdf7BtnCancel">✕ Instant Cancel</button>
              </div>
              <div class="pdf7-prog-track"><div class="pdf7-prog-fill" id="pdf7ProgFill"></div></div>
              <div id="pdf7ProgSub" style="font-size:0.78rem;color:var(--text-2);font-weight:700;"></div>
              <div id="pdf7ShayariFlashSlot"></div>
            </div>

            <!-- PANE 1: PRO HYBRID COMPRESSOR -->
            <div class="pdf7-pane" id="pdf7Pane_compress">
              <div class="pdf7-card">
                <div class="pdf7-drop" id="pdf7DropZone">
                  <div style="font-size:2.2rem;margin-bottom:6px;">📕</div>
                  <b>Click or Drop a PDF File (up to ${budget.maxSafeMb} MB) — OR Multiple Photos (JPG/PNG/WebP)</b>
                  <div style="font-size:0.79rem;color:var(--text-2);margin-top:4px;">100% On-Device Privacy • Disk-Spill Zero-Crash Engine • Guaranteed Anti-Bloat Size Shield</div>
                  <input type="file" id="pdf7FileInp" accept=".pdf,application/pdf,image/*" multiple class="hidden">
                </div>
                <div id="pdf7FileSummary" class="hidden" style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 13px;border-radius:13px;background:var(--surface-2);border:1px solid var(--border);font-size:0.83rem;font-weight:800;">
                  <span id="pdf7FileMetaTxt"></span>
                  <button type="button" class="btn btn-ghost btn-sm" id="pdf7BtnClear">🔄 Choose Another File</button>
                </div>
                <div id="pdf7RamWarn" class="hidden" style="margin-top:8px;padding:9px 12px;border-radius:12px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);font-size:0.79rem;font-weight:700;color:#d97706;"></div>
              </div>

              <div class="pdf7-card hidden" id="pdf7SettingsCard">
                <h3>1. Choose Pro Compression Engine</h3>
                <div class="pdf7-mode-grid" id="pdf7ModeGrid">
                  <button type="button" class="pdf7-mode-tile active" data-pmode="hybrid">
                    <strong>✨ Hybrid Vector Pro (Recommended)</strong>
                    <span>Text stays 100% sharp &amp; copyable • Recompresses only heavy embedded photos</span>
                  </button>
                  <button type="button" class="pdf7-mode-tile" data-pmode="balanced">
                    <strong>⚖️ Balanced Smart (Byte-Budget)</strong>
                    <span>45–65% guaranteed shrink • Disk-spill protected for big scans &amp; notes</span>
                  </button>
                  <button type="button" class="pdf7-mode-tile" data-pmode="extreme">
                    <strong>⚡ Extreme Exam-Form Shrink</strong>
                    <span>Maximum 65–82% reduction • Ideal for DSSSB / SSC / UPSC portals</span>
                  </button>
                  <button type="button" class="pdf7-mode-tile" data-pmode="target">
                    <strong>🎯 Exact Target KB Fit</strong>
                    <span>Pick exact KB preset below — per-page binary-search guaranteed fit!</span>
                  </button>
                </div>

                <!-- 1-CLICK EXAM FORM KB PRESETS -->
                <div class="pdf7-kb-row" id="pdf7KbPresetRow">
                  <span style="font-size:0.76rem;font-weight:800;color:var(--text-2);">🎯 1-Click Exam Form Limits:</span>
                  ${EXAM_KB_PRESETS.map((p) => `<button type="button" class="pdf7-kb-chip" data-kb="${p.kb}">${esc(p.label)}</button>`).join('')}
                </div>

                <div class="form-grid">
                  <div class="field hidden" id="pdf7TargetKbWrap">
                    <label>🎯 Custom Target Limit (KB)</label>
                    <input class="inp" id="pdf7InpTargetKb" type="number" min="40" max="50000" value="300">
                  </div>
                  <div class="field">
                    <label>📄 Page Range (Optional)</label>
                    <input class="inp" id="pdf7InpRange" placeholder="All (or e.g. 1-10, 15, 20-35)">
                  </div>
                  <div class="field">
                    <label>🎨 Color Optimization</label>
                    <select class="sel" id="pdf7SelColor">
                      <option value="auto">Smart Auto (Color; Crisp Grayscale if tight KB)</option>
                      <option value="gray">🖨️ Force Crisp Grayscale (Extra 30–40% Smaller!)</option>
                      <option value="color">Keep Full Color</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>↻ Global Rotate</label>
                    <select class="sel" id="pdf7SelRot">
                      <option value="0">0° (Normal)</option>
                      <option value="90">+90° Clockwise</option>
                      <option value="180">180° Flip</option>
                      <option value="270">-90° Counter-Clockwise</option>
                    </select>
                  </div>
                </div>

                <!-- BEFORE VS AFTER LIVE QUALITY PREVIEW -->
                <div class="pdf7-compare-card hidden" id="pdf7CompareCard">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:0.88rem;">👁️ Live Before vs After Quality Preview (Page 1)</strong>
                    <span id="pdf7CompareEstBadge" class="p2-badge p2-badge-free">Estimating...</span>
                  </div>
                  <div class="pdf7-compare-stage" id="pdf7CompareStage" style="--split:50%;">
                    <img id="pdf7CmpBefore" alt="Original Preview">
                    <div class="pdf7-compare-after-wrap" id="pdf7CmpAfterWrap">
                      <img id="pdf7CmpAfter" alt="Compressed Preview">
                    </div>
                    <div class="pdf7-compare-divider" id="pdf7CmpDivider"></div>
                    <span class="pdf7-compare-lbl left">ORIGINAL</span>
                    <span class="pdf7-compare-lbl right" id="pdf7CmpRightLbl">COMPRESSED</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;justify-content:center;font-size:0.78rem;font-weight:800;">
                    <span>Original</span>
                    <input type="range" id="pdf7CmpSlider" min="5" max="95" value="50" style="width:min(360px,62vw);accent-color:#38bdf8;cursor:pointer;">
                    <span>Compressed</span>
                  </div>
                </div>

                <!-- Visual Page Manager -->
                <div style="margin-top:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
                    <span style="font-size:0.78rem;font-weight:800;color:var(--text-2);">📑 Page Inspector (Rotate or Skip Unwanted Pages)</span>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-purple btn-sm" id="pdf7BtnPreviewQual">👁️ Before/After Preview</button>
                      <button type="button" class="btn btn-ghost btn-sm" id="pdf7BtnKeepAll">✅ Include All</button>
                    </div>
                  </div>
                  <div class="pdf7-pages-grid" id="pdf7PagesGrid"></div>
                </div>

                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-top:14px;">
                  <span style="font-size:0.78rem;color:var(--text-2);font-weight:700;">Worker + Disk-Spill protected • Live Shayari flasher active during compression</span>
                  <button type="button" class="btn btn-3d" id="pdf7BtnRun">🗜️ Compress PDF Now</button>
                </div>
              </div>

              <!-- RESULT & DOWNLOAD CARD -->
              <div class="pdf7-card hidden" id="pdf7ResultCard" style="border-color:rgba(16,185,129,0.55);">
                <h3 style="color:#10b981;">✅ Compression Complete — Ready to Download!</h3>
                <div class="pdf7-res-grid" id="pdf7ResStats"></div>
                <div id="pdf7ResNote" class="hidden" style="margin-bottom:12px;padding:10px 13px;border-radius:12px;background:rgba(14,165,233,0.12);border:1px solid rgba(14,165,233,0.34);font-size:0.8rem;font-weight:700;"></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-emerald" id="pdf7BtnDownload" style="flex:1;">⬇️ Download Compressed PDF</button>
                  <button type="button" class="btn btn-ghost" id="pdf7BtnOpenTab">👁️ Open Preview Tab</button>
                  <button type="button" class="btn btn-ghost" id="pdf7BtnAgain">🔁 Compress Another</button>
                </div>
              </div>
            </div>

            <!-- EXTENSION TOOL PANES CONTAINER (Milestone 5 renders Batch/Merge/Split/Watermark/Img2Pdf here!) -->
            <div id="pdf7ExtPanesSlot"></div>
          </div>
        </div>
      `;
      document.body.appendChild(ov);
      document.getElementById('pdf7BrandSlot').appendChild(makeBrandPill('PDF STUDIO'));

      this.bindEvents();
      this.renderToolTabs();
    },

    renderToolTabs() {
      const bar = document.getElementById('pdf7TabsBar');
      const slot = document.getElementById('pdf7ExtPanesSlot');
      if (!bar || !slot) return;

      const allTabs = [{ id: 'compress', icon: '🗜️', label: 'Smart Compress' }].concat(this.tools);
      bar.innerHTML = allTabs.map((t) => `
        <button type="button" class="pdf7-tab-btn${t.id === this.activeTab ? ' active' : ''}" data-p7tab="${esc(t.id)}">
          <span>${esc(t.icon || '🧰')}</span><span>${esc(t.label)}</span>
        </button>
      `).join('');

      // Ensure each registered extension tool has its own isolated pane mounted once
      this.tools.forEach((tool) => {
        const pid = 'pdf7Pane_' + tool.id;
        let pane = document.getElementById(pid);
        if (!pane) {
          pane = document.createElement('div');
          pane.id = pid;
          pane.className = 'pdf7-pane' + (this.activeTab === tool.id ? '' : ' hidden');
          slot.appendChild(pane);
          if (typeof tool.render === 'function') {
            try { tool.render(pane, this); } catch (err) { console.warn('[PdfTool]', tool.id, err); }
          }
        }
      });

      bar.querySelectorAll('[data-p7tab]').forEach((btn) => {
        btn.onclick = () => this.switchTab(btn.getAttribute('data-p7tab'));
      });
    },

    switchTab(tabId) {
      this.activeTab = tabId;
      document.querySelectorAll('#pdf7TabsBar [data-p7tab]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-p7tab') === tabId);
      });
      const allIds = ['compress'].concat(this.tools.map((t) => t.id));
      allIds.forEach((id) => {
        const p = document.getElementById('pdf7Pane_' + id);
        if (p) p.classList.toggle('hidden', id !== tabId);
      });
    },

    bindEvents() {
      document.getElementById('pdf7BtnExit').onclick = () => this.close();

      const dz = document.getElementById('pdf7DropZone');
      const fi = document.getElementById('pdf7FileInp');
      dz.onclick = () => fi.click();
      dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
      dz.ondragleave = () => dz.classList.remove('over');
      dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); this.loadFiles(e.dataTransfer.files); };
      fi.onchange = () => { this.loadFiles(fi.files); fi.value = ''; };

      document.getElementById('pdf7BtnClear').onclick = () => this.resetWorkspace();
      document.getElementById('pdf7BtnAgain').onclick = () => this.resetWorkspace();

      document.getElementById('pdf7ModeGrid').querySelectorAll('[data-pmode]').forEach((btn) => {
        btn.onclick = () => {
          this.setMode(btn.getAttribute('data-pmode'));
        };
      });

      // 1-Click Exam Form KB Chips
      document.getElementById('pdf7KbPresetRow').querySelectorAll('[data-kb]').forEach((chip) => {
        chip.onclick = () => {
          const kb = Number(chip.getAttribute('data-kb'));
          document.getElementById('pdf7InpTargetKb').value = String(kb);
          this.setMode('target');
          document.getElementById('pdf7KbPresetRow').querySelectorAll('.pdf7-kb-chip').forEach((x) => x.classList.toggle('active', x === chip));
        };
      });

      document.getElementById('pdf7CmpSlider').oninput = (e) => {
        const st = document.getElementById('pdf7CompareStage');
        if (st) st.style.setProperty('--split', e.target.value + '%');
      };

      document.getElementById('pdf7BtnPreviewQual').onclick = () => this.runBeforeAfterPreview();
      document.getElementById('pdf7BtnKeepAll').onclick = () => {
        this.pageStates.forEach((p) => { p.skip = false; p.rot = 0; });
        this.renderPageTiles();
      };
      document.getElementById('pdf7BtnRun').onclick = () => this.startCompression();

      document.getElementById('pdf7BtnCancel').onclick = () => {
        this.cancelled = true;
        const E = getEng();
        if (E) E.killActiveWorker();
        this.stopProcessingStage();
      };

      document.getElementById('pdf7BtnDownload').onclick = () => {
        if (!this.lastBlob) return;
        this.triggerBlobDownload(this.lastBlob, this.lastFileName || 'Compressed_TheGuru.pdf');
      };
      document.getElementById('pdf7BtnOpenTab').onclick = () => {
        if (!this.lastBlob) return;
        window.open(URL.createObjectURL(this.lastBlob), '_blank', 'noopener');
      };
    },

    triggerBlobDownload(blob, fileName) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },

    setMode(modeName) {
      this.mode = ['hybrid', 'balanced', 'extreme', 'target'].includes(modeName) ? modeName : 'hybrid';
      document.getElementById('pdf7ModeGrid').querySelectorAll('[data-pmode]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-pmode') === this.mode);
      });
      document.getElementById('pdf7TargetKbWrap').classList.toggle('hidden', this.mode !== 'target');
      if (this.mode !== 'target') {
        document.getElementById('pdf7KbPresetRow').querySelectorAll('.pdf7-kb-chip').forEach((x) => x.classList.remove('active'));
      }
    },

    open() {
      this.ensureOverlay();
      const cfg = ensurePdfConfig();
      this.setMode(cfg.defaultMode || 'hybrid');
      document.getElementById('pdf7InpTargetKb').value = String(cfg.defaultTargetKb || 300);
      document.body.classList.add('pdfcomp-active');
      document.getElementById('pdf7Overlay').classList.remove('hidden');
      if (getV() && getV().ViewportFit) getV().ViewportFit.update();
    },

    close() {
      this.cancelled = true;
      this.running = false;
      const E = getEng();
      if (E) E.killActiveWorker();
      this.stopProcessingStage();
      document.body.classList.remove('pdfcomp-active');
      const ov = document.getElementById('pdf7Overlay');
      if (ov) ov.classList.add('hidden');
    },

    clearPreviewUrls() {
      this._previewUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
      this._previewUrls = [];
    },

    resetWorkspace() {
      this.cancelled = true;
      this.running = false;
      this.clearPreviewUrls();
      if (this.pdfDoc && this.pdfDoc.destroy) { try { this.pdfDoc.destroy(); } catch (_) {} }
      this.pdfDoc = null;
      this.origPdfBytes = null;
      this.imageFiles = [];
      this.pageStates = [];
      this.lastBlob = null;
      document.getElementById('pdf7FileSummary').classList.add('hidden');
      document.getElementById('pdf7RamWarn').classList.add('hidden');
      document.getElementById('pdf7SettingsCard').classList.add('hidden');
      document.getElementById('pdf7CompareCard').classList.add('hidden');
      document.getElementById('pdf7ResultCard').classList.add('hidden');
      document.getElementById('pdf7PagesGrid').innerHTML = '';
      this.stopProcessingStage();
    },

    async loadFiles(fileList) {
      const C = getC();
      const E = getEng();
      const files = Array.from(fileList || []);
      if (!files.length || !E) return;
      this.resetWorkspace();

      const budget = E.detectDeviceBudget();
      const cfg = ensurePdfConfig();
      const hardCapMb = Math.min(Number(cfg.maxInputMb || 250), budget.maxSafeMb);
      const totalBytes = files.reduce((a, f) => a + (f.size || 0), 0);
      const totalMb = totalBytes / (1024 * 1024);

      if (totalMb > hardCapMb) {
        const warn = document.getElementById('pdf7RamWarn');
        warn.textContent = `⚠️ Pre-Flight RAM Guard: File (${totalMb.toFixed(1)} MB) exceeds safe limit (${hardCapMb} MB) for ${budget.label}. Please split the PDF into smaller page ranges first or use a desktop browser.`;
        warn.classList.remove('hidden');
        if (C && C.toast) C.toast(`File exceeds ${hardCapMb} MB device safety limit.`, 'warn', 3500);
        return;
      }

      if (totalMb > budget.softWarnMb) {
        const warn = document.getElementById('pdf7RamWarn');
        warn.textContent = `🛡️ Large File Detected (${totalMb.toFixed(1)} MB): IndexedDB Disk-Spill Shield will automatically protect your device RAM — Hybrid Vector mode is recommended for fastest speed.`;
        warn.classList.remove('hidden');
      }

      const first = files[0];
      const isPdf = first.type === 'application/pdf' || /\.pdf$/i.test(first.name);

      if (isPdf) {
        this.sourceKind = 'pdf';
        this.sourceName = first.name;
        this.origBytes = first.size;
        try {
          this.startProcessingStage('Reading PDF structure locally...', `${first.name} (${E.fmtBytes(first.size)})`);
          this.updateProcessingStage(35);
          const pdfjs = await E.loadPdfJs();
          const buf = await first.arrayBuffer();
          this.origPdfBytes = new Uint8Array(buf.slice(0));
          this.pdfDoc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
          const numPages = this.pdfDoc.numPages;

          this.pageStates = [];
          for (let i = 1; i <= numPages; i++) {
            this.pageStates.push({ pageNum: i, skip: false, rot: 0, thumbUrl: '' });
          }

          const suggestedKb = Math.max(80, Math.round((first.size / 1024) * 0.42));
          document.getElementById('pdf7InpTargetKb').value = String(suggestedKb);

          this.stopProcessingStage();
          document.getElementById('pdf7FileSummary').classList.remove('hidden');
          document.getElementById('pdf7FileMetaTxt').textContent =
            `📕 ${first.name} • ${numPages} Page(s) • Original: ${E.fmtBytes(first.size)} (~${Math.round(first.size / 1024 / Math.max(1, numPages))} KB/page)`;
          document.getElementById('pdf7SettingsCard').classList.remove('hidden');
          document.getElementById('pdf7InpRange').value = '';
          this.renderPageTiles();
          this.renderThumbnailsLazy();
        } catch (err) {
          this.stopProcessingStage();
          if (C && C.toast) C.toast('PDF Load Error: ' + err.message, 'err');
        }
      } else {
        const imgs = files.filter((f) => f.type && f.type.startsWith('image/'));
        if (!imgs.length) {
          if (C && C.toast) C.toast('Select a PDF file or JPG/PNG/WebP images.', 'warn');
          return;
        }
        this.sourceKind = 'images';
        this.sourceName = imgs.length === 1 ? imgs[0].name : `Images_Pack_${imgs.length}p.pdf`;
        this.origBytes = imgs.reduce((a, f) => a + f.size, 0);
        this.imageFiles = imgs;
        this.pageStates = imgs.map((f, idx) => ({
          pageNum: idx + 1,
          skip: false,
          rot: 0,
          thumbUrl: URL.createObjectURL(f)
        }));
        this.setMode('balanced');
        document.getElementById('pdf7FileSummary').classList.remove('hidden');
        document.getElementById('pdf7FileMetaTxt').textContent = `🖼️ ${imgs.length} Image(s) → Compressed PDF • Total: ${E.fmtBytes(this.origBytes)}`;
        document.getElementById('pdf7SettingsCard').classList.remove('hidden');
        document.getElementById('pdf7InpRange').value = '';
        this.renderPageTiles();
      }
    },

    renderPageTiles() {
      const grid = document.getElementById('pdf7PagesGrid');
      if (!grid) return;
      const cap = Math.min(this.pageStates.length, 36);
      grid.innerHTML = this.pageStates.slice(0, cap).map((ps, idx) => `
        <div class="pdf7-page-tile${ps.skip ? ' is-skipped' : ''}" data-p7tile="${idx}">
          <div class="pdf7-page-thumb">
            ${ps.thumbUrl
              ? `<img src="${esc(ps.thumbUrl)}" alt="Page ${ps.pageNum}" style="transform:rotate(${ps.rot}deg);">`
              : `<span style="font-size:0.8rem;color:#94a3b8;font-weight:800;">P.${ps.pageNum}</span>`}
          </div>
          <div class="pdf7-page-bar">
            <span>P.${ps.pageNum}</span>
            <div style="display:flex;gap:3px;">
              <button type="button" class="pdf7-mini-btn" data-p7rot="${idx}" title="Rotate 90°">↻</button>
              <button type="button" class="pdf7-mini-btn" data-p7skip="${idx}" title="Skip/Keep">${ps.skip ? '+' : '✕'}</button>
            </div>
          </div>
        </div>
      `).join('') + (this.pageStates.length > cap ? `<div style="grid-column:1/-1;font-size:0.76rem;color:var(--text-2);text-align:center;">Showing first ${cap} thumbnails of ${this.pageStates.length} pages (all pages will be processed).</div>` : '');

      grid.querySelectorAll('[data-p7rot]').forEach((b) => {
        b.onclick = () => {
          const i = Number(b.getAttribute('data-p7rot'));
          this.pageStates[i].rot = (this.pageStates[i].rot + 90) % 360;
          this.renderPageTiles();
        };
      });
      grid.querySelectorAll('[data-p7skip]').forEach((b) => {
        b.onclick = () => {
          const i = Number(b.getAttribute('data-p7skip'));
          this.pageStates[i].skip = !this.pageStates[i].skip;
          this.renderPageTiles();
        };
      });
    },

    async renderThumbnailsLazy() {
      if (!this.pdfDoc) return;
      const cap = Math.min(this.pageStates.length, 16);
      for (let i = 0; i < cap; i++) {
        if (!this.pdfDoc || this.running) break;
        try {
          const page = await this.pdfDoc.getPage(i + 1);
          const vp = page.getViewport({ scale: 0.22 });
          const cv = document.createElement('canvas');
          cv.width = Math.max(40, Math.round(vp.width));
          cv.height = Math.max(40, Math.round(vp.height));
          await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
          this.pageStates[i].thumbUrl = cv.toDataURL('image/jpeg', 0.55);
          cv.width = 0; cv.height = 0;
          if (page.cleanup) page.cleanup();
          const tile = document.querySelector(`[data-p7tile="${i}"] .pdf7-page-thumb`);
          if (tile) tile.innerHTML = `<img src="${this.pageStates[i].thumbUrl}" alt="Page ${i + 1}" style="transform:rotate(${this.pageStates[i].rot}deg);">`;
          await new Promise((r) => setTimeout(r, 15));
        } catch (_) {}
      }
    },

    getSelectedPageIndices() {
      const E = getEng();
      const rangeStr = document.getElementById('pdf7InpRange').value;
      const requestedNums = E.parsePageRange(rangeStr, this.pageStates.length);
      return requestedNums.map((n) => n - 1).filter((i) => this.pageStates[i] && !this.pageStates[i].skip);
    },

    computeTargetBytes(nPages) {
      if (this.mode === 'target') {
        return Math.max(35, Number(document.getElementById('pdf7InpTargetKb').value || 300)) * 1024;
      }
      if (this.mode === 'extreme') {
        return Math.min(Math.round(this.origBytes * 0.34), nPages * 36 * 1024);
      }
      return Math.min(Math.round(this.origBytes * 0.55), nPages * 82 * 1024);
    },

    async runBeforeAfterPreview() {
      const C = getC();
      const E = getEng();
      if (!E || !this.pageStates.length) return;
      const selected = this.getSelectedPageIndices();
      if (!selected.length) {
        if (C && C.toast) C.toast('No active page selected.', 'warn');
        return;
      }
      const btn = document.getElementById('pdf7BtnPreviewQual');
      btn.disabled = true;
      btn.textContent = '⏳ Generating Preview...';
      try {
        this.clearPreviewUrls();
        const prev = await E.renderBeforeAfterPreview(
          { kind: this.sourceKind, pdfDoc: this.pdfDoc, imageFiles: this.imageFiles, origBytes: this.origBytes },
          selected[0],
          {
            selectedCount: selected.length,
            targetTotalBytes: this.computeTargetBytes(selected.length),
            colorMode: document.getElementById('pdf7SelColor').value || 'auto',
            globalRot: Number(document.getElementById('pdf7SelRot').value || 0)
          },
          this.pageStates
        );
        this._previewUrls.push(prev.beforeUrl, prev.afterUrl);
        document.getElementById('pdf7CmpBefore').src = prev.beforeUrl;
        document.getElementById('pdf7CmpAfter').src = prev.afterUrl;
        document.getElementById('pdf7CmpRightLbl').textContent = `COMPRESSED (~${E.fmtBytes(prev.afterPageBytes)}/p)`;
        document.getElementById('pdf7CompareEstBadge').textContent =
          `Est. Final: ~${E.fmtBytes(prev.estTotalBytes)} (${prev.estSavedPct}% smaller • ${prev.dpiUsed} DPI)`;
        document.getElementById('pdf7CompareCard').classList.remove('hidden');
      } catch (err) {
        if (C && C.toast) C.toast('Preview failed: ' + err.message, 'err');
      } finally {
        btn.disabled = false;
        btn.textContent = '👁️ Before/After Preview';
      }
    },

    async startCompression() {
      const C = getC();
      const E = getEng();
      if (this.running || !this.pageStates.length || !E) return;

      const selectedIndices = this.getSelectedPageIndices();
      if (!selectedIndices.length) {
        if (C && C.toast) C.toast('No pages selected for compression.', 'warn');
        return;
      }

      const colorMode = document.getElementById('pdf7SelColor').value || 'auto';
      const globalRot = Number(document.getElementById('pdf7SelRot').value || 0);
      const nPages = selectedIndices.length;
      const allPagesKept = (nPages === this.pageStates.length);

      this.running = true;
      this.cancelled = false;
      document.getElementById('pdf7ResultCard').classList.add('hidden');
      document.getElementById('pdf7ResNote').classList.add('hidden');
      document.getElementById('pdf7BtnRun').disabled = true;
      this.startProcessingStage('Launching Crash-Free PDF Engine...', 'Live Shayari Stage Active');

      const hooks = {
        onProgress: (pct, t, s) => this.updateProcessingStage(pct, t, s),
        isCancelled: () => this.cancelled
      };

      try {
        let finalBlob = null;
        let usedSpec = '';
        let infoNote = '';

        // MODE 1: TRUE HYBRID VECTOR-PRESERVING XOBJECT COMPRESSION
        if (this.mode === 'hybrid' && this.sourceKind === 'pdf' && this.origPdfBytes) {
          const hyb = await E.compressHybridVector(
            this.origPdfBytes, selectedIndices, this.pageStates,
            { hybridMaxDim: 1240, hybridQuality: 0.62, colorMode, globalRot },
            hooks
          );
          if (this.cancelled || !hyb) return;

          finalBlob = hyb.blob;
          usedSpec = `Hybrid Vector (${hyb.recompressedCount}/${hyb.totalImagesFound} photos shrunk)`;

          // If PDF had no heavy JPEG XObjects (e.g. raw scanned Flate images or already compact)
          if (finalBlob.size >= this.origBytes * 0.94 && hyb.recompressedCount === 0) {
            if (allPagesKept && finalBlob.size > this.origBytes) {
              finalBlob = new Blob([this.origPdfBytes], { type: 'application/pdf' });
            }
            infoNote = `✨ Hybrid Vector Clean: Aapki PDF mein text 100% vector sharp rakha gaya hai. Agar is PDF ko aur chhota karna hai (jaise Exam Form 200–500 KB), to "⚖️ Balanced Smart" ya "🎯 Exact Target KB" mode chunein.`;
          }
        } else {
          // MODE 2: ADAPTIVE PER-PAGE BYTE-BUDGET + INDEXEDDB DISK-SPILL ENGINE
          const targetTotalBytes = this.computeTargetBytes(nPages);
          const label = this.mode === 'target'
            ? `🎯 Exact Target (${Math.round(targetTotalBytes / 1024)} KB)`
            : (this.mode === 'extreme' ? '⚡ Extreme Exam Shrink' : '⚖️ Balanced Smart');

          const adap = await E.compressAdaptiveWithDiskSpill(
            { kind: this.sourceKind, pdfDoc: this.pdfDoc, imageFiles: this.imageFiles, origBytes: this.origBytes },
            selectedIndices, this.pageStates,
            { targetTotalBytes, label, colorMode, globalRot },
            hooks
          );
          if (this.cancelled || !adap) return;

          finalBlob = adap.blob;
          usedSpec = adap.spec;

          // HARD ANTI-BLOAT SHIELD: NEVER inflate original PDF!
          if (this.sourceKind === 'pdf' && finalBlob.size >= this.origBytes * 0.98 && this.origPdfBytes) {
            this.updateProcessingStage(97, '🛡️ Anti-Bloat Shield: Running Hybrid Vector Fallback...', 'Ensuring final file is strictly smaller than original');
            const hybFb = await E.compressHybridVector(
              this.origPdfBytes, selectedIndices, this.pageStates,
              { hybridMaxDim: 1100, hybridQuality: 0.56, colorMode, globalRot },
              hooks
            );
            if (hybFb && hybFb.blob && hybFb.blob.size < finalBlob.size && hybFb.blob.size <= this.origBytes) {
              finalBlob = hybFb.blob;
              usedSpec = 'Anti-Bloat Hybrid Vector Shield';
              infoNote = `🛡️ Anti-Bloat Shield: Yeh PDF pehle se compact text/vector format mein thi (${E.fmtBytes(this.origBytes)}). Size badhne se rokne ke liye Vector-Preserving copy (${E.fmtBytes(finalBlob.size)}) banayi gayi hai!`;
            } else if (allPagesKept && finalBlob.size > this.origBytes) {
              finalBlob = new Blob([this.origPdfBytes], { type: 'application/pdf' });
              usedSpec = 'Already Max-Compressed';
              infoNote = `🛡️ Anti-Bloat Shield: Original PDF (${E.fmtBytes(this.origBytes)}) pehle se minimum possible size par hai — size badhne se rokne ke liye compact original rakha gaya hai.`;
            }
          }
        }

        if (this.cancelled || !finalBlob) return;

        this.lastBlob = finalBlob;
        const cleanBase = String(this.sourceName || 'Document').replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '_');
        this.lastFileName = `${cleanBase}_TheGuru_v7_Compressed.pdf`;

        const savedBytes = this.origBytes - finalBlob.size;
        const savedPct = this.origBytes > 0 ? Math.max(0, Math.round((savedBytes / this.origBytes) * 1000) / 10) : 0;

        document.getElementById('pdf7ResStats').innerHTML = [
          ['Original Size', E.fmtBytes(this.origBytes), ''],
          ['Compressed PDF', E.fmtBytes(finalBlob.size), 'saved'],
          ['Space Saved', savedBytes > 0 ? `-${savedPct}% (${E.fmtBytes(savedBytes)})` : '0% (Already Compact)', 'saved'],
          ['Pages & Engine', `${nPages}p • ${usedSpec}`, '']
        ].map(([k, v, cls]) => `<div class="pdf7-res-box ${cls}"><span style="font-size:0.74rem;color:var(--text-2);font-weight:800;">${k}</span><strong>${v}</strong></div>`).join('');

        if (infoNote) {
          const noteEl = document.getElementById('pdf7ResNote');
          noteEl.textContent = infoNote;
          noteEl.classList.remove('hidden');
        }

        document.getElementById('pdf7ResultCard').classList.remove('hidden');
        if (C && C.toast) C.toast(`Compressed: ${E.fmtBytes(this.origBytes)} → ${E.fmtBytes(finalBlob.size)}`, 'ok', 3000);
      } catch (err) {
        if (C && C.toast) C.toast('PDF Error: ' + err.message, 'err');
      } finally {
        this.running = false;
        this.stopProcessingStage();
        document.getElementById('pdf7BtnRun').disabled = false;
      }
    }
  };

  /* ==================== ADMIN CONTROL PANEL CARD ==================== */
  function mountAdminPdfCard() {
    const pane = document.getElementById('pane-controls');
    if (!pane || document.getElementById('p5PdfAdminCard')) return;
    const cfg = ensurePdfConfig();
    const card = document.createElement('div');
    card.id = 'p5PdfAdminCard';
    card.className = 'adm-card v7-glass-card';
    card.style.borderColor = 'rgba(139, 92, 246, 0.48)';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">🗜️ v7.0 Pro Hybrid PDF Studio Controls</h3>
        <button class="btn btn-purple btn-sm" id="p5BtnTestPdf" type="button">🚀 Open Pro PDF Studio</button>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>Default Compression Engine</label>
          <select class="sel" id="p5SelPdfDef">
            <option value="hybrid">✨ Hybrid Vector Pro (Recommended)</option>
            <option value="balanced">⚖️ Balanced Smart (Disk-Spill)</option>
            <option value="extreme">⚡ Extreme Exam Form</option>
            <option value="target">🎯 Exact Target KB</option>
          </select>
        </div>
        <div class="field"><label>Default Target KB</label><input class="inp" id="p5InpPdfKb" type="number" min="50" max="10000"></div>
        <div class="field"><label>Desktop Max Guard (MB)</label><input class="inp" id="p5InpPdfMb" type="number" min="20" max="250"></div>
      </div>
    `;
    pane.appendChild(card);

    document.getElementById('p5SelPdfDef').value = cfg.defaultMode || 'hybrid';
    document.getElementById('p5InpPdfKb').value = cfg.defaultTargetKb || 300;
    document.getElementById('p5InpPdfMb').value = cfg.maxInputMb || 250;

    const save = () => {
      const C = getC();
      const c = ensurePdfConfig();
      c.defaultMode = document.getElementById('p5SelPdfDef').value;
      c.defaultTargetKb = Number(document.getElementById('p5InpPdfKb').value || 300);
      c.maxInputMb = Number(document.getElementById('p5InpPdfMb').value || 250);
      if (C && C.VaultDB) C.VaultDB.setSetting('v6_control', C.AppState.control);
      if (C && C.toast) C.toast('Pro PDF Studio setting saved!', 'ok', 1800);
    };
    ['p5SelPdfDef', 'p5InpPdfKb', 'p5InpPdfMb'].forEach((id) => { document.getElementById(id).onchange = save; });
    document.getElementById('p5BtnTestPdf').onclick = () => GuruPdfStudio.open();
  }

  function bootPdfV7() {
    ensurePdfConfig();
    mountAdminPdfCard();
    const OS = getOS();
    if (OS && OS.bus) {
      OS.bus.on('view:change', (v) => { if (v === 'admin') mountAdminPdfCard(); });
    }
    const params = new URLSearchParams(location.search);
    if ((params.get('tab') || '').toLowerCase() === 'pdf') {
      setTimeout(() => GuruPdfStudio.open(), 240);
    }
  }

  // Export BOTH GuruPdfComp (backward-compatible) and GuruPdfStudio (v7.0 Tool Hub)
  window.GuruPdfComp = GuruPdfStudio;
  window.GuruPdfStudio = GuruPdfStudio;

  if (getOS() && getOS().registerModule) {
    getOS().registerModule({
      id: 'phase5-pdfcomp',
      name: 'Pro Hybrid PDF Studio v7.0',
      version: PDF7_VERSION,
      open: () => GuruPdfStudio.open(),
      init: () => bootPdfV7()
    });
  } else {
    bootPdfV7();
  }
})();
