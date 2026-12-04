/* ============================================================================
 * TheGuru-ExamO v7.0 — Template-Driven Kinetic Shayari & Quotes Studio
 * ============================================================================
 *  1. Copy-Paste Template Engine in Admin Panel (1-Click Copy Template -> Bulk Paste -> Publish)
 *  2. Continuous Kinetic Moving Shayari Ribbon on Home Page (hover/touch pause)
 *  3. 1-Click Branded Shayari PNG Card Exporter (with Madrigalle "TheGuru-ExamO" watermark!)
 *  4. Shared `GuruOS.ShayariStage` Processing Flasher (auto-hooks into PDF Compressor!)
 *  5. Offline IndexedDB + Cloud `Quotes_Shayari` Sheet Tab Sync
 */
(function () {
  'use strict';

  const DEFAULT_QUOTES = [
    {
      id: 'DEF_1',
      text: 'मंज़िलें उन्हें नहीं मिलती जिनके ख़्वाब बड़े होते हैं, बल्कि उन्हें मिलती हैं जो ज़िद पर अड़े होते हैं।',
      author: 'GuruDatt Kaushik',
      tag: 'Motivation'
    },
    {
      id: 'DEF_2',
      text: 'वक़्त लगता है खुद को तराशने में, हीरा भी कोयले से एक दिन में नहीं बनता।',
      author: 'TheGuru-ExamO',
      tag: 'Shayari'
    },
    {
      id: 'DEF_3',
      text: 'ख़ामोशी से की गई मेहनत एक दिन इतनी तेज़ गूँजती है कि पूरी दुनिया सुनती है।',
      author: 'GuruDatt Kaushik',
      tag: 'Focus'
    },
    {
      id: 'DEF_4',
      text: 'कागज़ अपनी क़िस्मत से उड़ता है, लेकिन पतंग अपनी क़ाबिलियत से — तैयारी ऐसी करो कि हर परीक्षा आसान लगे।',
      author: 'TheGuru-ExamO',
      tag: 'Exam Spirit'
    },
    {
      id: 'DEF_5',
      text: 'रफ़्तार और सटीकता दोनों अभ्यास की संतान हैं — हर रोज़ का छोटा कदम ही बड़ी जीत बनाता है।',
      author: 'TheGuru-ExamO',
      tag: 'Discipline'
    },
    {
      id: 'DEF_6',
      text: 'हर सुबह एक नया अवसर लेकर आती है, बस कल के आलस को आज के हौसले से हराना होता है।',
      author: 'GuruDatt Kaushik',
      tag: 'Shayari'
    }
  ];

  const DEFAULT_SHYR_CFG = {
    showHomeRibbon: true,
    showInPdfProcessing: true,
    ribbonSpeedSecs: 34,
    flashIntervalMs: 4500
  };

  const TEMPLATE_SAMPLE = [
    '# TheGuru-ExamO Shayari & Quotes Bulk Template',
    '# Format: Shayari ya Quote | Author (Optional) | Tag (Optional)',
    '# (Chahein to bina "|" ke seedha har nayi line mein 1 Shayari paste kar dein!)',
    'मंज़िलें उन्हें नहीं मिलती जिनके ख़्वाब बड़े होते हैं, बल्कि उन्हें मिलती हैं जो ज़िद पर अड़े होते हैं। | GuruDatt Kaushik | Motivation',
    'वक़्त लगता है खुद को तराशने में, हीरा भी कोयले से एक दिन में नहीं बनता। | TheGuru-ExamO | Shayari',
    'ख़ामोशी से की गई मेहनत एक दिन शोर मचाती है। | GuruDatt Kaushik | Focus'
  ].join('\n');

  function getC() { return window.GuruCore; }
  function getOS() { return window.GuruOS; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeParse(str, fb) {
    try { return str ? JSON.parse(str) : fb; } catch (_) { return fb; }
  }

  const ShayariStudio = {
    quotes: [],
    cfg: Object.assign({}, DEFAULT_SHYR_CFG),
    paused: false,

    loadLocal() {
      const savedQ = safeParse(localStorage.getItem('guru_v7_quotes'), null);
      this.quotes = (Array.isArray(savedQ) && savedQ.length) ? savedQ : DEFAULT_QUOTES.slice();
      const savedCfg = safeParse(localStorage.getItem('guru_v7_quotes_cfg'), null);
      if (savedCfg && typeof savedCfg === 'object') {
        this.cfg = Object.assign({}, DEFAULT_SHYR_CFG, savedCfg);
      }
    },

    saveLocal() {
      try {
        localStorage.setItem('guru_v7_quotes', JSON.stringify(this.quotes));
        localStorage.setItem('guru_v7_quotes_cfg', JSON.stringify(this.cfg));
      } catch (_) {}
      const C = getC();
      if (C && C.VaultDB) {
        C.VaultDB.setSetting('v7_quotes', this.quotes).catch(() => {});
        C.VaultDB.setSetting('v7_quotes_cfg', this.cfg).catch(() => {});
      }
    },

    /* ---------- 1-CLICK BRANDED SHAYARI PNG CARD GENERATOR ---------- */
    downloadBrandedCard(quoteObj) {
      if (!quoteObj) return;
      const cv = document.createElement('canvas');
      const W = 1080, H = 1080;
      cv.width = W;
      cv.height = H;
      const ctx = cv.getContext('2d');

      // Deep Midnight Indigo + Teal Royal Backdrop
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#070b16');
      grad.addColorStop(0.52, '#132554');
      grad.addColorStop(1, '#0c5c63');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Soft Aurora Orbs
      const orb1 = ctx.createRadialGradient(210, 200, 20, 210, 200, 420);
      orb1.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      orb1.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = orb1;
      ctx.fillRect(0, 0, W, H);

      const orb2 = ctx.createRadialGradient(880, 860, 20, 880, 860, 440);
      orb2.addColorStop(0, 'rgba(20, 184, 166, 0.30)');
      orb2.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = orb2;
      ctx.fillRect(0, 0, W, H);

      // Luminous Outer Glass Border
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.lineWidth = 4;
      ctx.strokeRect(56, 56, W - 112, H - 112);

      // Top Tag Pill
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.fillRect(W / 2 - 150, 118, 300, 48);
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillStyle = '#bae6fd';
      ctx.textAlign = 'center';
      ctx.fillText('✨ ' + String(quoteObj.tag || 'SHAYARI').toUpperCase(), W / 2, 150);

      // Wrapped Quote Body
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 44px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
      const words = String(quoteObj.text || '').split(/\s+/);
      const lines = [];
      let cur = '';
      const maxW = W - 210;
      for (let i = 0; i < words.length; i++) {
        const test = cur ? (cur + ' ' + words[i]) : words[i];
        if (ctx.measureText(test).width > maxW && cur) {
          lines.push(cur);
          cur = words[i];
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);

      const lineH = 74;
      const startY = Math.max(270, (H / 2) - ((lines.length * lineH) / 2) + 20);
      lines.slice(0, 8).forEach((ln, idx) => {
        ctx.fillText(ln, W / 2, startY + idx * lineH);
      });

      // Author Line
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillStyle = '#5eead4';
      ctx.fillText('— ' + String(quoteObj.author || 'TheGuru-ExamO'), W / 2, startY + Math.min(lines.length, 8) * lineH + 58);

      // Bottom Permanent Brand Watermark
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(220, H - 158);
      ctx.lineTo(W - 220, H - 158);
      ctx.stroke();

      ctx.font = '700 42px "MadrigalleLogo", "MadrigalleFatExpert", Georgia, serif';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText('TheGuru-ExamO', W / 2, H - 102);

      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = 'TheGuru-ExamO_Shayari_Card.png';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); cv.width = 0; cv.height = 0; }, 300);

      const C = getC();
      if (C && C.toast) C.toast('Branded Shayari Card downloaded!', 'ok', 2000);
    },

    /* ---------- HOME PAGE KINETIC MOVING SHAYARI RIBBON ---------- */
    renderHomeRibbon() {
      const OS = getOS();
      if (!OS) return;
      const slot = OS.Slots.get('home-ribbon');
      if (!slot) return;

      let shell = document.getElementById('v7ShayariRibbon');
      if (!shell) {
        shell = document.createElement('section');
        shell.id = 'v7ShayariRibbon';
        shell.className = 'shyr-shell';
        slot.insertBefore(shell, slot.firstChild);
      }

      const modEntry = (OS.registry || []).find((m) => m.id === 'v70-shayari');
      const isOff = this.cfg.showHomeRibbon === false || (modEntry && modEntry.enabled === false) || !this.quotes.length;
      shell.classList.toggle('hidden', isOff);
      if (isOff) return;

      // Duplicate array once for seamless infinite GPU marquee loop
      const doubled = this.quotes.concat(this.quotes);
      const speed = Math.max(16, Number(this.cfg.ribbonSpeedSecs || 34));

      shell.innerHTML = `
        <div class="shyr-hdr">
          <div class="shyr-hdr-left">
            <span id="shyrRibBrandSlot"></span>
            <span class="shyr-title-badge">✨ शायरी &amp; प्रेरणा प्रवाह (${this.quotes.length})</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" class="shyr-mini-btn" id="shyrBtnPause">${this.paused ? '▶ Play Flow' : '⏸ Pause'}</button>
          </div>
        </div>
        <div class="shyr-marquee-viewport" id="shyrMarqueeVp">
          <div class="shyr-track" style="--shyr-speed:${speed}s;">
            ${doubled.map((q, idx) => {
              const realIdx = idx % this.quotes.length;
              return `
                <article class="shyr-card">
                  <div class="shyr-text">“${esc(q.text)}”</div>
                  <div class="shyr-foot">
                    <div class="shyr-author">
                      <span>— ${esc(q.author || 'TheGuru-ExamO')}</span>
                      <span class="shyr-tag">${esc(q.tag || 'Shayari')}</span>
                    </div>
                    <div class="shyr-acts">
                      <button type="button" class="shyr-mini-btn" data-shyr-cp="${realIdx}" title="Copy Shayari">📋</button>
                      <button type="button" class="shyr-mini-btn" data-shyr-card="${realIdx}" title="Download Branded Card">🖼️</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      `;

      const brandSlot = document.getElementById('shyrRibBrandSlot');
      if (brandSlot) brandSlot.appendChild(OS.createBrandPill('SHAYARI'));

      shell.classList.toggle('is-paused', this.paused);
      document.getElementById('shyrBtnPause').onclick = () => {
        this.paused = !this.paused;
        shell.classList.toggle('is-paused', this.paused);
        document.getElementById('shyrBtnPause').textContent = this.paused ? '▶ Play Flow' : '⏸ Pause';
      };

      // Touch-hold pause on mobile
      const vp = document.getElementById('shyrMarqueeVp');
      vp.addEventListener('touchstart', () => shell.classList.add('is-paused'), { passive: true });
      vp.addEventListener('touchend', () => { if (!this.paused) shell.classList.remove('is-paused'); }, { passive: true });

      shell.querySelectorAll('[data-shyr-cp]').forEach((b) => {
        b.onclick = () => {
          const q = this.quotes[Number(b.getAttribute('data-shyr-cp'))];
          if (q) OS.Templates.copyText(`"${q.text}"\n— ${q.author || 'TheGuru-ExamO'} (via TheGuru-ExamO)`, 'Shayari copied!');
        };
      });
      shell.querySelectorAll('[data-shyr-card]').forEach((b) => {
        b.onclick = () => {
          const q = this.quotes[Number(b.getAttribute('data-shyr-card'))];
          if (q) this.downloadBrandedCard(q);
        };
      });
    },

    /* ---------- SHARED PROCESSING-STAGE SHAYARI FLASHER (FOR PDF & FUTURE MODULES) ---------- */
    createFlasherApi() {
      let timer = 0;
      let idx = 0;
      return {
        mount(containerEl, opts = {}) {
          this.unmount();
          if (!containerEl || ShayariStudio.cfg.showInPdfProcessing === false || !ShayariStudio.quotes.length) return;
          const OS = getOS();
          let box = containerEl.querySelector('.shyr-flash-stage');
          if (!box) {
            box = document.createElement('div');
            box.className = 'shyr-flash-stage';
            containerEl.appendChild(box);
          }
          idx = Math.floor(Math.random() * ShayariStudio.quotes.length);
          const renderOne = () => {
            const q = ShayariStudio.quotes[idx % ShayariStudio.quotes.length];
            box.innerHTML = `
              <div style="display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="shyr-flash-brand"></span>
                <span class="shyr-tag">✨ ${esc(q.tag || 'Shayari')}</span>
              </div>
              <div class="shyr-flash-quote">“${esc(q.text)}”</div>
              <div class="shyr-flash-author">— ${esc(q.author || 'TheGuru-ExamO')}</div>
            `;
            const bs = box.querySelector('.shyr-flash-brand');
            if (bs && OS) bs.appendChild(OS.createBrandPill());
          };
          renderOne();
          const ms = Math.max(2500, Number(opts.intervalMs || ShayariStudio.cfg.flashIntervalMs || 4500));
          timer = setInterval(() => {
            if (!document.body.contains(box)) { this.unmount(); return; }
            const qEl = box.querySelector('.shyr-flash-quote');
            if (qEl) qEl.classList.add('is-fading');
            setTimeout(() => {
              idx = (idx + 1) % ShayariStudio.quotes.length;
              renderOne();
            }, 380);
          }, ms);
        },
        unmount() {
          if (timer) clearInterval(timer);
          timer = 0;
        }
      };
    },

    /* ---------- AUTO-HOOK INTO PDF COMPRESSOR PROCESSING BAR ---------- */
    watchPdfProgressForShayari() {
      const OS = getOS();
      if (!OS || !OS.ShayariStage) return;
      const attachToPdfProg = () => {
        const pw = document.getElementById('pdfcProgWrap');
        if (!pw || pw.dataset.v7ShyrBound) return;
        pw.dataset.v7ShyrBound = '1';
        const obs = new MutationObserver(() => {
          const visible = !pw.classList.contains('hidden');
          if (visible) OS.ShayariStage.mount(pw);
          else OS.ShayariStage.unmount();
        });
        obs.observe(pw, { attributes: true, attributeFilter: ['class'] });
      };
      OS.bus.on('module:loaded', (m) => { if (m && m.id === 'phase5-pdfcomp') setTimeout(attachToPdfProg, 200); });
      document.addEventListener('click', (e) => {
        if (e.target && (e.target.id === 'pdfcBtnRun' || e.target.closest('#pdfcBtnRun'))) {
          setTimeout(attachToPdfProg, 60);
        }
      });
    },

    /* ---------- ADMIN COPY-PASTE TEMPLATE MANAGER ---------- */
    mountAdminCard() {
      const pane = document.getElementById('pane-controls');
      const OS = getOS();
      if (!pane || !OS || document.getElementById('v7ShayariAdminCard')) return;

      const card = document.createElement('div');
      card.id = 'v7ShayariAdminCard';
      card.className = 'adm-card v7-glass-card';
      card.style.borderColor = 'rgba(20, 184, 166, 0.48)';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;">✨ v7.0 Shayari &amp; Quotes Copy-Paste Template Studio</h3>
            <div style="font-size:0.76rem;color:var(--text-2);font-weight:700;">Paste your Shayari/Quotes once using the ready template — auto-flows on Home Page &amp; flashes during PDF Processing!</div>
          </div>
          <button type="button" class="btn btn-purple btn-sm" id="v7ShyrCopyTpl">📋 Copy Ready Template</button>
        </div>

        <div class="form-grid" style="margin-bottom:10px;">
          <label class="toggle-row" style="margin:0;">
            <span>✨ Show Moving Shayari Ribbon on Home</span>
            <input type="checkbox" id="v7ChkShyrHome">
          </label>
          <label class="toggle-row" style="margin:0;">
            <span>🗜️ Flash Shayari During PDF Processing</span>
            <input type="checkbox" id="v7ChkShyrPdf">
          </label>
          <div class="field">
            <label>Ribbon Flow Speed</label>
            <select class="sel" id="v7SelShyrSpeed">
              <option value="44">🌙 Slow Romantic (44s)</option>
              <option value="34">✨ Smooth Poetic (34s)</option>
              <option value="22">⚡ Brisk Flow (22s)</option>
            </select>
          </div>
          <div class="field">
            <label>PDF Flash Interval</label>
            <select class="sel" id="v7SelShyrFlash">
              <option value="3500">3.5 Seconds</option>
              <option value="4500">4.5 Seconds (Recommended)</option>
              <option value="6000">6 Seconds</option>
            </select>
          </div>
        </div>

        <div class="field" style="margin-bottom:8px;">
          <label>Bulk Paste Box — Format: <code>Shayari / Quote | Author | Tag</code> (1 per line)</label>
          <textarea class="inp" id="v7TxtShyrBulk" rows="6" style="font-family:'Noto Sans Devanagari',monospace;font-size:0.84rem;line-height:1.6;"></textarea>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span id="v7ShyrParseStat" style="font-size:0.78rem;font-weight:800;color:var(--emerald);"></span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-emerald btn-sm" id="v7BtnSaveShyrLocal">💾 Apply Live Preview</button>
            <button type="button" class="btn btn-3d btn-sm" id="v7BtnSyncShyrCloud">☁️ Save &amp; Sync to Cloud Sheet</button>
          </div>
        </div>
      `;

      const modCard = document.getElementById('v7ModuleManagerCard');
      if (modCard && modCard.nextSibling) pane.insertBefore(card, modCard.nextSibling);
      else pane.insertBefore(card, pane.firstChild);

      const hydrateForm = () => {
        document.getElementById('v7ChkShyrHome').checked = this.cfg.showHomeRibbon !== false;
        document.getElementById('v7ChkShyrPdf').checked = this.cfg.showInPdfProcessing !== false;
        document.getElementById('v7SelShyrSpeed').value = String(this.cfg.ribbonSpeedSecs || 34);
        document.getElementById('v7SelShyrFlash').value = String(this.cfg.flashIntervalMs || 4500);
        document.getElementById('v7TxtShyrBulk').value = OS.Templates.formatPipeLines(this.quotes);
        document.getElementById('v7ShyrParseStat').textContent = `✓ ${this.quotes.length} Shayari / Quote(s) active`;
      };
      hydrateForm();

      document.getElementById('v7ShyrCopyTpl').onclick = () => {
        OS.Templates.copyText(TEMPLATE_SAMPLE, 'Shayari Template copied! Paste, edit & click Save.');
      };

      const applyFromForm = () => {
        this.cfg.showHomeRibbon = document.getElementById('v7ChkShyrHome').checked;
        this.cfg.showInPdfProcessing = document.getElementById('v7ChkShyrPdf').checked;
        this.cfg.ribbonSpeedSecs = Number(document.getElementById('v7SelShyrSpeed').value || 34);
        this.cfg.flashIntervalMs = Number(document.getElementById('v7SelShyrFlash').value || 4500);
        const parsed = OS.Templates.parsePipeLines(document.getElementById('v7TxtShyrBulk').value, 'GuruDatt Kaushik', 'Shayari');
        if (parsed.length) this.quotes = parsed;
        this.saveLocal();
        this.renderHomeRibbon();
        document.getElementById('v7ShyrParseStat').textContent = `✓ ${this.quotes.length} Shayari / Quote(s) applied live!`;
        return parsed;
      };

      ['v7ChkShyrHome', 'v7ChkShyrPdf', 'v7SelShyrSpeed', 'v7SelShyrFlash'].forEach((id) => {
        document.getElementById(id).onchange = applyFromForm;
      });

      document.getElementById('v7BtnSaveShyrLocal').onclick = () => {
        applyFromForm();
        const C = getC();
        if (C && C.toast) C.toast(`Updated ${this.quotes.length} Shayari/Quotes live!`, 'ok', 2200);
      };

      document.getElementById('v7BtnSyncShyrCloud').onclick = async () => {
        const C = getC();
        applyFromForm();
        if (!C || !C.AppState || !C.AppState.bridgeUrl) {
          if (C && C.toast) C.toast('Saved locally! Link Bridge URL to sync to Cloud Quotes_Shayari tab.', 'warn');
          return;
        }
        await C.CenterFX.runSlow(`Syncing ${this.quotes.length} Shayari/Quotes to Cloud...`, async () => {
          const r = await C.Cloud.call('saveQuotesBulk', { quotes: this.quotes, quotesConfig: this.cfg });
          if (r && r.ok) {
            C.toast(`Synced ${r.count} Shayari/Quotes to Cloud Sheet (Rev #${r.revision})!`, 'ok', 2800);
            return { ok: true };
          }
          return { ok: false, error: (r && r.error) || 'Upgrade Bridge to v7.0 to enable Quotes_Shayari tab.' };
        });
      };
    },

    init(OS) {
      this.loadLocal();
      OS.ShayariStage = this.createFlasherApi();
      this.renderHomeRibbon();
      this.mountAdminCard();
      this.watchPdfProgressForShayari();

      OS.bus.on('view:change', (v) => {
        if (v === 'admin') this.mountAdminCard();
        if (v === 'practice') this.renderHomeRibbon();
      });
      OS.bus.on('module:toggle', (ev) => {
        if (ev && ev.id === 'v70-shayari') this.renderHomeRibbon();
      });
      OS.bus.on('cloud:bootstrap', (resp) => {
        if (Array.isArray(resp.quotes) && resp.quotes.length) {
          this.quotes = resp.quotes;
        }
        if (resp.quotesConfig && typeof resp.quotesConfig === 'object') {
          this.cfg = Object.assign({}, DEFAULT_SHYR_CFG, resp.quotesConfig);
        }
        this.saveLocal();
        this.renderHomeRibbon();
      });
      OS.bus.on('cloud:beforePublish', (payload) => {
        payload.quotesConfig = this.cfg;
      });
    }
  };

  window.GuruShayari = ShayariStudio;

  function registerSelf() {
    const OS = getOS();
    if (OS && OS.registerModule) {
      OS.registerModule({
        id: 'v70-shayari',
        name: 'Kinetic Shayari & Quotes Studio',
        version: '7.0.0',
        init: (os) => ShayariStudio.init(os)
      });
    } else {
      setTimeout(registerSelf, 80);
    }
  }
  registerSelf();
})();
