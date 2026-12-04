/* ============================================================================
 * TheGuru-ExamO v6.2 — Phase 3 Engine (modules/guru-v62-phase3.js)
 * ============================================================================
 *  1. Instant Client-Side Local Cropper + WebP Compression (14 MB -> ~90 KB)
 *     - Aspect Presets (Free, 16:9, 4:3, 1:1, 9:16), Pan, Zoom, Rotate, Flip
 *     - Optimistic 0ms UI Preview + Background Drive Upload + Auto-Retry Queue
 *     - Re-Crop Anytime (Hero, Gallery Photo, or Drive Media Asset) via replaceFileId
 *  2. Multi-Source Flexible Media Manager (Drag-Drop, Bulk Queue, Ctrl+V Paste, Direct URL, Drive)
 *  3. 60fps 3D Animated Gallery (3D Perspective Coverflow / Infinite Marquee / Glass Grid + Lightbox)
 *  4. Robust Google Drive Command Center (Live Latency Health, 5 Quick Folders, Visual Grid, Power Actions)
 *  5. Control Panel Integration for Gallery Style, Auto-Flow, Speed, WebP Quality & Hero Ken Burns
 */
(function () {
  'use strict';

  const DEFAULT_GALLERY_CFG = {
    style: 'coverflow', // coverflow | marquee | grid
    autoFlow: true,
    speedSecs: 4,
    angle3d: 36,
    kenBurnsHero: true,
    webpQuality: 0.82,
    maxWidth: 1200
  };

  function getC() { return window.GuruCore; }
  function getV() { return window.GuruV62; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtBytes(b) {
    const n = Number(b || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    return Math.max(1, Math.round(n / 1024)) + ' KB';
  }

  function extractDriveFileId(url) {
    const m = String(url || '').match(/\/d\/([A-Za-z0-9_-]{15,})/);
    return m ? m[1] : '';
  }

  function ensureGalleryCfg() {
    const C = getC();
    if (!C || !C.AppState || !C.AppState.brand) return Object.assign({}, DEFAULT_GALLERY_CFG);
    if (!C.AppState.brand.gallery3d || typeof C.AppState.brand.gallery3d !== 'object') {
      C.AppState.brand.gallery3d = Object.assign({}, DEFAULT_GALLERY_CFG);
    }
    return C.AppState.brand.gallery3d;
  }

  function makeBrandPill() {
    const V = getV();
    if (V && V.BrandGuard && V.BrandGuard.createBrandPill) return V.BrandGuard.createBrandPill();
    const sp = document.createElement('span');
    sp.className = 'guru-perm-brand';
    sp.innerHTML = '<span class="guru-perm-brand-txt">TheGuru-ExamO</span>';
    return sp;
  }

  /* ==================== 1. LOCAL LIGHTWEIGHT ORIGINAL CACHE (FOR INSTANT RE-CROP) ==================== */
  const OrigCache = {
    _map: null,
    async load() {
      if (this._map) return this._map;
      const C = getC();
      const stored = (C && C.VaultDB) ? await C.VaultDB.getSetting('v62_recrop_cache') : null;
      this._map = (stored && typeof stored === 'object') ? stored : {};
      return this._map;
    },
    async saveSource(key, imgEl) {
      if (!key || !imgEl) return;
      try {
        const map = await this.load();
        // Save a lightweight 900px WebP source (~60-120 KB) so later Re-Crop is 100% instant & CORS-free
        const maxSide = 960;
        const sc = Math.min(1, maxSide / Math.max(imgEl.naturalWidth || 1, imgEl.naturalHeight || 1));
        const cv = document.createElement('canvas');
        cv.width = Math.max(60, Math.round((imgEl.naturalWidth || 400) * sc));
        cv.height = Math.max(60, Math.round((imgEl.naturalHeight || 300) * sc));
        cv.getContext('2d').drawImage(imgEl, 0, 0, cv.width, cv.height);
        const dataUrl = cv.toDataURL('image/webp', 0.78);
        map[key] = { dataUrl, at: Date.now() };
        // Cap at 16 most recent originals to keep IndexedDB feather-light
        const keys = Object.keys(map);
        if (keys.length > 16) {
          keys.sort((a, b) => (map[a].at || 0) - (map[b].at || 0));
          keys.slice(0, keys.length - 16).forEach((k) => { delete map[k]; });
        }
        const C = getC();
        if (C && C.VaultDB) await C.VaultDB.setSetting('v62_recrop_cache', map);
      } catch (_) {}
    },
    async getSource(key) {
      const map = await this.load();
      return map[key] ? map[key].dataUrl : '';
    }
  };

  /* ==================== 2. CLIENT-SIDE INSTANT LOCAL CROPPER + WEBP COMPRESSOR ==================== */
  const GuruCropper = {
    _resolver: null,
    _img: null,
    _origBytes: 0,
    _fileName: 'photo.webp',
    _state: { ratio: 0, zoom: 1, panX: 0, panY: 0, rot: 0, flipX: 1, flipY: 1, quality: 0.82, maxW: 1200 },
    _drag: null,
    _estTimer: 0,

    ensureModal() {
      if (document.getElementById('p3CropModal')) return;
      const bg = document.createElement('div');
      bg.id = 'p3CropModal';
      bg.className = 'modal-bg hidden';
      bg.innerHTML = `
        <div class="p3-crop-card" role="dialog" aria-modal="true" aria-label="Local Crop & WebP Studio">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span id="p3CropBrandSlot"></span>
              <div>
                <h3 id="p3CropHeading" style="margin:0;font-size:1.05rem;">✂️ Instant Local Crop &amp; WebP Turbo Compressor</h3>
                <div style="font-size:0.75rem;color:var(--text-2);font-weight:700;">Crops locally BEFORE upload — turns 14 MB into ~100 KB WebP for 6x faster Drive sync!</div>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" id="p3CropClose" type="button">✕</button>
          </div>

          <div class="p3-ratio-row" id="p3RatioRow">
            <button type="button" class="p2-chip-btn" data-p3-ratio="0">Free Full</button>
            <button type="button" class="p2-chip-btn active" data-p3-ratio="1.7777">16:9 Hero</button>
            <button type="button" class="p2-chip-btn" data-p3-ratio="1.3333">4:3 Gallery Card</button>
            <button type="button" class="p2-chip-btn" data-p3-ratio="1">1:1 Square / Logo</button>
            <button type="button" class="p2-chip-btn" data-p3-ratio="0.5625">9:16 Shayari Portrait</button>
          </div>

          <div class="p3-crop-viewport" id="p3CropViewport">
            <canvas id="p3CropCanvas"></canvas>
          </div>

          <div class="p3-crop-stats">
            <span id="p3CropSizeStat">Calculating WebP size...</span>
            <span id="p3CropDimStat" style="color:var(--primary-2);">—</span>
          </div>

          <div class="form-grid" style="margin-bottom:10px;">
            <div class="field">
              <label>Zoom (<span id="p3LblZoom">1.00</span>x)</label>
              <input id="p3RngZoom" type="range" min="1" max="4" step="0.02" value="1" style="width:100%;">
            </div>
            <div class="field">
              <label>WebP Quality (<span id="p3LblQual">82</span>%)</label>
              <input id="p3RngQual" type="range" min="55" max="95" step="1" value="82" style="width:100%;">
            </div>
            <div class="field">
              <label>Max Output Width</label>
              <select class="sel" id="p3SelMaxW" style="min-height:36px;">
                <option value="800">800px (Ultra Fast ~50 KB)</option>
                <option value="1200" selected>1200px (HD Balanced ~100 KB)</option>
                <option value="1600">1600px (Crisp Banner ~160 KB)</option>
              </select>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button class="btn btn-ghost btn-sm" id="p3BtnRotL" type="button">↺ -90°</button>
              <button class="btn btn-ghost btn-sm" id="p3BtnRotR" type="button">↻ +90°</button>
              <button class="btn btn-ghost btn-sm" id="p3BtnFlipH" type="button">⇄ Flip H</button>
              <button class="btn btn-ghost btn-sm" id="p3BtnFlipV" type="button">⇅ Flip V</button>
              <button class="btn btn-ghost btn-sm" id="p3BtnReset" type="button">Reset</button>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-ghost btn-sm" id="p3BtnCancel" type="button">Cancel</button>
              <button class="btn btn-emerald" id="p3BtnConfirm" type="button">⚡ Crop &amp; Upload WebP</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(bg);
      document.getElementById('p3CropBrandSlot').appendChild(makeBrandPill());

      const closeCancel = () => {
        bg.classList.add('hidden');
        if (this._resolver) { const r = this._resolver; this._resolver = null; r(null); }
      };
      document.getElementById('p3CropClose').onclick = closeCancel;
      document.getElementById('p3BtnCancel').onclick = closeCancel;

      document.getElementById('p3RatioRow').querySelectorAll('[data-p3-ratio]').forEach((btn) => {
        btn.onclick = () => {
          this._state.ratio = Number(btn.getAttribute('data-p3-ratio') || 0);
          this._state.panX = 0; this._state.panY = 0; this._state.zoom = 1;
          document.getElementById('p3RngZoom').value = '1';
          document.getElementById('p3LblZoom').textContent = '1.00';
          document.getElementById('p3RatioRow').querySelectorAll('.p2-chip-btn').forEach((x) => x.classList.toggle('active', x === btn));
          this.draw();
        };
      });

      document.getElementById('p3RngZoom').oninput = (e) => {
        this._state.zoom = Number(e.target.value || 1);
        document.getElementById('p3LblZoom').textContent = this._state.zoom.toFixed(2);
        this.draw();
      };
      document.getElementById('p3RngQual').oninput = (e) => {
        this._state.quality = Number(e.target.value || 82) / 100;
        document.getElementById('p3LblQual').textContent = e.target.value;
        this.scheduleEstimate();
      };
      document.getElementById('p3SelMaxW').onchange = (e) => {
        this._state.maxW = Number(e.target.value || 1200);
        this.scheduleEstimate();
      };

      document.getElementById('p3BtnRotL').onclick = () => { this._state.rot = (this._state.rot - 90) % 360; this.draw(); };
      document.getElementById('p3BtnRotR').onclick = () => { this._state.rot = (this._state.rot + 90) % 360; this.draw(); };
      document.getElementById('p3BtnFlipH').onclick = () => { this._state.flipX *= -1; this.draw(); };
      document.getElementById('p3BtnFlipV').onclick = () => { this._state.flipY *= -1; this.draw(); };
      document.getElementById('p3BtnReset').onclick = () => {
        this._state.zoom = 1; this._state.panX = 0; this._state.panY = 0;
        this._state.rot = 0; this._state.flipX = 1; this._state.flipY = 1;
        document.getElementById('p3RngZoom').value = '1';
        document.getElementById('p3LblZoom').textContent = '1.00';
        this.draw();
      };

      // Smooth Mouse + Touch Pan & Wheel Zoom on Crop Viewport
      const vp = document.getElementById('p3CropViewport');
      vp.addEventListener('pointerdown', (e) => {
        vp.setPointerCapture(e.pointerId);
        this._drag = { x: e.clientX, y: e.clientY, px: this._state.panX, py: this._state.panY };
      });
      vp.addEventListener('pointermove', (e) => {
        if (!this._drag) return;
        const cv = document.getElementById('p3CropCanvas');
        const w = Math.max(120, cv.width || 300);
        const h = Math.max(120, cv.height || 200);
        this._state.panX = Math.max(-0.85, Math.min(0.85, this._drag.px + (e.clientX - this._drag.x) / w));
        this._state.panY = Math.max(-0.85, Math.min(0.85, this._drag.py + (e.clientY - this._drag.y) / h));
        this.draw();
      });
      const endDrag = () => { this._drag = null; };
      vp.addEventListener('pointerup', endDrag);
      vp.addEventListener('pointercancel', endDrag);
      vp.addEventListener('wheel', (e) => {
        e.preventDefault();
        this._state.zoom = Math.max(1, Math.min(4, Number((this._state.zoom + (e.deltaY < 0 ? 0.12 : -0.12)).toFixed(2))));
        document.getElementById('p3RngZoom').value = String(this._state.zoom);
        document.getElementById('p3LblZoom').textContent = this._state.zoom.toFixed(2);
        this.draw();
      }, { passive: false });

      document.getElementById('p3BtnConfirm').onclick = () => this.exportCropped();
    },

    getTargetAspect() {
      if (this._state.ratio > 0) return this._state.ratio;
      if (!this._img) return 1.5;
      const rot90 = Math.abs(this._state.rot % 180) === 90;
      const iw = rot90 ? this._img.naturalHeight : this._img.naturalWidth;
      const ih = rot90 ? this._img.naturalWidth : this._img.naturalHeight;
      return Math.max(0.35, Math.min(3, iw / Math.max(1, ih)));
    },

    renderToCanvas(cv, outW, outH) {
      if (!this._img) return;
      cv.width = outW;
      cv.height = outH;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, outW, outH);

      const rot90 = Math.abs(this._state.rot % 180) === 90;
      const srcW = rot90 ? this._img.naturalHeight : this._img.naturalWidth;
      const srcH = rot90 ? this._img.naturalWidth : this._img.naturalHeight;
      const coverScale = Math.max(outW / Math.max(1, srcW), outH / Math.max(1, srcH));
      const drawW = this._img.naturalWidth * coverScale;
      const drawH = this._img.naturalHeight * coverScale;

      ctx.save();
      ctx.translate(outW / 2 + this._state.panX * outW, outH / 2 + this._state.panY * outH);
      ctx.scale(this._state.zoom * this._state.flipX, this._state.zoom * this._state.flipY);
      ctx.rotate((this._state.rot * Math.PI) / 180);
      ctx.drawImage(this._img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    },

    draw() {
      const vp = document.getElementById('p3CropViewport');
      const cv = document.getElementById('p3CropCanvas');
      if (!vp || !cv || !this._img) return;
      const aspect = this.getTargetAspect();
      const maxVw = Math.max(220, vp.clientWidth - 20);
      const maxVh = Math.max(180, vp.clientHeight - 20);
      let w = maxVw;
      let h = Math.round(w / aspect);
      if (h > maxVh) { h = maxVh; w = Math.round(h * aspect); }
      this.renderToCanvas(cv, Math.max(80, w), Math.max(80, h));

      // Rule-of-thirds overlay lines
      const ctx = cv.getContext('2d');
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo((cv.width * i) / 3, 0); ctx.lineTo((cv.width * i) / 3, cv.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, (cv.height * i) / 3); ctx.lineTo(cv.width, (cv.height * i) / 3); ctx.stroke();
      }
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, cv.width - 2, cv.height - 2);
      ctx.restore();

      this.scheduleEstimate();
    },

    buildExportDataUrl() {
      const aspect = this.getTargetAspect();
      const outW = Math.min(this._state.maxW || 1200, Math.max(400, this._state.maxW || 1200));
      const outH = Math.max(200, Math.round(outW / aspect));
      const off = document.createElement('canvas');
      this.renderToCanvas(off, outW, outH);
      let dataUrl = off.toDataURL('image/webp', this._state.quality || 0.82);
      let mime = 'image/webp';
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = off.toDataURL('image/jpeg', this._state.quality || 0.82);
        mime = 'image/jpeg';
      }
      const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
      return { dataUrl, mime, outW, outH, approxBytes };
    },

    scheduleEstimate() {
      clearTimeout(this._estTimer);
      this._estTimer = setTimeout(() => {
        if (!this._img) return;
        const res = this.buildExportDataUrl();
        const savedPct = this._origBytes > 0
          ? Math.max(0, Math.round((1 - res.approxBytes / this._origBytes) * 100))
          : 0;
        const statEl = document.getElementById('p3CropSizeStat');
        const dimEl = document.getElementById('p3CropDimStat');
        if (statEl) {
          statEl.textContent = this._origBytes > 0
            ? `⚡ ${fmtBytes(this._origBytes)} → ${fmtBytes(res.approxBytes)} WebP (${savedPct}% smaller!)`
            : `⚡ Final Output: ~${fmtBytes(res.approxBytes)} WebP`;
        }
        if (dimEl) dimEl.textContent = `${res.outW} × ${res.outH} px`;
      }, 120);
    },

    exportCropped() {
      if (!this._img) return;
      const res = this.buildExportDataUrl();
      const ext = res.mime === 'image/webp' ? '.webp' : '.jpg';
      const base = String(this._fileName || 'Photo').replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '_');
      const finalName = base + '_cropped' + ext;
      document.getElementById('p3CropModal').classList.add('hidden');
      const payload = {
        dataUrl: res.dataUrl,
        mimeType: res.mime,
        fileName: finalName,
        width: res.outW,
        height: res.outH,
        bytes: res.approxBytes,
        sourceImg: this._img
      };
      if (this._resolver) { const r = this._resolver; this._resolver = null; r(payload); }
    },

    openWithSource(srcUrl, opts = {}) {
      this.ensureModal();
      const gCfg = ensureGalleryCfg();
      this._origBytes = Number(opts.origBytes || 0);
      this._fileName = opts.fileName || 'TheGuru_Media.webp';
      const defRatio = opts.defaultRatio != null ? opts.defaultRatio : (opts.target === 'hero' ? 1.7777 : 1.3333);

      this._state = {
        ratio: defRatio,
        zoom: 1, panX: 0, panY: 0, rot: 0, flipX: 1, flipY: 1,
        quality: Number(gCfg.webpQuality || 0.82),
        maxW: Number(gCfg.maxWidth || 1200)
      };

      document.getElementById('p3CropHeading').textContent = opts.heading || '✂️ Instant Local Crop & WebP Turbo Compressor';
      document.getElementById('p3RngZoom').value = '1';
      document.getElementById('p3LblZoom').textContent = '1.00';
      document.getElementById('p3RngQual').value = String(Math.round(this._state.quality * 100));
      document.getElementById('p3LblQual').textContent = String(Math.round(this._state.quality * 100));
      document.getElementById('p3SelMaxW').value = String(this._state.maxW);

      document.getElementById('p3RatioRow').querySelectorAll('[data-p3-ratio]').forEach((b) => {
        b.classList.toggle('active', Math.abs(Number(b.getAttribute('data-p3-ratio')) - defRatio) < 0.02);
      });

      return new Promise((resolve) => {
        const img = new Image();
        if (/^https?:/i.test(srcUrl)) img.crossOrigin = 'anonymous';
        img.onload = () => {
          this._img = img;
          this._resolver = resolve;
          document.getElementById('p3CropModal').classList.remove('hidden');
          requestAnimationFrame(() => this.draw());
        };
        img.onerror = () => {
          const C = getC();
          if (C && C.toast) C.toast('Could not load image into Cropper (CORS or invalid image).', 'warn');
          resolve(null);
        };
        img.src = srcUrl;
      });
    },

    async openWithFile(file, opts = {}) {
      if (!file) return null;
      const objUrl = URL.createObjectURL(file);
      try {
        return await this.openWithSource(objUrl, Object.assign({}, opts, {
          origBytes: file.size,
          fileName: file.name
        }));
      } finally {
        setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
      }
    }
  };

  /* ==================== 3. OPTIMISTIC UPLOAD PIPELINE + AUTO-RETRY QUEUE ==================== */
  const MediaUploader = {
    retryQueue: [],

    async uploadCroppedWebp(cropped, target, opts = {}) {
      const C = getC();
      if (!cropped || !C) return null;

      // 1. OPTIMISTIC 0ms UI UPDATE — show cropped image immediately!
      const tempUrl = cropped.dataUrl;
      let galleryItem = null;
      if (target === 'hero') {
        C.AppState.brand.heroPhotoUrl = tempUrl;
        C.AppState.brand.heroCrop = { zoom: 1, x: 0, y: 0, rotate: 0 };
      } else if (target === 'gallery') {
        const list = C.AppState.brand.gallery || (C.AppState.brand.gallery = []);
        if (opts.editIndex != null && list[opts.editIndex]) {
          galleryItem = list[opts.editIndex];
          galleryItem.url = tempUrl;
        } else {
          galleryItem = { url: tempUrl, caption: opts.caption || '', visible: true, w: 260, h: 185, r: 16 };
          list.push(galleryItem);
        }
      }
      C.applyTypographyAndBrand();
      renderEnhancedAdminGallery();

      // 2. FAST BACKGROUND UPLOAD (~80-120 KB WebP -> 1-2 seconds!)
      if (!C.AppState.bridgeUrl) {
        await OrigCache.saveSource(tempUrl.slice(0, 64), cropped.sourceImg);
        C.toast(`Cropped WebP (${fmtBytes(cropped.bytes)}) saved locally!`, 'ok');
        return { ok: true, url: tempUrl, localOnly: true };
      }

      const payload = {
        base64Data: cropped.dataUrl,
        fileName: cropped.fileName,
        mimeType: cropped.mimeType,
        replaceFileId: opts.replaceFileId || ''
      };

      const doSend = async () => {
        const resp = await C.Cloud.call('uploadMediaFile', payload);
        if (resp && resp.ok && resp.file && resp.file.directUrl) {
          const cdnUrl = resp.file.directUrl;
          await OrigCache.saveSource(resp.file.id, cropped.sourceImg);
          await OrigCache.saveSource(cdnUrl, cropped.sourceImg);
          if (target === 'hero') {
            C.AppState.brand.heroPhotoUrl = cdnUrl;
          } else if (target === 'gallery' && galleryItem) {
            galleryItem.url = cdnUrl;
            galleryItem.fileId = resp.file.id;
          }
          C.applyTypographyAndBrand();
          renderEnhancedAdminGallery();
          C.toast(`Uploaded ${fmtBytes(cropped.bytes)} WebP to Drive (07_Media_Assets)!`, 'ok', 2400);
          return { ok: true, file: resp.file, url: cdnUrl };
        }
        return { ok: false, error: (resp && resp.error) || 'Upload failed' };
      };

      try {
        const res = await C.CenterFX.runSlow(`Uploading ${fmtBytes(cropped.bytes)} WebP to Drive...`, doSend);
        if (res && res.ok) return res;
        this.retryQueue.push({ payload, target, galleryItem, sourceImg: cropped.sourceImg, bytes: cropped.bytes });
        updateRetryBadge();
        C.toast('Upload queued for Auto-Retry when network stabilizes.', 'warn');
        return { ok: false, queued: true };
      } catch (_) {
        this.retryQueue.push({ payload, target, galleryItem, sourceImg: cropped.sourceImg, bytes: cropped.bytes });
        updateRetryBadge();
        C.toast('Offline — Cropped photo kept live & queued for Auto-Retry!', 'warn');
        return { ok: false, queued: true };
      }
    },

    async flushRetryQueue() {
      const C = getC();
      if (!this.retryQueue.length || !C || !C.AppState.bridgeUrl) return;
      const pending = this.retryQueue.slice();
      this.retryQueue = [];
      let done = 0;
      for (const job of pending) {
        try {
          const resp = await C.Cloud.call('uploadMediaFile', job.payload);
          if (resp && resp.ok && resp.file && resp.file.directUrl) {
            if (job.target === 'hero') C.AppState.brand.heroPhotoUrl = resp.file.directUrl;
            else if (job.galleryItem) { job.galleryItem.url = resp.file.directUrl; job.galleryItem.fileId = resp.file.id; }
            await OrigCache.saveSource(resp.file.id, job.sourceImg);
            done++;
          } else {
            this.retryQueue.push(job);
          }
        } catch (_) {
          this.retryQueue.push(job);
        }
      }
      updateRetryBadge();
      if (done > 0) {
        C.applyTypographyAndBrand();
        renderEnhancedAdminGallery();
        C.toast(`Auto-Retry uploaded ${done} pending photo(s) to Drive!`, 'ok');
      }
    }
  };

  function updateRetryBadge() {
    const el = document.getElementById('p3RetryQueueBadge');
    if (!el) return;
    const n = MediaUploader.retryQueue.length;
    el.classList.toggle('hidden', n === 0);
    el.textContent = `⏳ ${n} Pending Upload(s) — Click to Retry`;
  }

  /* ==================== 4. 60FPS 3D COVERFLOW / MARQUEE / GLASS GALLERY + LIGHTBOX ==================== */
  const GuruGallery3D = {
    activeIdx: 0,
    timer: 0,
    paused: false,
    items: [],

    ensureLightbox() {
      if (document.getElementById('p3LightboxModal')) return;
      const bg = document.createElement('div');
      bg.id = 'p3LightboxModal';
      bg.className = 'modal-bg hidden';
      bg.innerHTML = `
        <div class="p3-lb-inner">
          <div style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span id="p3LbBrandSlot"></span>
            <button class="btn btn-rose btn-sm" id="p3LbClose" type="button">✕ Close</button>
          </div>
          <div class="p3-lb-img-wrap">
            <img id="p3LbImg" alt="Full Photo">
            <button class="p3-cf-nav p3-cf-prev" id="p3LbPrev" type="button">❮</button>
            <button class="p3-cf-nav p3-cf-next" id="p3LbNext" type="button">❯</button>
          </div>
          <div id="p3LbCap" style="color:#e2e8f0;font-weight:700;font-size:0.92rem;text-align:center;"></div>
        </div>
      `;
      document.body.appendChild(bg);
      document.getElementById('p3LbBrandSlot').appendChild(makeBrandPill());
      const close = () => { bg.classList.add('hidden'); this.paused = false; };
      document.getElementById('p3LbClose').onclick = close;
      bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
      document.getElementById('p3LbPrev').onclick = () => this.openLightbox((this.activeIdx - 1 + this.items.length) % this.items.length);
      document.getElementById('p3LbNext').onclick = () => this.openLightbox((this.activeIdx + 1) % this.items.length);
    },

    openLightbox(idx) {
      if (!this.items.length) return;
      this.ensureLightbox();
      this.paused = true;
      this.activeIdx = ((idx % this.items.length) + this.items.length) % this.items.length;
      const it = this.items[this.activeIdx];
      document.getElementById('p3LbImg').src = String(it.url || '').replace(/=w\d+$/, '=w1600');
      document.getElementById('p3LbCap').textContent = it.caption || `Photo ${this.activeIdx + 1} / ${this.items.length}`;
      document.getElementById('p3LightboxModal').classList.remove('hidden');
    },

    stopAuto() {
      clearInterval(this.timer);
      this.timer = 0;
    },

    renderPublic() {
      const C = getC();
      const sec = document.getElementById('secGallery');
      const stage = document.getElementById('publicGalleryStage');
      if (!C || !sec || !stage) return;

      const gCfg = ensureGalleryCfg();
      // Hero subtle Ken Burns toggle
      const heroFrame = document.getElementById('heroPhotoFrame');
      if (heroFrame) heroFrame.classList.toggle('p3-ken-burns', gCfg.kenBurnsHero !== false);

      const visibleItems = (C.AppState.brand.gallery || []).filter((g) => g && g.url && g.visible !== false);
      this.items = visibleItems;
      this.stopAuto();

      if (!visibleItems.length || C.AppState.control.features.gallery === false) {
        sec.classList.add('hidden');
        return;
      }
      sec.classList.remove('hidden');

      const style = gCfg.style || 'coverflow';
      if (this.activeIdx >= visibleItems.length) this.activeIdx = 0;

      if (style === 'marquee') {
        const doubled = visibleItems.concat(visibleItems);
        const dur = Math.max(12, visibleItems.length * Number(gCfg.speedSecs || 4) * 1.4);
        stage.style.display = 'block';
        stage.innerHTML = `
          <div class="p3-gal-shell">
            <div class="p3-gal-header">
              <span class="p3-gal-title">✨ 3D Showcase Gallery <span class="p3-gal-pill">${visibleItems.length} Photos • Auto-Flow</span></span>
            </div>
            <div class="p3-marquee-wrap" style="--p3-mq-dur:${dur}s;">
              <div class="p3-marquee-track">
                ${doubled.map((it, idx) => `
                  <div class="p3-mq-card" data-p3-lb="${idx % visibleItems.length}">
                    <img src="${esc(it.url)}" alt="${esc(it.caption || 'Gallery')}" loading="lazy" decoding="async">
                    ${it.caption ? `<div class="p3-cf-caption" style="opacity:1;transform:none;">${esc(it.caption)}</div>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
        stage.querySelectorAll('[data-p3-lb]').forEach((c) => {
          c.onclick = () => this.openLightbox(Number(c.getAttribute('data-p3-lb')));
        });
        return;
      }

      if (style === 'grid') {
        stage.style.display = 'block';
        stage.innerHTML = `
          <div class="p3-gal-shell">
            <div class="p3-gal-header">
              <span class="p3-gal-title">🖼️ Showcase Gallery <span class="p3-gal-pill">${visibleItems.length} Photos</span></span>
            </div>
            <div class="p3-grid-gallery">
              ${visibleItems.map((it, idx) => `
                <div class="p3-grid-card" data-p3-lb="${idx}">
                  <img src="${esc(it.url)}" alt="${esc(it.caption || 'Gallery')}" loading="lazy" decoding="async">
                  ${it.caption ? `<div class="p3-cf-caption" style="opacity:1;transform:none;">${esc(it.caption)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        `;
        stage.querySelectorAll('[data-p3-lb]').forEach((c) => {
          c.onclick = () => this.openLightbox(Number(c.getAttribute('data-p3-lb')));
        });
        return;
      }

      // DEFAULT: 60FPS 3D PERSPECTIVE COVERFLOW
      stage.style.display = 'block';
      stage.innerHTML = `
        <div class="p3-gal-shell" id="p3CoverflowShell">
          <div class="p3-gal-ambient" id="p3GalAmbient"></div>
          <div class="p3-gal-header">
            <span class="p3-gal-title">✨ 3D Interactive Gallery <span class="p3-gal-pill">${visibleItems.length} Photos</span></span>
            <button class="btn btn-ghost btn-sm" id="p3BtnToggleFlow" type="button">${gCfg.autoFlow !== false ? '⏸ Pause Flow' : '▶ Auto-Flow'}</button>
          </div>
          <div class="p3-cf-stage" id="p3CfStage">
            ${visibleItems.map((it, idx) => `
              <div class="p3-cf-card" data-cf-idx="${idx}">
                <img src="${esc(it.url)}" alt="${esc(it.caption || 'Gallery')}" loading="lazy" decoding="async">
                <div class="p3-cf-glare"></div>
                ${it.caption ? `<div class="p3-cf-caption">${esc(it.caption)}</div>` : ''}
              </div>
            `).join('')}
            ${visibleItems.length > 1 ? '<button class="p3-cf-nav p3-cf-prev" id="p3CfPrev" type="button" aria-label="Previous">❮</button><button class="p3-cf-nav p3-cf-next" id="p3CfNext" type="button" aria-label="Next">❯</button>' : ''}
          </div>
          <div class="p3-cf-dots" id="p3CfDots">
            ${visibleItems.map((_, idx) => `<button type="button" class="p3-cf-dot" data-cf-dot="${idx}" aria-label="Slide ${idx + 1}"></button>`).join('')}
          </div>
        </div>
      `;

      const applyPositions = () => {
        const cards = stage.querySelectorAll('.p3-cf-card');
        const n = visibleItems.length;
        const angle = Number(gCfg.angle3d || 36);
        const amb = document.getElementById('p3GalAmbient');
        if (amb && visibleItems[this.activeIdx]) {
          amb.style.backgroundImage = `url("${visibleItems[this.activeIdx].url.replace(/"/g, '%22')}")`;
        }
        cards.forEach((card, i) => {
          let delta = i - this.activeIdx;
          if (n > 2) {
            if (delta > n / 2) delta -= n;
            if (delta < -n / 2) delta += n;
          }
          const absD = Math.abs(delta);
          const isAct = delta === 0;
          card.classList.toggle('is-active', isAct);
          if (absD > 2) {
            card.style.opacity = '0';
            card.style.pointerEvents = 'none';
            card.style.transform = `translate3d(${delta > 0 ? 120 : -120}%, 0, -260px) scale(0.65)`;
            card.style.zIndex = '1';
          } else {
            const tx = delta * 54;
            const tz = isAct ? 40 : (-90 - absD * 55);
            const ry = isAct ? 0 : (delta > 0 ? -angle : angle);
            const sc = isAct ? 1 : Math.max(0.72, 0.88 - absD * 0.08);
            card.style.opacity = isAct ? '1' : (absD === 1 ? '0.82' : '0.45');
            card.style.pointerEvents = 'auto';
            card.style.zIndex = String(10 - absD);
            card.style.filter = isAct ? 'none' : 'brightness(0.78)';
            card.style.transform = `translate3d(${tx}%, 0, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
          }
        });
        stage.querySelectorAll('.p3-cf-dot').forEach((d, i) => d.classList.toggle('active', i === this.activeIdx));
      };

      const step = (dir) => {
        if (visibleItems.length < 2) return;
        this.activeIdx = (this.activeIdx + dir + visibleItems.length) % visibleItems.length;
        applyPositions();
      };

      stage.querySelectorAll('.p3-cf-card').forEach((card) => {
        const idx = Number(card.getAttribute('data-cf-idx'));
        card.onclick = () => {
          if (idx === this.activeIdx) this.openLightbox(idx);
          else { this.activeIdx = idx; applyPositions(); }
        };
        // Subtle 3D interactive mouse tilt + glare on active card
        card.addEventListener('pointermove', (e) => {
          if (!card.classList.contains('is-active')) return;
          const rect = card.getBoundingClientRect();
          const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -8;
          const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
          card.style.setProperty('--gx', (((e.clientX - rect.left) / rect.width) * 100).toFixed(1) + '%');
          card.style.setProperty('--gy', (((e.clientY - rect.top) / rect.height) * 100).toFixed(1) + '%');
          card.style.transform = `translate3d(0, 0, 44px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(1.015)`;
        });
        card.addEventListener('pointerleave', () => {
          if (card.classList.contains('is-active')) applyPositions();
        });
      });

      if (document.getElementById('p3CfPrev')) document.getElementById('p3CfPrev').onclick = () => step(-1);
      if (document.getElementById('p3CfNext')) document.getElementById('p3CfNext').onclick = () => step(1);
      stage.querySelectorAll('[data-cf-dot]').forEach((d) => {
        d.onclick = () => { this.activeIdx = Number(d.getAttribute('data-cf-dot')); applyPositions(); };
      });

      // Touch swipe support
      const cfStage = document.getElementById('p3CfStage');
      let touchX = null;
      cfStage.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; this.paused = true; }, { passive: true });
      cfStage.addEventListener('touchend', (e) => {
        if (touchX !== null) {
          const dx = e.changedTouches[0].clientX - touchX;
          if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
        }
        touchX = null;
        this.paused = false;
      }, { passive: true });

      const shell = document.getElementById('p3CoverflowShell');
      shell.addEventListener('mouseenter', () => { this.paused = true; });
      shell.addEventListener('mouseleave', () => { this.paused = false; });

      const flowBtn = document.getElementById('p3BtnToggleFlow');
      if (flowBtn) {
        flowBtn.onclick = () => {
          gCfg.autoFlow = gCfg.autoFlow === false;
          flowBtn.textContent = gCfg.autoFlow ? '⏸ Pause Flow' : '▶ Auto-Flow';
          this.renderPublic();
        };
      }

      applyPositions();

      if (gCfg.autoFlow !== false && visibleItems.length > 1) {
        const ms = Math.max(2000, Number(gCfg.speedSecs || 4) * 1000);
        this.timer = setInterval(() => {
          if (this.paused || document.hidden || document.body.classList.contains('exam-active') || document.body.classList.contains('typing-active')) return;
          step(1);
        }, ms);
      }
    }
  };

  /* ==================== 5. MULTI-SOURCE FLEXIBLE MEDIA MANAGER (ADMIN -> BRAND TAB) ==================== */
  async function handleMultiFilesUpload(files, target) {
    const arr = Array.from(files || []).filter((f) => f && f.type && f.type.startsWith('image/'));
    if (!arr.length) return;
    for (let i = 0; i < arr.length; i++) {
      const cropped = await GuruCropper.openWithFile(arr[i], {
        target,
        defaultRatio: target === 'hero' ? 1.7777 : 1.3333,
        heading: arr.length > 1 ? `✂️ Crop Photo ${i + 1} of ${arr.length} (${arr[i].name})` : `✂️ Crop & Compress (${arr[i].name})`
      });
      if (!cropped) continue;
      await MediaUploader.uploadCroppedWebp(cropped, target);
    }
  }

  async function reCropExistingImage(url, target, opts = {}) {
    const fid = opts.fileId || extractDriveFileId(url);
    const cachedOrig = (fid && await OrigCache.getSource(fid)) || await OrigCache.getSource(url);
    const src = cachedOrig || url;
    const cropped = await GuruCropper.openWithSource(src, {
      target,
      defaultRatio: target === 'hero' ? 1.7777 : 1.3333,
      fileName: target === 'hero' ? 'Hero_Recrop.webp' : 'Gallery_Recrop.webp',
      heading: '✂️ Re-Crop Existing Photo (Replaces cleanly on Drive)'
    });
    if (!cropped) return;
    await MediaUploader.uploadCroppedWebp(cropped, target, {
      editIndex: opts.editIndex,
      replaceFileId: fid
    });
  }

  function renderEnhancedAdminGallery() {
    const box = document.getElementById('adminGalleryList');
    const C = getC();
    if (!box || !C) return;
    const items = C.AppState.brand.gallery || (C.AppState.brand.gallery = []);
    if (!items.length) {
      box.innerHTML = '<div style="font-size:0.8rem;color:var(--text-2);padding:8px;">No gallery photos yet — Drag &amp; Drop, Ctrl+V Paste, or pick from Drive above!</div>';
      return;
    }

    box.innerHTML = items.map((g, i) => `
      <div class="p3-gal-admin-card${g.visible === false ? ' is-hidden-photo' : ''}">
        <img src="${esc(g.url)}" alt="Photo ${i + 1}" loading="lazy">
        <div style="display:grid;gap:5px;min-width:0;">
          <input class="inp" data-p3-cap="${i}" value="${esc(g.caption || '')}" placeholder="Photo caption / Shayari line..." style="min-height:34px;padding:5px 8px;font-size:0.8rem;">
          <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
            <button class="btn btn-emerald btn-sm" data-p3-recrop="${i}" type="button">✂️ Re-Crop</button>
            <button class="btn btn-ghost btn-sm" data-p3-vis="${i}" type="button">${g.visible === false ? '👁️ Show' : '🙈 Hide'}</button>
            <button class="btn btn-ghost btn-sm" data-p3-mv="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} type="button">◀</button>
            <button class="btn btn-ghost btn-sm" data-p3-mv="${i}" data-dir="1" ${i === items.length - 1 ? 'disabled' : ''} type="button">▶</button>
            <button class="btn btn-rose btn-sm" data-p3-del="${i}" type="button">🗑️</button>
          </div>
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-p3-cap]').forEach((inp) => {
      inp.oninput = () => {
        items[Number(inp.dataset.p3Cap)].caption = inp.value;
        GuruGallery3D.renderPublic();
      };
    });
    box.querySelectorAll('[data-p3-vis]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.p3Vis);
        items[idx].visible = items[idx].visible === false;
        renderEnhancedAdminGallery();
        GuruGallery3D.renderPublic();
      };
    });
    box.querySelectorAll('[data-p3-recrop]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.p3Recrop);
        const it = items[idx];
        if (it) reCropExistingImage(it.url, 'gallery', { editIndex: idx, fileId: it.fileId });
      };
    });
    box.querySelectorAll('[data-p3-mv]').forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.dataset.p3Mv);
        const ni = i + Number(btn.dataset.dir);
        if (ni < 0 || ni >= items.length) return;
        [items[i], items[ni]] = [items[ni], items[i]];
        renderEnhancedAdminGallery();
        GuruGallery3D.renderPublic();
      };
    });
    box.querySelectorAll('[data-p3-del]').forEach((btn) => {
      btn.onclick = () => {
        items.splice(Number(btn.dataset.p3Del), 1);
        renderEnhancedAdminGallery();
        GuruGallery3D.renderPublic();
      };
    });
  }

  function mountFlexibleMediaManager() {
    const heroBtn = document.getElementById('btnUploadHeroDevice');
    if (!heroBtn || document.getElementById('p3MediaManagerBox')) return;
    const card = heroBtn.closest('.adm-card');
    if (!card) return;

    // Hijack old raw file inputs cleanly -> ALWAYS route through Local Cropper + WebP!
    const oldHeroInp = document.getElementById('heroPhotoFileInp');
    const oldGalInp = document.getElementById('galleryPhotoFileInp');
    if (oldHeroInp) {
      const freshHero = oldHeroInp.cloneNode(true);
      oldHeroInp.parentNode.replaceChild(freshHero, oldHeroInp);
      freshHero.onchange = () => { handleMultiFilesUpload(freshHero.files, 'hero'); freshHero.value = ''; };
      heroBtn.onclick = () => freshHero.click();
    }
    const addGalBtn = document.getElementById('btnAddGalleryPhoto');
    if (oldGalInp && addGalBtn) {
      const freshGal = oldGalInp.cloneNode(true);
      freshGal.multiple = true;
      oldGalInp.parentNode.replaceChild(freshGal, oldGalInp);
      freshGal.onchange = () => { handleMultiFilesUpload(freshGal.files, 'gallery'); freshGal.value = ''; };
      addGalBtn.onclick = () => freshGal.click();
    }

    // Add 1-click Re-Crop Hero button right next to Hero upload
    if (!document.getElementById('p3BtnRecropHero')) {
      const rb = document.createElement('button');
      rb.id = 'p3BtnRecropHero';
      rb.type = 'button';
      rb.className = 'btn btn-purple btn-sm';
      rb.textContent = '✂️ Re-Crop Hero';
      rb.onclick = () => {
        const C = getC();
        if (!C || !C.AppState.brand.heroPhotoUrl) { C.toast('Upload a Hero photo first.', 'warn'); return; }
        reCropExistingImage(C.AppState.brand.heroPhotoUrl, 'hero');
      };
      heroBtn.parentNode.insertBefore(rb, addGalBtn || heroBtn.nextSibling);
    }

    // Inject Flexible Multi-Source Drop + Ctrl+V + Direct URL Zone
    const box = document.createElement('div');
    box.id = 'p3MediaManagerBox';
    box.style.margin = '10px 0 12px';
    box.innerHTML = `
      <div class="p3-media-drop" id="p3MediaDropZone">
        <div style="font-size:1.5rem;">⚡✂️</div>
        <b>Drag &amp; Drop 1 or Multiple Photos Here — OR Press <kbd>Ctrl+V</kbd> to Paste Screenshot</b>
        <div style="font-size:0.78rem;color:var(--text-2);margin-top:3px;">Opens Local Cropper + WebP Turbo Compressor (~90 KB) BEFORE uploading to Drive!</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center;">
        <select class="tool-sel" id="p3DropTargetSel">
          <option value="gallery">Target: 3D Showcase Gallery</option>
          <option value="hero">Target: Hero Banner Photo</option>
        </select>
        <input class="inp" id="p3DirectUrlInp" placeholder="Or paste Direct Image URL (https://...)" style="flex:1;min-width:180px;min-height:36px;">
        <button class="btn btn-ghost btn-sm" id="p3BtnAddDirectUrl" type="button">🔗 Add URL</button>
        <button class="btn btn-gold btn-sm hidden" id="p3RetryQueueBadge" type="button"></button>
      </div>
    `;

    const galList = document.getElementById('adminGalleryList');
    if (galList) galList.parentNode.insertBefore(box, galList);
    else card.appendChild(box);

    const dz = document.getElementById('p3MediaDropZone');
    dz.onclick = () => {
      const t = document.getElementById('p3DropTargetSel').value;
      const inp = document.getElementById(t === 'hero' ? 'heroPhotoFileInp' : 'galleryPhotoFileInp');
      if (inp) inp.click();
    };
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = (e) => {
      e.preventDefault();
      dz.classList.remove('over');
      handleMultiFilesUpload(e.dataTransfer.files, document.getElementById('p3DropTargetSel').value);
    };

    document.getElementById('p3BtnAddDirectUrl').onclick = () => {
      const C = getC();
      const u = (document.getElementById('p3DirectUrlInp').value || '').trim();
      if (!/^https?:\/\//i.test(u)) { C.toast('Enter a valid https:// image URL.', 'warn'); return; }
      const t = document.getElementById('p3DropTargetSel').value;
      if (t === 'hero') C.AppState.brand.heroPhotoUrl = u;
      else (C.AppState.brand.gallery || (C.AppState.brand.gallery = [])).push({ url: u, caption: '', visible: true, w: 260, h: 185, r: 16 });
      document.getElementById('p3DirectUrlInp').value = '';
      C.applyTypographyAndBrand();
      renderEnhancedAdminGallery();
      C.toast('Image URL attached!', 'ok');
    };

    document.getElementById('p3RetryQueueBadge').onclick = () => MediaUploader.flushRetryQueue();

    // Global Ctrl+V clipboard image paste inside Brand Studio
    if (!window._p3PasteBound) {
      window._p3PasteBound = true;
      document.addEventListener('paste', (e) => {
        const brandPane = document.getElementById('pane-brand');
        if (!brandPane || brandPane.classList.contains('hidden')) return;
        const items = e.clipboardData && e.clipboardData.items;
        if (!items) return;
        const imgFiles = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].type && items[i].type.startsWith('image/')) {
            const f = items[i].getAsFile();
            if (f) imgFiles.push(f);
          }
        }
        if (imgFiles.length) {
          e.preventDefault();
          const tgt = document.getElementById('p3DropTargetSel') ? document.getElementById('p3DropTargetSel').value : 'gallery';
          handleMultiFilesUpload(imgFiles, tgt);
        }
      });
    }

    renderEnhancedAdminGallery();
  }

  /* ==================== 6. ROBUST GOOGLE DRIVE COMMAND CENTER (ADMIN -> CLOUD TAB) ==================== */
  const GuruDriveHub = {
    viewMode: 'grid',
    curFolderId: '',
    curFiles: [],
    curFolders: [],

    mountIntoCloudPane() {
      const pane = document.getElementById('pane-cloud');
      if (!pane || document.getElementById('p3DriveCmdCard')) return;

      const card = document.createElement('div');
      card.id = 'p3DriveCmdCard';
      card.className = 'adm-card';
      card.style.borderColor = 'rgba(14, 165, 233, 0.42)';
      card.innerHTML = `
        <div class="p3-drv-health-bar">
          <div>
            <div style="font-weight:900;font-size:1rem;">🚀 Google Drive Live Command Center (v6.2)</div>
            <div id="p3DrvHealthMeta" style="font-size:0.78rem;color:#bae6fd;">Click "Live Health &amp; Folders" to inspect all 5 Drive vaults + Master Sheet</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-emerald btn-sm" id="p3BtnDrvUploadCrop" type="button">✂️ Upload &amp; Crop to Drive</button>
            <button class="btn btn-3d btn-sm" id="p3BtnDrvHealth" type="button">⚡ Live Health &amp; Folders</button>
          </div>
        </div>

        <div class="p3-drv-folder-grid" id="p3DrvQuickFolders"></div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <strong id="p3DrvBread" style="font-size:0.84rem;color:var(--primary-2);">📁 Drive Explorer Ready</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <input class="inp responsive-inp-sm" id="p3DrvSearch" type="search" placeholder="Filter files..." style="min-height:34px;">
            <button class="btn btn-ghost btn-sm" id="p3BtnDrvViewMode" type="button">📋 List View</button>
          </div>
        </div>
        <div id="p3DrvExplorerBody"></div>
        <input type="file" id="p3DrvUploadInp" accept="image/*" class="hidden">
      `;

      // Place prominently right after the Bridge connection card
      const firstCard = pane.querySelector('.adm-card');
      if (firstCard && firstCard.nextSibling) pane.insertBefore(card, firstCard.nextSibling);
      else pane.insertBefore(card, pane.firstChild);

      document.getElementById('p3BtnDrvHealth').onclick = () => this.loadHealth();
      document.getElementById('p3BtnDrvUploadCrop').onclick = () => document.getElementById('p3DrvUploadInp').click();
      document.getElementById('p3DrvUploadInp').onchange = async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        const cropped = await GuruCropper.openWithFile(f, { target: 'drive', defaultRatio: 0, heading: '✂️ Crop & Upload Directly to Drive (07_Media_Assets)' });
        if (!cropped) return;
        const res = await MediaUploader.uploadCroppedWebp(cropped, 'drive');
        if (res && res.ok) this.openMediaGrid();
      };
      document.getElementById('p3DrvSearch').oninput = () => this.renderFiles();
      document.getElementById('p3BtnDrvViewMode').onclick = () => {
        this.viewMode = this.viewMode === 'grid' ? 'list' : 'grid';
        document.getElementById('p3BtnDrvViewMode').textContent = this.viewMode === 'grid' ? '📋 List View' : '🖼️ Grid View';
        this.renderFiles();
      };
    },

    async loadHealth() {
      const C = getC();
      if (!C || !C.AppState.bridgeUrl) { C.toast('Connect Bridge URL first.', 'warn'); return; }
      await C.CenterFX.runSlow('Checking Google Drive & Bridge Health...', async () => {
        const t0 = performance.now();
        const resp = await C.Cloud.call('getDriveHealth', {});
        const rtt = Math.round(performance.now() - t0);
        if (!resp || !resp.ok) {
          return { ok: false, error: (resp && resp.error) || 'Upgrade TheGuru-Bridge_v6.2.gs to enable Live Health.' };
        }
        document.getElementById('p3DrvHealthMeta').textContent =
          `🟢 Bridge v${resp.version} Online • Round-Trip: ${rtt}ms (Server: ${resp.latencyMs}ms) • Sheet Tabs: ${(resp.sheet.tabs || []).length}`;

        const f = resp.folders || {};
        const tiles = [
          { ico: '🏠', label: 'Project Root', info: f.root },
          { ico: '🖼️', label: '07_Media_Assets', info: f.media, isMedia: true },
          { ico: '🟣', label: '03_Shared_Packs', info: f.packs },
          { ico: '🟠', label: '04_Student_Results', info: f.results },
          { ico: '⌨️', label: '08_Typing_Hub', info: f.typing },
          { ico: '📊', label: 'Master Sheet', info: resp.sheet, isSheet: true }
        ].filter((t) => t.info);

        const qf = document.getElementById('p3DrvQuickFolders');
        qf.innerHTML = tiles.map((t) => `
          <div class="p3-drv-folder-tile">
            <div class="p3-drv-folder-name">${t.ico} ${esc(t.label)}</div>
            <div style="font-size:0.74rem;color:var(--text-2);font-weight:700;">
              ${t.isSheet ? `${(t.info.tabs || []).length} Live Tabs` : `${t.info.fileCount != null ? t.info.fileCount + ' files' : 'Root Vault'}`}
            </div>
            <div style="display:flex;gap:5px;margin-top:auto;">
              ${t.isSheet ? '' : `<button class="btn btn-3d btn-sm" data-p3-openf="${esc(t.info.id)}" data-p3-ismedia="${t.isMedia ? '1' : '0'}" style="flex:1;" type="button">Browse</button>`}
              <a class="btn btn-ghost btn-sm" href="${esc(t.info.url)}" target="_blank" rel="noopener" style="${t.isSheet ? 'flex:1;' : ''}">Drive ↗</a>
            </div>
          </div>
        `).join('');

        qf.querySelectorAll('[data-p3-openf]').forEach((b) => {
          b.onclick = () => {
            if (b.getAttribute('data-p3-ismedia') === '1') this.openMediaGrid();
            else this.openFolder(b.getAttribute('data-p3-openf'));
          };
        });

        await this.openMediaGrid(true);
        return { ok: true };
      });
    },

    async openMediaGrid(silent = false) {
      const C = getC();
      if (!C || !C.AppState.bridgeUrl) return;
      const run = async () => {
        const r = await C.Cloud.call('listDriveImages', { includeRoot: false });
        if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'Failed' };
        this.curFolderId = r.mediaFolder ? r.mediaFolder.id : '';
        this.curFolders = [];
        this.curFiles = (r.images || []).map((im) => ({
          id: im.id, name: im.name, mimeType: im.mimeType, size: im.size,
          url: im.viewUrl, directUrl: im.directUrl, thumbUrl: im.thumbUrl, isImage: true
        }));
        document.getElementById('p3DrvBread').textContent = `🖼️ 07_Media_Assets (${this.curFiles.length} images)`;
        this.renderFiles();
        return { ok: true };
      };
      if (silent) await run();
      else await C.CenterFX.runSlow('Loading 07_Media_Assets thumbnails...', run);
    },

    async openFolder(folderId) {
      const C = getC();
      if (!C || !C.AppState.bridgeUrl) return;
      await C.CenterFX.runSlow('Opening Drive folder...', async () => {
        const r = await C.Cloud.call('listDrive', { folderId });
        if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'Failed' };
        this.curFolderId = r.folder ? r.folder.id : '';
        this.curFolders = r.folders || [];
        this.curFiles = (r.files || []).map((fl) => ({
          id: fl.id, name: fl.name, mimeType: fl.mimeType, size: fl.size,
          url: fl.url,
          isImage: String(fl.mimeType || '').startsWith('image/'),
          directUrl: String(fl.mimeType || '').startsWith('image/') ? ('https://lh3.googleusercontent.com/d/' + fl.id + '=w1000') : fl.url,
          thumbUrl: fl.thumbUrl || ''
        }));
        document.getElementById('p3DrvBread').textContent = `📁 ${r.folder ? r.folder.name : 'Drive'} (${this.curFolders.length} folders, ${this.curFiles.length} files)`;
        this.renderFiles();
        return { ok: true };
      });
    },

    renderFiles() {
      const body = document.getElementById('p3DrvExplorerBody');
      if (!body) return;
      const q = (document.getElementById('p3DrvSearch') ? document.getElementById('p3DrvSearch').value : '').trim().toLowerCase();
      const files = this.curFiles.filter((f) => !q || f.name.toLowerCase().includes(q));
      const folders = this.curFolders.filter((f) => !q || f.name.toLowerCase().includes(q));

      if (!folders.length && !files.length) {
        body.innerHTML = '<div style="padding:18px;text-align:center;color:var(--text-2);font-size:0.84rem;">No files matched in this Drive folder.</div>';
        return;
      }

      if (this.viewMode === 'list') {
        body.innerHTML = `<div style="display:grid;gap:6px;">
          ${folders.map((f) => `
            <div class="drive-list-row">
              <span>📁 <b>${esc(f.name)}</b></span>
              <div style="display:flex;gap:5px;">
                <button class="btn btn-3d btn-sm" data-p3-fnav="${esc(f.id)}" type="button">Open</button>
                <a class="btn btn-ghost btn-sm" href="${esc(f.url)}" target="_blank" rel="noopener">Drive ↗</a>
              </div>
            </div>
          `).join('')}
          ${files.map((fl, i) => `
            <div class="drive-list-row">
              <span style="min-width:0;overflow-wrap:break-word;">${fl.isImage ? '🖼️' : '📄'} <b>${esc(fl.name)}</b> <small style="color:var(--text-2);">(${fmtBytes(fl.size)})</small></span>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <a class="btn btn-ghost btn-sm" href="${esc(fl.url)}" target="_blank" rel="noopener">Open ↗</a>
                ${fl.isImage ? `<button class="btn btn-ghost btn-sm" data-p3-set-hero="${i}" type="button">Hero</button><button class="btn btn-ghost btn-sm" data-p3-add-gal="${i}" type="button">+Gallery</button><button class="btn btn-emerald btn-sm" data-p3-rc="${i}" type="button">✂️</button>` : ''}
                <button class="btn btn-ghost btn-sm" data-p3-cp="${i}" type="button">📋</button>
                <button class="btn btn-ghost btn-sm" data-p3-ren="${i}" type="button">✏️</button>
                <button class="btn btn-rose btn-sm" data-p3-tr="${i}" type="button">🗑️</button>
              </div>
            </div>
          `).join('')}
        </div>`;
      } else {
        body.innerHTML = `<div class="p3-drv-visual-grid">
          ${folders.map((f) => `
            <div class="p3-drv-file-card">
              <div class="p3-drv-thumb">📁</div>
              <div class="p3-drv-file-body">
                <div class="p3-drv-file-name" title="${esc(f.name)}">${esc(f.name)}</div>
                <div class="p3-drv-file-acts">
                  <button class="btn btn-3d btn-sm" data-p3-fnav="${esc(f.id)}" style="flex:1;" type="button">Open Folder</button>
                  <a class="btn btn-ghost btn-sm" href="${esc(f.url)}" target="_blank" rel="noopener">↗</a>
                </div>
              </div>
            </div>
          `).join('')}
          ${files.map((fl, i) => `
            <div class="p3-drv-file-card">
              <div class="p3-drv-thumb">
                ${fl.isImage && fl.thumbUrl ? `<img src="${esc(fl.thumbUrl)}" alt="${esc(fl.name)}" loading="lazy">` : (fl.name.endsWith('.pdf') ? '📕' : '📄')}
              </div>
              <div class="p3-drv-file-body">
                <div class="p3-drv-file-name" title="${esc(fl.name)}">${esc(fl.name)}</div>
                <div style="font-size:0.71rem;color:var(--text-2);font-weight:700;">${fmtBytes(fl.size)}</div>
                <div class="p3-drv-file-acts">
                  <a class="btn btn-ghost btn-sm" href="${esc(fl.url)}" target="_blank" rel="noopener" title="Open in Google Drive">↗</a>
                  ${fl.isImage ? `
                    <button class="btn btn-ghost btn-sm" data-p3-set-hero="${i}" title="Set as Hero Photo" type="button">🖼️</button>
                    <button class="btn btn-ghost btn-sm" data-p3-add-gal="${i}" title="Add to 3D Gallery" type="button">🎞️</button>
                    <button class="btn btn-emerald btn-sm" data-p3-rc="${i}" title="Re-Crop & Replace" type="button">✂️</button>
                  ` : ''}
                  <button class="btn btn-ghost btn-sm" data-p3-cp="${i}" title="Copy Fast Link" type="button">📋</button>
                  <button class="btn btn-ghost btn-sm" data-p3-ren="${i}" title="Rename File" type="button">✏️</button>
                  <button class="btn btn-rose btn-sm" data-p3-tr="${i}" title="Move to Trash" type="button">🗑️</button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>`;
      }

      const C = getC();
      body.querySelectorAll('[data-p3-fnav]').forEach((b) => { b.onclick = () => this.openFolder(b.getAttribute('data-p3-fnav')); });
      body.querySelectorAll('[data-p3-set-hero]').forEach((b) => {
        b.onclick = () => {
          const fl = files[Number(b.getAttribute('data-p3-set-hero'))];
          if (!fl) return;
          C.AppState.brand.heroPhotoUrl = fl.directUrl;
          C.applyTypographyAndBrand();
          C.toast('Applied as Hero Photo! Click SUBMIT & PUBLISH LIVE to save.', 'ok');
        };
      });
      body.querySelectorAll('[data-p3-add-gal]').forEach((b) => {
        b.onclick = () => {
          const fl = files[Number(b.getAttribute('data-p3-add-gal'))];
          if (!fl) return;
          (C.AppState.brand.gallery || (C.AppState.brand.gallery = [])).push({ url: fl.directUrl, fileId: fl.id, caption: '', visible: true, w: 260, h: 185, r: 16 });
          C.applyTypographyAndBrand();
          renderEnhancedAdminGallery();
          C.toast('Added to 3D Gallery! Click SUBMIT & PUBLISH LIVE to save.', 'ok');
        };
      });
      body.querySelectorAll('[data-p3-rc]').forEach((b) => {
        b.onclick = async () => {
          const fl = files[Number(b.getAttribute('data-p3-rc'))];
          if (!fl) return;
          await reCropExistingImage(fl.directUrl, 'drive', { fileId: fl.id });
          this.openMediaGrid(true);
        };
      });
      body.querySelectorAll('[data-p3-cp]').forEach((b) => {
        b.onclick = () => {
          const fl = files[Number(b.getAttribute('data-p3-cp'))];
          if (fl && navigator.clipboard) {
            navigator.clipboard.writeText(fl.directUrl || fl.url);
            C.toast('Fast CDN Link copied!', 'ok');
          }
        };
      });
      body.querySelectorAll('[data-p3-ren]').forEach((b) => {
        b.onclick = async () => {
          const fl = files[Number(b.getAttribute('data-p3-ren'))];
          if (!fl) return;
          const nn = prompt('Rename Drive file:', fl.name);
          if (!nn || nn.trim() === fl.name) return;
          const r = await C.Cloud.call('renameDriveFile', { fileId: fl.id, newName: nn.trim() });
          if (r && r.ok) { fl.name = r.name; this.renderFiles(); C.toast('Renamed to ' + r.name, 'ok'); }
          else C.toast((r && r.error) || 'Rename failed', 'err');
        };
      });
      body.querySelectorAll('[data-p3-tr]').forEach((b) => {
        b.onclick = async () => {
          const fl = files[Number(b.getAttribute('data-p3-tr'))];
          if (!fl || !confirm(`Move "${fl.name}" to Google Drive Trash?`)) return;
          const r = await C.Cloud.call('deleteDriveFile', { fileId: fl.id });
          if (r && r.ok) {
            this.curFiles = this.curFiles.filter((x) => x.id !== fl.id);
            this.renderFiles();
            C.toast(`Trashed "${fl.name}"`, 'ok');
          } else C.toast((r && r.error) || 'Trash failed', 'err');
        };
      });
    }
  };

  /* ==================== 7. ADMIN CONTROL PANEL — PHASE 3 GALLERY & WEBP TUNER ==================== */
  function mountAdminPhase3ControlCard() {
    const pane = document.getElementById('pane-controls');
    if (!pane || document.getElementById('p3GalleryControlCard')) return;

    const gCfg = ensureGalleryCfg();
    const card = document.createElement('div');
    card.id = 'p3GalleryControlCard';
    card.className = 'adm-card';
    card.innerHTML = `
      <h3 style="margin:0 0 10px;">🎞️ Phase 3 — 3D Gallery Motion, Hero Ken Burns &amp; WebP Upload Tuner</h3>
      <div class="form-grid">
        <div class="field">
          <label>Public Gallery 3D Display Mode</label>
          <select class="sel" id="p3SelGalStyle">
            <option value="coverflow">✨ 3D Perspective Coverflow (Auto-Flow + Tilt)</option>
            <option value="marquee">🌊 3D Continuous Floating Marquee Stream</option>
            <option value="grid">🖼️ Luminous Glass Card Grid</option>
          </select>
        </div>
        <div class="field">
          <label>Auto-Flow Speed (Seconds)</label>
          <select class="sel" id="p3SelGalSpeed">
            <option value="2.5">Fast (2.5s)</option>
            <option value="4">Smooth (4s)</option>
            <option value="6">Relaxed (6s)</option>
            <option value="8">Slow Cinema (8s)</option>
          </select>
        </div>
        <div class="field">
          <label>Default Upload WebP Quality</label>
          <select class="sel" id="p3SelWebpQ">
            <option value="0.72">72% (Ultra Fast ~65 KB)</option>
            <option value="0.82">82% (HD Balanced ~100 KB)</option>
            <option value="0.90">90% (Max Sharp ~160 KB)</option>
          </select>
        </div>
        <div class="field" style="display:grid;gap:6px;">
          <label class="toggle-row" style="margin:0;">
            <span>▶ Auto-Flow 3D Gallery</span>
            <input type="checkbox" id="p3ChkAutoFlow">
          </label>
          <label class="toggle-row" style="margin:0;">
            <span>🎥 Subtle Hero Ken Burns Motion</span>
            <input type="checkbox" id="p3ChkKenBurns">
          </label>
        </div>
      </div>
    `;

    const prevCard = document.getElementById('p2FreedomAdminCard') || document.getElementById('v62CoreControlCard');
    if (prevCard && prevCard.nextSibling) pane.insertBefore(card, prevCard.nextSibling);
    else pane.insertBefore(card, pane.firstChild);

    document.getElementById('p3SelGalStyle').value = gCfg.style || 'coverflow';
    document.getElementById('p3SelGalSpeed').value = String(gCfg.speedSecs || 4);
    document.getElementById('p3SelWebpQ').value = String(gCfg.webpQuality || 0.82);
    document.getElementById('p3ChkAutoFlow').checked = gCfg.autoFlow !== false;
    document.getElementById('p3ChkKenBurns').checked = gCfg.kenBurnsHero !== false;

    const save = () => {
      const C = getC();
      const cfg = ensureGalleryCfg();
      cfg.style = document.getElementById('p3SelGalStyle').value;
      cfg.speedSecs = Number(document.getElementById('p3SelGalSpeed').value || 4);
      cfg.webpQuality = Number(document.getElementById('p3SelWebpQ').value || 0.82);
      cfg.autoFlow = document.getElementById('p3ChkAutoFlow').checked;
      cfg.kenBurnsHero = document.getElementById('p3ChkKenBurns').checked;
      if (C && C.VaultDB) C.VaultDB.setSetting('v6_brand', C.AppState.brand);
      GuruGallery3D.renderPublic();
      if (C && C.toast) C.toast('3D Gallery & WebP setting updated! Click SUBMIT & PUBLISH LIVE to sync.', 'ok', 2000);
    };
    ['p3SelGalStyle', 'p3SelGalSpeed', 'p3SelWebpQ', 'p3ChkAutoFlow', 'p3ChkKenBurns'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.onchange = save;
    });
  }

  /* ==================== 8. SAFE HOOKS & BOOT ==================== */
  function installPhase3Hooks() {
    const C = getC();
    if (!C) return;

    if (C.applyTypographyAndBrand && !C._p3BrandHook) {
      const origApply = C.applyTypographyAndBrand;
      C.applyTypographyAndBrand = function () {
        origApply();
        GuruGallery3D.renderPublic();
      };
      C._p3BrandHook = true;
    }

    if (C.showView && !C._p3ViewHook) {
      const origShow = C.showView;
      C.showView = function (v) {
        origShow(v);
        if (v === 'admin') {
          mountAdminPhase3ControlCard();
          mountFlexibleMediaManager();
          GuruDriveHub.mountIntoCloudPane();
        } else if (v === 'practice') {
          GuruGallery3D.renderPublic();
        }
      };
      C._p3ViewHook = true;
    }

    window.addEventListener('online', () => MediaUploader.flushRetryQueue());
  }

  function bootPhase3() {
    ensureGalleryCfg();
    installPhase3Hooks();
    GuruGallery3D.renderPublic();
    mountAdminPhase3ControlCard();
    mountFlexibleMediaManager();
    GuruDriveHub.mountIntoCloudPane();
  }

  window.GuruPhase3 = {
    version: '6.2.3',
    GuruCropper,
    MediaUploader,
    GuruGallery3D,
    GuruDriveHub,
    reCropExistingImage
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(bootPhase3, 180));
  } else {
    setTimeout(bootPhase3, 180);
  }
})();
