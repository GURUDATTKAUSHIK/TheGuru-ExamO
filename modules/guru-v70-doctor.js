/* ============================================================================
 * TheGuru-ExamO v7.1 — System Health Troubleshooter & Auto-Repair (GuruDoctor)
 * ============================================================================
 * Open-Ended Admin Plug-In (`loadMode: lazy`, `slot: admin-controls` -> 0 KB
 * RAM for students/visitors; hydrates automatically when Admin unlocks Panel!).
 *  1. Continuous Local Health Watcher:
 *     - localStorage quota % + VaultDB attempt bloat (`rawQ`) + leftover PDF
 *       Disk-Spill chunks (`TheGuruPdfSpillDB_v1`) + offline sync queues +
 *       GuruOS Module Circuit-Breaker status + Service Worker cache health.
 *  2. Deep Cloud Sheets & Drive Troubleshooter (`systemHealthAudit`):
 *     - Blank/empty rows inside tabs + excess trailing empty rows
 *     - Duplicate/redundant rows across all 8 Master Sheet tabs
 *     - Corrupt JSON rows in `Site_Config`
 *     - Lowercase/untrimmed Student names or missing PINs
 *     - Broken `Published_Packs` Drive references
 *     - Unreferenced Orphan Drive files in Packs & Media folders
 *     - Master Sheet cell count vs Google Sheets 10M quota
 *  3. Selective Safe 1-Click Auto-Repair (`systemHealthRepair`) + Local Repair
 *  4. Export Full Diagnostic JSON Report
 */
(function () {
  'use strict';

  const DOC_VERSION = '7.1.0';

  function getC() { return window.GuruCore; }
  function getOS() { return window.GuruOS; }
  function getV() { return window.GuruV62; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtBytes(b) {
    const n = Number(b || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    return Math.max(0, Math.round(n / 1024)) + ' KB';
  }

  async function countIdbRecords(dbName, storeName) {
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(dbName);
        let existed = true;
        req.onupgradeneeded = () => { existed = false; };
        req.onsuccess = () => {
          const db = req.result;
          if (!existed || !db.objectStoreNames.contains(storeName)) {
            db.close();
            if (!existed) { try { indexedDB.deleteDatabase(dbName); } catch (_) {} }
            resolve(0);
            return;
          }
          const tx = db.transaction(storeName, 'readonly');
          const cr = tx.objectStore(storeName).count();
          cr.onsuccess = () => { db.close(); resolve(Number(cr.result || 0)); };
          cr.onerror = () => { db.close(); resolve(0); };
        };
        req.onerror = () => resolve(0);
      } catch (_) { resolve(0); }
    });
  }

  const GuruDoctor = {
    version: DOC_VERSION,
    lastLocalReport: null,
    lastCloudReport: null,
    autoCheckEnabled: localStorage.getItem('guru_v7_doctor_auto') !== '0',

    /* ==================== 1. LOCAL BROWSER & MODULE DIAGNOSTIC ==================== */
    async runLocalAudit() {
      const C = getC();
      const OS = getOS();
      const issues = [];
      let score = 100;

      // 1. localStorage usage vs 5 MB quota
      let lsBytes = 0;
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          lsBytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
        }
      } catch (_) {}
      const lsPct = Math.round((lsBytes / (5 * 1024 * 1024)) * 100);
      if (lsPct > 70) {
        score -= 15;
        issues.push({ severity: 'warn', scope: 'local', title: `High localStorage Usage (${lsPct}%)`, detail: `${fmtBytes(lsBytes)} used out of ~5 MB browser limit.` });
      }

      // 2. VaultDB attempts rawQ bloat
      let bloatedAttempts = 0;
      const attempts = (C && C.AppState && Array.isArray(C.AppState.attempts)) ? C.AppState.attempts : [];
      attempts.forEach((a) => {
        if ((a.items || []).some((it) => it && it.rawQ)) bloatedAttempts++;
      });
      if (bloatedAttempts > 0) {
        score -= 8;
        issues.push({ severity: 'warn', scope: 'local', title: `Redundant rawQ Bloat in ${bloatedAttempts} Attempt(s)`, detail: 'Local CBT history contains redundant question copies — safe 1-click trim.' });
      }

      // 3. Leftover PDF Disk-Spill temp chunks
      const pdfSpillChunks = await countIdbRecords('TheGuruPdfSpillDB_v1', 'chunks');
      if (pdfSpillChunks > 0) {
        score -= 8;
        issues.push({ severity: 'warn', scope: 'local', title: `Leftover PDF Temp Chunks (${pdfSpillChunks})`, detail: 'Interrupted PDF job left temporary pages in IndexedDB — 1-click purge frees disk space.' });
      }

      // 4. Pending Offline Sync Queues (CBT + Typing)
      const pendingTyping = await countIdbRecords('TheGuruTypingDB_v2', 'sync_queue');
      const pendingCbt = (C && C.AppState && Array.isArray(C.AppState.syncQueue)) ? C.AppState.syncQueue.length : 0;
      if (pendingTyping > 0 || pendingCbt > 0) {
        score -= 6;
        issues.push({ severity: 'info', scope: 'local', title: `Pending Offline Results (${pendingCbt} CBT • ${pendingTyping} Typing)`, detail: 'Waiting to upload to Google Sheets — click Local Quick Fix while online to sync now.' });
      }

      // 5. GuruOS Module Health Check
      const modErrors = [];
      const healthMap = (OS && OS.health) || {};
      Object.keys(healthMap).forEach((id) => {
        if (healthMap[id] && healthMap[id].status === 'error') {
          modErrors.push(`${id}: ${healthMap[id].error || 'load error'}`);
        }
      });
      if (modErrors.length) {
        score -= 20;
        issues.push({ severity: 'critical', scope: 'local', title: `Isolated Module Error (${modErrors.length})`, detail: modErrors.join(' | ') });
      }

      // 6. Service Worker & Offline Cache check
      const swActive = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
      if (!swActive && location.protocol === 'https:') {
        score -= 5;
        issues.push({ severity: 'info', scope: 'local', title: 'Offline Service Worker Warming Up', detail: 'Reload once after deploying sw.js v7.0 to activate full offline PWA caching.' });
      }

      // 7. Storage Estimate
      let quotaUsed = '—';
      if (navigator.storage && navigator.storage.estimate) {
        try {
          const est = await navigator.storage.estimate();
          quotaUsed = fmtBytes(est.usage || 0);
        } catch (_) {}
      }

      this.lastLocalReport = {
        at: new Date().toISOString(),
        score: Math.max(10, score),
        lsBytes,
        lsPct,
        bloatedAttempts,
        pdfSpillChunks,
        pendingTyping,
        pendingCbt,
        modErrorCount: modErrors.length,
        swActive,
        quotaUsed,
        issues
      };
      this.updateAdminRibbonPill();
      return this.lastLocalReport;
    },

    /* ==================== 2. LOCAL 1-CLICK QUICK REPAIR ==================== */
    async runLocalQuickFix() {
      const C = getC();
      const V = getV();
      const fixed = [];

      // 1. Optimize memory & strip rawQ via GuruV62
      if (V && V.MemoryGuard && V.MemoryGuard.optimizeMemoryNow) {
        await V.MemoryGuard.optimizeMemoryNow();
        fixed.push('Stripped redundant rawQ & refreshed media cache');
      }

      // 2. Purge any leftover PDF Disk-Spill temp database chunks
      try {
        await new Promise((res) => {
          const req = indexedDB.deleteDatabase('TheGuruPdfSpillDB_v1');
          req.onsuccess = () => res(true);
          req.onerror = () => res(false);
          req.onblocked = () => res(false);
        });
        fixed.push('Cleared temporary PDF Disk-Spill chunks');
      } catch (_) {}

      // 3. Flush pending CBT & Typing offline sync queues
      if (navigator.onLine) {
        if (C && C.Cloud && C.Cloud.flushSyncQueue) {
          await C.Cloud.flushSyncQueue().catch(() => {});
          fixed.push('Flushed CBT sync queue');
        }
        if (window.GuruTyping && window.GuruTyping.flushSyncQueue) {
          await window.GuruTyping.flushSyncQueue(true).catch(() => {});
          fixed.push('Flushed Typing sync queue');
        }
      }

      await this.runLocalAudit();
      this.renderCardBody();
      if (C && C.toast) C.toast('Local Quick Fix complete: ' + fixed.join(' • '), 'ok', 2800);
    },

    /* ==================== 3. DEEP CLOUD SHEETS + DRIVE AUDIT ==================== */
    async runCloudAudit(silent = false) {
      const C = getC();
      if (!C || !C.AppState || !C.AppState.bridgeUrl) {
        if (!silent && C && C.toast) C.toast('Link your Apps Script Bridge URL in Cloud tab first.', 'warn');
        return null;
      }
      const doCall = async () => {
        const resp = await C.Cloud.call('systemHealthAudit', {});
        if (resp && resp.ok) {
          this.lastCloudReport = resp;
          try { localStorage.setItem('guru_v7_last_cloud_audit_ts', String(Date.now())); } catch (_) {}
          this.renderCardBody();
          this.updateAdminRibbonPill();
          return { ok: true };
        }
        return { ok: false, error: (resp && resp.error) || 'Upgrade TheGuru-Bridge to v7.1.gs to enable Cloud Sheet Troubleshooter.' };
      };

      if (silent) {
        await doCall().catch(() => {});
      } else {
        await C.CenterFX.runSlow('🩺 Auditing Master Sheet Tabs, Duplicates & Drive Vault...', doCall);
      }
      return this.lastCloudReport;
    },

    /* ==================== 4. SELECTIVE SAFE CLOUD AUTO-REPAIR ==================== */
    async runCloudRepair() {
      const C = getC();
      if (!C || !C.AppState || !C.AppState.bridgeUrl) {
        if (C && C.toast) C.toast('Connect Bridge URL first.', 'warn');
        return;
      }
      const fixes = {
        cleanEmptyRows: !!document.getElementById('doc7FixEmpty')?.checked,
        dedupeTabs: !!document.getElementById('doc7FixDedupe')?.checked,
        normalizeStudents: !!document.getElementById('doc7FixStudents')?.checked,
        fixHeadersAndTabs: !!document.getElementById('doc7FixHeaders')?.checked,
        pruneBrokenPacks: !!document.getElementById('doc7FixPacks')?.checked,
        trashOrphanDriveFiles: !!document.getElementById('doc7FixOrphans')?.checked
      };
      const anyPicked = Object.values(fixes).some(Boolean);
      if (!anyPicked) {
        if (C && C.toast) C.toast('Select at least one repair checkbox first.', 'warn');
        return;
      }
      if (!confirm('Run selected safe repairs on Google Sheets & Drive?\n\n• Deduplication ALWAYS keeps the latest row.\n• Unused Drive files are moved to Drive Trash (30-day recoverable).')) {
        return;
      }

      await C.CenterFX.runSlow('🛠️ Running Safe Auto-Repair on Sheets & Drive...', async () => {
        const resp = await C.Cloud.call('systemHealthRepair', { fixes });
        if (resp && resp.ok) {
          if (resp.audit) this.lastCloudReport = resp.audit;
          this.renderCardBody();
          this.updateAdminRibbonPill();
          const msg = (resp.actionsTaken && resp.actionsTaken.length)
            ? resp.actionsTaken.join(' | ')
            : 'Everything was already clean!';
          C.toast('Repair Complete: ' + msg, 'ok', 4200);
          return { ok: true };
        }
        return { ok: false, error: (resp && resp.error) || 'Repair failed — ensure Bridge v7.1 is deployed.' };
      });
    },

    /* ==================== 5. ADMIN RIBBON LIVE HEALTH BADGE ==================== */
    updateAdminRibbonPill() {
      const rib = document.querySelector('#adminView .guru-view-ribbon');
      if (!rib) return;
      let pill = document.getElementById('doc7RibbonPill');
      if (!pill) {
        pill = document.createElement('button');
        pill.id = 'doc7RibbonPill';
        pill.type = 'button';
        pill.className = 'doc7-pill-badge';
        pill.onclick = () => {
          const ctrlTab = document.querySelector('[data-tab="controls"]');
          if (ctrlTab) ctrlTab.click();
          setTimeout(() => {
            const card = document.getElementById('v7DoctorAdminCard');
            if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 100);
        };
        rib.appendChild(pill);
      }

      const locScore = this.lastLocalReport ? this.lastLocalReport.score : 100;
      const cldScore = this.lastCloudReport ? this.lastCloudReport.healthScore : null;
      const combined = cldScore != null ? Math.round((locScore + cldScore) / 2) : locScore;
      const totalIssues = (this.lastLocalReport ? this.lastLocalReport.issues.length : 0) +
        (this.lastCloudReport ? this.lastCloudReport.issues.length : 0);

      pill.classList.toggle('is-warn', combined < 90 || totalIssues > 0);
      pill.textContent = totalIssues > 0
        ? `🩺 System Health: ${combined}/100 • ${totalIssues} Item(s)`
        : `🩺 System Health: ${combined}/100 • Healthy`;
    },

    exportDiagnosticJson() {
      const payload = {
        exportedAt: new Date().toISOString(),
        doctorVersion: DOC_VERSION,
        localAudit: this.lastLocalReport,
        cloudAudit: this.lastCloudReport
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `TheGuru-ExamO_Health_Report_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    },

    /* ==================== 6. MOUNT TROUBLESHOOTER CARD IN ADMIN -> CONTROLS ==================== */
    mountAdminCard() {
      const pane = document.getElementById('pane-controls');
      if (!pane || document.getElementById('v7DoctorAdminCard')) return;

      const card = document.createElement('div');
      card.id = 'v7DoctorAdminCard';
      card.className = 'adm-card v7-glass-card doc7-card';
      card.innerHTML = `
        <div class="doc7-hdr">
          <div>
            <h3 style="margin:0;">🩺 v7.1 System Health Troubleshooter &amp; Safe Auto-Repair</h3>
            <div style="font-size:0.76rem;color:var(--text-2);font-weight:700;">Auto-monitors Local RAM/IndexedDB + Audits Google Sheets for blank, duplicate or redundant rows &amp; orphaned Drive files.</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <label style="font-size:0.74rem;font-weight:800;display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
              <input type="checkbox" id="doc7ChkAuto" ${this.autoCheckEnabled ? 'checked' : ''}> Auto-Watch
            </label>
            <button type="button" class="btn btn-3d btn-sm" id="doc7BtnFullScan">🔍 Run Full Health Scan</button>
            <button type="button" class="btn btn-emerald btn-sm" id="doc7BtnLocalFix">🧹 Local Quick Fix</button>
            <button type="button" class="btn btn-ghost btn-sm" id="doc7BtnExport">📥 Report</button>
          </div>
        </div>
        <div id="doc7BodySlot"></div>
      `;

      const modCard = document.getElementById('v7ModuleManagerCard');
      if (modCard && modCard.nextSibling) pane.insertBefore(card, modCard.nextSibling);
      else pane.insertBefore(card, pane.firstChild);

      document.getElementById('doc7ChkAuto').onchange = (e) => {
        this.autoCheckEnabled = e.target.checked;
        try { localStorage.setItem('guru_v7_doctor_auto', this.autoCheckEnabled ? '1' : '0'); } catch (_) {}
      };
      document.getElementById('doc7BtnFullScan').onclick = async () => {
        await this.runLocalAudit();
        await this.runCloudAudit(false);
        this.renderCardBody();
      };
      document.getElementById('doc7BtnLocalFix').onclick = () => this.runLocalQuickFix();
      document.getElementById('doc7BtnExport').onclick = () => this.exportDiagnosticJson();

      this.renderCardBody();
    },

    renderCardBody() {
      const slot = document.getElementById('doc7BodySlot');
      if (!slot) return;

      const loc = this.lastLocalReport || { score: 100, lsPct: 0, bloatedAttempts: 0, pdfSpillChunks: 0, pendingTyping: 0, pendingCbt: 0, modErrorCount: 0, quotaUsed: '—', issues: [] };
      const cld = this.lastCloudReport;
      const combinedScore = cld ? Math.round((loc.score + cld.healthScore) / 2) : loc.score;
      const r = 32;
      const circ = 2 * Math.PI * r;
      const off = circ - (circ * combinedScore) / 100;
      const strokeCol = combinedScore >= 90 ? '#10b981' : (combinedScore >= 70 ? '#f59e0b' : '#f43f5e');

      const allIssues = (loc.issues || []).concat((cld && cld.issues) || []);
      const s = cld ? cld.summary : null;

      slot.innerHTML = `
        <div class="doc7-score-band">
          <div class="doc7-gauge">
            <svg viewBox="0 0 78 78">
              <circle class="doc7-gauge-bg" cx="39" cy="39" r="${r}"></circle>
              <circle class="doc7-gauge-fg" cx="39" cy="39" r="${r}" style="stroke:${strokeCol};" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"></circle>
            </svg>
            <span class="doc7-gauge-txt">${combinedScore}%</span>
          </div>
          <div>
            <div style="font-weight:900;font-size:1rem;">${combinedScore >= 92 ? '🟢 System Running Clean & Optimal' : (combinedScore >= 75 ? '🟡 Minor Redundant Data Detected' : '🔴 Action Recommended — Cleanup Available')}</div>
            <div style="font-size:0.78rem;color:#cbd5e1;margin-top:3px;">
              Local Health: <b>${loc.score}/100</b> (${esc(loc.quotaUsed)} used) &bull;
              Cloud Sheets/Drive: <b>${cld ? `${cld.healthScore}/100 (${cld.latencyMs}ms • Bridge v${esc(cld.version)})` : 'Click "Run Full Health Scan" to audit Google Sheets & Drive'}</b>
            </div>
          </div>
        </div>

        <div class="doc7-kpi-grid">
          <div class="doc7-kpi ${loc.lsPct < 60 ? 'is-ok' : 'is-warn'}"><span>Local Storage</span><strong>${loc.lsPct}%</strong></div>
          <div class="doc7-kpi ${loc.pdfSpillChunks === 0 ? 'is-ok' : 'is-warn'}"><span>PDF Temp Chunks</span><strong>${loc.pdfSpillChunks}</strong></div>
          <div class="doc7-kpi ${(loc.pendingCbt + loc.pendingTyping) === 0 ? 'is-ok' : 'is-warn'}"><span>Sync Pending</span><strong>${loc.pendingCbt + loc.pendingTyping}</strong></div>
          <div class="doc7-kpi ${!s ? '' : (s.duplicateRows === 0 ? 'is-ok' : 'is-warn')}"><span>Sheet Duplicates</span><strong>${s ? s.duplicateRows : '—'}</strong></div>
          <div class="doc7-kpi ${!s ? '' : ((s.emptyRowsInside + s.excessTrailingRows) === 0 ? 'is-ok' : 'is-warn')}"><span>Blank/Extra Rows</span><strong>${s ? (s.emptyRowsInside + s.excessTrailingRows) : '—'}</strong></div>
          <div class="doc7-kpi ${!s ? '' : ((s.orphanPackFiles.length + s.orphanMediaFiles.length) === 0 ? 'is-ok' : 'is-warn')}"><span>Orphan Drive Files</span><strong>${s ? (s.orphanPackFiles.length + s.orphanMediaFiles.length) : '—'}</strong></div>
        </div>

        <div class="doc7-issue-list">
          ${allIssues.length ? allIssues.map((it) => `
            <div class="doc7-issue sev-${esc(it.severity || 'info')}">
              <div>
                <strong style="font-size:0.84rem;">${it.severity === 'critical' ? '🔴' : (it.severity === 'warn' ? '🟡' : '🔵')} ${esc(it.title)}</strong>
                <div style="font-size:0.76rem;color:var(--text-2);margin-top:2px;">${esc(it.detail)}</div>
              </div>
              <span class="p2-badge">${esc(it.scope === 'local' ? 'LOCAL' : 'CLOUD')}</span>
            </div>
          `).join('') : '<div class="doc7-issue"><div><strong style="font-size:0.84rem;color:#10b981;">✅ Zero Issues Detected</strong><div style="font-size:0.76rem;color:var(--text-2);">Local vault &amp; modules are healthy. Run Full Health Scan anytime to check Master Sheet tabs.</div></div></div>'}
        </div>

        ${cld ? `
          <div class="tbl-wrap" style="max-height:220px;overflow:auto;margin-bottom:10px;">
            <table class="data-tbl">
              <thead>
                <tr><th>Sheet Tab</th><th class="col-compact">Data Rows</th><th class="col-compact">Blank</th><th class="col-compact">Duplicates</th><th class="col-compact">Status</th><th>Diagnostic Note</th></tr>
              </thead>
              <tbody>
                ${(cld.tabs || []).map((t) => `
                  <tr>
                    <td><b>${esc(t.name)}</b> ${t.official ? '' : '<span class="p2-badge">Extra</span>'}</td>
                    <td class="col-compact">${t.dataRows}</td>
                    <td class="col-compact">${t.blankRows}${t.excessTrailing ? ` (+${t.excessTrailing})` : ''}</td>
                    <td class="col-compact">${t.duplicates}</td>
                    <td class="col-compact">${t.status === 'ok' ? '<span class="p2-badge p2-badge-free">Clean</span>' : '<span class="p2-badge p2-badge-lock">Needs Fix</span>'}</td>
                    <td style="font-size:0.75rem;color:var(--text-2);">${esc(t.note)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div style="font-size:0.74rem;color:var(--text-2);font-weight:700;margin-bottom:8px;">
            📊 Master Sheet Cell Usage: <b>${(s.totalCells || 0).toLocaleString()}</b> / 10,000,000 cells (${s.cellLimitPct}%)
          </div>

          <div class="doc7-fix-panel">
            <strong style="font-size:0.85rem;">🛠️ Selective Safe Auto-Repair (Tick what you want cleaned — latest data is ALWAYS kept)</strong>
            <div class="doc7-fix-grid">
              <label class="doc7-fix-opt"><input type="checkbox" id="doc7FixEmpty" ${(s.emptyRowsInside + s.excessTrailingRows) > 0 ? 'checked' : ''}> Clean Blank &amp; Excess Trailing Rows</label>
              <label class="doc7-fix-opt"><input type="checkbox" id="doc7FixDedupe" ${(s.duplicateRows + s.corruptConfigRows) > 0 ? 'checked' : ''}> Deduplicate Redundant Sheet Rows</label>
              <label class="doc7-fix-opt"><input type="checkbox" id="doc7FixStudents" ${s.studentFormatIssues > 0 ? 'checked' : ''}> Fix Student CAPS &amp; Missing PINs</label>
              <label class="doc7-fix-opt"><input type="checkbox" id="doc7FixHeaders" ${s.missingOfficialTabs.length > 0 ? 'checked' : ''}> Verify Official Tabs &amp; Headers</label>
              <label class="doc7-fix-opt"><input type="checkbox" id="doc7FixPacks" ${s.brokenPackRefs > 0 ? 'checked' : ''}> Prune Broken Pack Links</label>
              <label class="doc7-fix-opt"><input type="checkbox" id="doc7FixOrphans"> Move Unused Drive Files to Trash (30d safe)</label>
            </div>
            <button type="button" class="btn btn-emerald btn-sm" id="doc7BtnApplyCloudFix">🛠️ Run Selected Cloud Repairs</button>
          </div>
        ` : ''}
      `;

      const applyBtn = document.getElementById('doc7BtnApplyCloudFix');
      if (applyBtn) applyBtn.onclick = () => this.runCloudRepair();
    },

    async init(OS) {
      this.mountAdminCard();
      if (this.autoCheckEnabled) {
        await this.runLocalAudit();
        this.renderCardBody();
        // Auto-run lightweight cloud audit once every 24h when Admin unlocks panel (quota-friendly!)
        const lastTs = Number(localStorage.getItem('guru_v7_last_cloud_audit_ts') || 0);
        const C = getC();
        if (C && C.AppState && C.AppState.bridgeUrl && C.AppState.isAdminUnlocked && (Date.now() - lastTs > 24 * 60 * 60 * 1000)) {
          this.runCloudAudit(true);
        }
      }
      if (OS && OS.bus) {
        OS.bus.on('view:change', async (v) => {
          if (v === 'admin') {
            this.mountAdminCard();
            if (this.autoCheckEnabled) {
              await this.runLocalAudit();
              this.renderCardBody();
            }
          }
        });
      }
    }
  };

  window.GuruDoctor = GuruDoctor;

  const OS = getOS();
  if (OS && OS.registerModule) {
    OS.registerModule({
      id: 'v70-doctor',
      name: 'System Health & Sheet Troubleshooter',
      version: DOC_VERSION,
      init: (os) => GuruDoctor.init(os)
    });
  } else {
    GuruDoctor.init(null);
  }
})();
