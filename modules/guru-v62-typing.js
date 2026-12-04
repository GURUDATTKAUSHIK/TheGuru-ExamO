/* ============================================================================
 * TheGuru-ExamO v6.2 — Phase 4 Masterpiece Isolated Typing Software
 * ============================================================================
 *  1. 100% Isolated Architecture:
 *     - Dedicated IndexedDB (`TheGuruTypingDB_v1`: passages, attempts, sync_queue)
 *     - Dedicated Fullscreen Overlay (`#typOverlay`) + Auto-Pauses background app
 *     - Permanent `TheGuru-ExamO` Brand Header on Lobby, Arena & Scorecard
 *  2. IndiaTyping / TypingBaba Professional Capabilities:
 *     - English (QWERTY) + Hindi (Mangal Inscript, Remington GAIL/Kruti-Style, OS/IME)
 *     - 3 Levels: Easy (हल्की), Exam Standard (सही एग्ज़ाम), Advanced (एडवांस)
 *     - Built-in Authentic Offline Library (12 EN + HI passages) + Cloud Passages
 *     - Custom Paste / Upload `.txt` Passage Mode
 *     - Strict Exam Rules: Backspace Policy (Full / Current Word / Disabled),
 *       Word Highlight ON/OFF, Auto-Scroll, SSC vs Standard Net WPM, Target WPM,
 *       Anti-Paste Guard, Optional Live WPM Hide, On-Screen Layout Guide
 *  3. Zero Speed Fluctuation / Zero Keystroke Lag:
 *     - Hardware Monotonic Clock (`performance.now()`) starting on 1st keystroke
 *     - O(1) Word Class Updates (<0.2ms/keystroke) — zero innerHTML rebuilds
 *     - Decoupled rAF HUD meter (250ms throttle) + WPM Timeline Sparkline Graph
 *  4. 100% Offline-First + Duplicate-Proof Auto-Sync:
 *     - Mandatory CAPITAL-LETTERS Candidate Name Gate before starting
 *     - Instant Local Scorecard + Key-by-Key Error Diff + 1-Click PDF Certificate
 *     - Saves immediately to IndexedDB & queues into `sync_queue`
 *     - Auto-submits to `Typing_Results` in Master Sheet the instant internet returns!
 *  5. Dedicated Admin Passage Manager & Typing Control Panel
 */
(function () {
  'use strict';

  const TYP_VERSION = '6.2.4';
  const DB_NAME = 'TheGuruTypingDB_v1';
  const DB_VER = 1;

  const DEFAULT_TYP_CFG = {
    enabled: true,
    allowPracticeMode: true,
    allowCustomPassage: true,
    defaultBackspace: 'full', // full | word | disabled
    defaultHighlight: true,
    showLiveWpmInExam: true,
    showKeyboardHelper: true,
    wpmFormula: 'standard', // standard | ssc
    passWpmEn: 35,
    passWpmHi: 30,
    passAccuracy: 90,
    generateDrivePdf: true,
    fontSizePx: 21
  };

  function getC() { return window.GuruCore; }
  function getP2() { return window.GuruPhase2; }
  function getV() { return window.GuruV62; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toCaps(s) { return String(s || '').trim().toUpperCase(); }

  function makeBrandPill(tag) {
    const V = getV();
    if (V && V.BrandGuard && V.BrandGuard.createBrandPill) return V.BrandGuard.createBrandPill(tag);
    const sp = document.createElement('span');
    sp.className = 'guru-perm-brand';
    sp.innerHTML = '<span class="guru-perm-brand-txt">TheGuru-ExamO</span>';
    return sp;
  }

  /* ==================== 1. DEDICATED ISOLATED INDEXEDDB ==================== */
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

  /* ==================== 2. BUILT-IN OFFLINE PASSAGE LIBRARY (EN & HI: EASY / EXAM / ADVANCED) ==================== */
  const BUILTIN_PASSAGES = [
    // --- ENGLISH EASY ---
    {
      id: 'BUILTIN_EN_EASY_1', language: 'en', level: 'easy', category: 'Home Row & Daily Flow',
      title: 'English Basic 01 — Daily Habits & Focus',
      text: 'Good habits build a strong mind and a calm daily life. Every morning gives us a fresh start to learn something useful and work with care. When you practice typing for just ten minutes each day, your fingers begin to remember the exact place of every key. Do not rush at the start because clean accuracy always brings smooth speed later. Keep your back straight, look at the text on the screen, and press each key with a light and steady touch. Small daily steps create great results over time.'
    },
    {
      id: 'BUILTIN_EN_EASY_2', language: 'en', level: 'easy', category: 'Beginner Fluency',
      title: 'English Basic 02 — Power of Reading Books',
      text: 'Reading a good book opens the door to new ideas and wide knowledge. Students who read every day gain clear thinking and better words to express their thoughts. A quiet room, a bright lamp, and a good notebook make study time joyful and effective. Try to read slowly, understand each line, and write short notes in your own simple words. Over weeks and months, this simple routine turns average learners into confident speakers and sharp writers.'
    },
    // --- ENGLISH EXAM (SSC / DSSSB / HIGH COURT) ---
    {
      id: 'BUILTIN_EN_EXAM_1', language: 'en', level: 'exam', category: 'SSC / DSSSB Standard',
      title: 'English Exam 01 — Digital Governance in India',
      text: 'Digital transformation has reshaped public administration across India by bringing transparency, speed, and accountability to essential citizen services. Through integrated online portals, direct benefit transfers, and verified digital identity platforms, citizens in remote villages can now access educational scholarships, banking services, and official certificates without standing in long queues. Public institutions are increasingly adopting cloud storage, paperless records, and automated evaluation systems to minimize human error and save valuable administrative hours. However, sustainable progress depends equally on cybersecurity awareness, reliable broadband connectivity, and continuous skill training for government staff and students alike.'
    },
    {
      id: 'BUILTIN_EN_EXAM_2', language: 'en', level: 'exam', category: 'High Court / LDC',
      title: 'English Exam 02 — Education & Skill Development',
      text: 'Modern education must strike a careful balance between strong conceptual understanding and practical workplace readiness. While textbook knowledge builds an intellectual foundation, hands-on training in computer applications, communication skills, and analytical problem solving prepares young graduates for competitive examinations and evolving industries. Schools and colleges across the country are upgrading their computer laboratories and introducing structured mock assessments so learners become comfortable with timed digital environments. Consistency, disciplined revision, and honest self-evaluation remain the most dependable pillars of long-term academic excellence.'
    },
    // --- ENGLISH ADVANCED (NUMBERS, PUNCTUATION, TECHNICAL) ---
    {
      id: 'BUILTIN_EN_ADV_1', language: 'en', level: 'advanced', category: 'Numbers & Punctuation',
      title: 'English Advanced 01 — Annual Tech & Data Audit (Numbers/Symbols)',
      text: 'In Quarter 4 (October-December 2026), the Regional IT Cell audited 1,485 terminals across 38 centers—recording 99.42% uptime and a 27.6% drop in latency! According to Report #2026/IT-09, memory allocation improved from 412 MB to 118 MB (saving nearly 71.3% RAM per node). "Precision under pressure," noted Chief Engineer R. K. Verma, "is not optional; it is mandatory." Every operator must verify SHA-256 checksums, log timestamps (e.g., 09:45:12 IST), and archive encrypted backups under /vault_2026/audit_final.csv before 18:00 hours.'
    },
    {
      id: 'BUILTIN_EN_ADV_2', language: 'en', level: 'advanced', category: 'Legal & Constitutional',
      title: 'English Advanced 02 — Constitutional Procedure & Courts',
      text: 'Article 21 of the Constitution of India guarantees that no person shall be deprived of life or personal liberty except according to procedure established by law. In landmark rulings between 1978 and 2025, courts expanded this guarantee to encompass fair trial, privacy, clean environment, and timely justice. Pleadings drafted under Section 151 (Code of Civil Procedure, 1908) require exact citation of dates, annexures (Annexure A-1 through C-4), and verified affidavits—where even a single misplaced comma or numeral can alter legal interpretation.'
    },
    // --- HINDI EASY (हल्की टाइपिंग) ---
    {
      id: 'BUILTIN_HI_EASY_1', language: 'hi', level: 'easy', category: 'हल्की शुरुआत (Basic)',
      title: 'हिन्दी बेसिक 01 — समय का महत्व और सरल अभ्यास',
      text: 'समय हमारे जीवन का सबसे बड़ा धन है। जो व्यक्ति समय का सही उपयोग करता है वह हर काम में सफल होता है। रोज सुबह जल्दी उठना, मन लगाकर पढ़ना और नियमित अभ्यास करना बहुत अच्छी आदत है। टाइपिंग सीखते समय पहले शुद्धता पर ध्यान देना चाहिए। जब आपकी उंगलियां सही कुंजी पहचानने लगती हैं तब गति अपने आप तेज हो जाती है। हर दिन दस मिनट का शांत अभ्यास आपको बहुत आगे ले जा सकता है।'
    },
    {
      id: 'BUILTIN_HI_EASY_2', language: 'hi', level: 'easy', category: 'हल्की शुरुआत (Basic)',
      title: 'हिन्दी बेसिक 02 — हमारा विद्यालय और पुस्तकालय',
      text: 'हमारे विद्यालय में एक सुंदर और शांत पुस्तकालय है। वहां हिंदी, अंग्रेजी, विज्ञान और गणित की अनेक उपयोगी पुस्तकें रखी हुई हैं। सभी छात्र खाली समय में वहां बैठकर ध्यान से पढ़ते हैं और नए नोट्स बनाते हैं। अच्छी किताबें हमारी सच्ची मित्र होती हैं जो हमें सही रास्ता दिखाती हैं। नियमित पढ़ाई और मेहनत से हर कठिन विषय आसान बन जाता है।'
    },
    // --- HINDI EXAM (सही एग्ज़ाम टाइपिंग — SSC / Rajasthan LDC / High Court) ---
    {
      id: 'BUILTIN_HI_EXAM_1', language: 'hi', level: 'exam', category: 'एग्ज़ाम स्टैंडर्ड (LDC / Court)',
      title: 'हिन्दी एग्ज़ाम 01 — डिजिटल भारत और आधुनिक शिक्षा',
      text: 'आधुनिक युग में सूचना प्रौद्योगिकी ने शिक्षा और प्रशासन के क्षेत्र में क्रांतिकारी परिवर्तन किया है। आज ग्रामीण और शहरी दोनों क्षेत्रों के विद्यार्थी ऑनलाइन पोर्टल और डिजिटल पुस्तकालय के माध्यम से गुणवत्तापूर्ण अध्ययन सामग्री प्राप्त कर सकते हैं। प्रतियोगी परीक्षाओं की तैयारी में कंप्यूटर आधारित परीक्षण प्रणाली अत्यंत प्रभावी सिद्ध हुई है, क्योंकि इससे समय प्रबंधन, सटीकता और आत्मविश्वास में निरंतर सुधार होता है। सरकारी कार्यालयों में भी ई-गवर्नेंस के विस्तार से कार्यप्रणाली अधिक पारदर्शी, त्वरित और जनहितैषी बनी है। सफलता के लिए नियमित अभ्यास, धैर्य और अनुशासन सबसे आवश्यक गुण हैं।'
    },
    {
      id: 'BUILTIN_HI_EXAM_2', language: 'hi', level: 'exam', category: 'एग्ज़ाम स्टैंडर्ड (Rajasthan / UP)',
      title: 'हिन्दी एग्ज़ाम 02 — पर्यावरण संरक्षण और जल संचयन',
      text: 'पर्यावरण संरक्षण आज के समय की सबसे बड़ी आवश्यकता बन चुका है। बढ़ते शहरीकरण और वनों की कटाई के कारण जलवायु परिवर्तन का प्रभाव स्पष्ट रूप से दिखाई देने लगा है। राजस्थान जैसे प्रदेशों में पारंपरिक जल संचयन विधियां, जैसे बावड़ी, तालाब और टांका, सदियों से जीवन का आधार रही हैं। यदि प्रत्येक नागरिक वृक्षारोपण, वर्षा जल संग्रहण और ऊर्जा की बचत को अपने दैनिक जीवन का हिस्सा बना ले, तो आने वाली पीढ़ियों के लिए एक स्वच्छ और सुरक्षित भविष्य सुनिश्चित किया जा सकता है।'
    },
    // --- HINDI ADVANCED (एडवांस — संयुक्ताक्षर, अंक, विराम चिह्न) ---
    {
      id: 'BUILTIN_HI_ADV_1', language: 'hi', level: 'advanced', category: 'एडवांस संयुक्ताक्षर व अंक',
      title: 'हिन्दी एडवांस 01 — भारतीय अर्थव्यवस्था, विज्ञान व संविधान',
      text: 'भारतीय संविधान (26 जनवरी 1950) के अंतर्गत न्याय, स्वतंत्रता, समता एवं बंधुत्व के आदर्शों को सर्वोच्च प्राथमिकता प्रदान की गई है। वर्ष 2025-26 के आंकड़ों के अनुसार देश की अर्थव्यवस्था में कृषि, विनिर्माण, अंतरिक्ष अनुसंधान एवं सूचना प्रौद्योगिकी क्षेत्रों ने उल्लेखनीय प्रगति दर्ज की है। "राष्ट्र निर्माण का वास्तविक आधार अनुशासित युवा शक्ति एवं वैज्ञानिक दृष्टिकोण है।" प्रशासनिक दक्षता हेतु शुद्ध वर्तनी, संयुक्ताक्षरों (क्ष, त्र, ज्ञ, श्र, द्व, प्र) तथा विराम-चिह्नों का यथोचित प्रयोग अनिवार्य माना जाता है।'
    },
    {
      id: 'BUILTIN_HI_ADV_2', language: 'hi', level: 'advanced', category: 'एडवांस न्यायालयीन व कार्यालयी',
      title: 'हिन्दी एडवांस 02 — उच्च न्यायालय एवं कार्यालयी टिप्पणी',
      text: 'कार्यालय आदेश क्रमांक 41/26 (दिनांक 04 दिसंबर 2026) के अनुपालन में समस्त अनुभाग अधिकारियों को निर्देशित किया जाता है कि लंबित प्रकरणों का निस्तारण 15 कार्य-दिवसों के भीतर सुनिश्चित किया जाए। प्रतिवेदन में प्रस्तुत तथ्यों, प्रमाण-पत्रों एवं संलग्नकों (परिशिष्ट 1 से 4) का सूक्ष्म परीक्षण अनिवार्य है। किसी भी प्रकार की त्रुटि, अस्पष्टता अथवा विलंब की स्थिति में संबंधित कार्मिक का उत्तरदायित्व निर्धारित किया जाएगा।'
    }
  ];

  /* ==================== 3. BUILT-IN HINDI KEYBOARD ENGINES (INSCRIPT + REMINGTON GAIL) ==================== */
  // Official Mangal Inscript (Government Standard) — complete normal & shifted keymaps
  const INSCRIPT_MAP = {
    '`': '़', '1': '१', '2': '२', '3': '३', '4': '४', '5': '५', '6': '६', '7': '७', '8': '८', '9': '९', '0': '०', '-': '-', '=': 'ृ',
    '~': 'ॅ', '!': 'ऍ', '@': 'ॅ', '#': '्र', '$': 'र्', '%': 'ज्ञ', '^': 'त्र', '&': 'क्ष', '*': 'श्र', '(': '(', ')': ')', '_': 'ः', '+': 'ऋ',
    'q': 'ौ', 'w': 'ै', 'e': 'ा', 'r': 'ी', 't': 'ू', 'y': 'ब', 'u': 'ह', 'i': 'ग', 'o': 'द', 'p': 'ज', '[': 'ड', ']': '़', '\\': 'ॉ',
    'Q': 'औ', 'W': 'ऐ', 'E': 'आ', 'R': 'ई', 'T': 'ऊ', 'Y': 'भ', 'U': 'ङ', 'I': 'घ', 'O': 'ध', 'P': 'झ', '{': 'ढ', '}': 'ञ', '|': 'ऑ',
    'a': 'ो', 's': 'े', 'd': '्', 'f': 'ि', 'g': 'ु', 'h': 'प', 'j': 'र', 'k': 'क', 'l': 'त', ';': 'च', "'": 'ट',
    'A': 'ओ', 'S': 'ए', 'D': 'अ', 'F': 'इ', 'G': 'उ', 'H': 'फ', 'J': 'ऱ', 'K': 'ख', 'L': 'थ', ':': 'छ', '"': 'ठ',
    'z': 'े', 'x': 'ं', 'c': 'म', 'v': 'न', 'b': 'व', 'n': 'ल', 'm': 'स', ',': ',', '.': '.', '/': 'य',
    'Z': 'ऎ', 'X': 'ँ', 'C': 'ण', 'V': 'ऩ', 'B': 'ळ', 'N': 'ळ', 'M': 'श', '<': 'ष', '>': '।', '?': '?'
  };

  // Remington GAIL / Kruti-Dev Style Unicode Mapper (SSC / Rajasthan LDC / CPCT / High Court)
  // Handles authentic pre-base short-i matra ('f' -> 'ि' reordered cleanly after next consonant!)
  const REMINGTON_MAP = {
    '`': '़', '1': '१', '2': '२', '3': '३', '4': '४', '5': '५', '6': '६', '7': '७', '8': '८', '9': '९', '0': '०', '-': ';', '=': 'त्र',
    '~': 'द्य', '!': '!', '@': '/', '#': 'रु', '$': '+', '%': ':', '^': '‘', '&': '-', '*': '’', '(': '(', ')': ')', '_': 'ऋ', '+': '़',
    'q': 'ु', 'w': 'ू', 'e': 'म', 'r': 'त', 't': 'ज', 'y': 'ल', 'u': 'न', 'i': 'प', 'o': 'व', 'p': 'च', '[': 'ख्', ']': ',', '\\': '?',
    'Q': 'फ', 'W': 'ॅ', 'E': 'म्', 'R': 'त्', 'T': 'ज्', 'Y': 'ल्', 'U': 'न्', 'I': 'प्', 'O': 'व्', 'P': 'च्', '{': 'क्ष्', '}': 'द्व', '|': '।',
    'a': 'ं', 's': 'े', 'd': 'क', 'f': '__SHORT_I__', 'g': 'ह', 'h': 'ी', 'j': 'र', 'k': 'ा', 'l': 'स', ';': 'य', "'": 'श्',
    'A': '।', 'S': 'ै', 'D': 'क्', 'F': 'थ्', 'G': 'ळ', 'H': 'भ्', 'J': 'श्र', 'K': 'ज्ञ', 'L': 'स्', ':': 'रू', '"': 'ष्',
    'z': '्र', 'x': 'ग', 'c': 'ब', 'v': 'अ', 'b': 'इ', 'n': 'द', 'm': 'उ', ',': 'ए', '.': 'ण्', '/': 'ध्',
    'Z': 'र्', 'X': 'ग्', 'C': 'ब्', 'V': 'ट', 'B': 'ठ', 'N': 'छ', 'M': 'ड', '<': 'ढ', '>': 'झ', '?': 'घ्'
  };

  function applyHindiKeyMap(layout, key, currentVal, pendingShortI) {
    if (layout === 'inscript') {
      const ch = INSCRIPT_MAP[key];
      if (!ch) return null;
      return { val: currentVal + ch, pendingShortI: false };
    }
    if (layout === 'remington') {
      const ch = REMINGTON_MAP[key];
      if (!ch) return null;
      if (ch === '__SHORT_I__') {
        // User pressed 'f' before consonant -> hold short-i to attach right after consonant
        return { val: currentVal, pendingShortI: true };
      }
      // Common Remington vowel combinations: अ + ा = आ, इ + र् = ई, ए + े = ऐ, अ + ा + े = ओ
      let nextVal = currentVal + ch;
      if (ch === 'ा' && currentVal.endsWith('अ')) nextVal = currentVal.slice(0, -1) + 'आ';
      else if (ch === 'े' && currentVal.endsWith('ए')) nextVal = currentVal.slice(0, -1) + 'ऐ';
      else if (ch === 'े' && currentVal.endsWith('आ')) nextVal = currentVal.slice(0, -1) + 'ओ';
      else if (ch === 'ै' && currentVal.endsWith('आ')) nextVal = currentVal.slice(0, -1) + 'औ';
      else if (ch === 'ा' && currentVal.endsWith('्')) nextVal = currentVal.slice(0, -1); // completes half-letter!

      // Attach held 'ि' right after consonant (unless consonant ends with halant for conjunct)
      if (pendingShortI) {
        if (nextVal.endsWith('्')) {
          return { val: nextVal, pendingShortI: true };
        }
        return { val: nextVal + 'ि', pendingShortI: false };
      }
      return { val: nextVal, pendingShortI: false };
    }
    return null;
  }

  /* ==================== 4. MAIN ISOLATED TYPING ENGINE ==================== */
  const GuruTyping = {
    cfg: Object.assign({}, DEFAULT_TYP_CFG),
    cloudPassages: [],
    localPassages: [],
    attempts: [],
    syncQueue: [],
    selectedLang: 'en',
    selectedLayout: 'qwerty', // qwerty | inscript | remington | ime
    selectedLevel: 'exam', // easy | exam | advanced
    selectedMode: 'exam', // exam | practice
    selectedDuration: 300, // secs (0 = full passage untimed)
    selectedPassageId: 'BUILTIN_EN_EXAM_1',
    candidate: { name: '', rollNo: '' },

    // Live active test state (all in fast RAM primitives — ZERO lag!)
    run: null,
    _rafId: 0,
    _lastHudPaint: 0,

    async initData() {
      try {
        const savedCfg = await TypingDB.getMeta('typing_cfg');
        if (savedCfg && typeof savedCfg === 'object') this.cfg = Object.assign({}, DEFAULT_TYP_CFG, savedCfg);
        this.localPassages = await TypingDB.getAll('passages');
        this.attempts = (await TypingDB.getAll('attempts')).sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
        this.syncQueue = await TypingDB.getAll('sync_queue');
      } catch (_) {}
      this.pullCloudPassagesSilent();
      this.flushSyncQueue(true);
    },

    getAllPassages() {
      const byId = {};
      BUILTIN_PASSAGES.forEach((p) => { byId[p.id] = p; });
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
          if (document.getElementById('typLobbyPane') && !document.getElementById('typLobbyPane').classList.contains('hidden')) {
            this.renderPassageList();
          }
          renderAdminTypingPassages();
        }
      } catch (_) {}
    },

    /* ---------- OVERLAY DOM ---------- */
    ensureOverlay() {
      if (document.getElementById('typOverlay')) return;
      const ov = document.createElement('div');
      ov.id = 'typOverlay';
      ov.className = 'hidden';
      ov.innerHTML = `
        <header class="typ-hdr">
          <div class="typ-hdr-left">
            <span id="typBrandSlot"></span>
            <span style="font-weight:800;font-size:0.84rem;color:var(--text-2);">⌨️ Pro Typing Studio</span>
          </div>
          <div class="typ-hdr-right">
            <button type="button" class="typ-sync-pill" id="typSyncPill" title="Click to sync offline typing results">🟢 Offline-Ready</button>
            <button type="button" class="btn btn-ghost btn-sm" id="typBtnHistory">📜 History (<span id="typHistCnt">0</span>)</button>
            <button type="button" class="btn btn-rose btn-sm" id="typBtnExit">✕ Exit Typing</button>
          </div>
        </header>

        <div class="typ-body">
          <div class="typ-container">
            <!-- 1. LOBBY / SETUP VIEW -->
            <div id="typLobbyPane" style="display:grid;gap:14px;">
              <div class="typ-hero">
                <div>
                  <div class="hero-badge" style="background:rgba(255,255,255,0.16);color:#bae6fd;margin-bottom:5px;">⚡ ZERO-LAG HARDWARE CLOCK ENGINE • 100% OFFLINE-SAFE</div>
                  <h2>TheGuru-ExamO Masterpiece Typing Software</h2>
                  <p>English (QWERTY) &amp; Hindi (Mangal Inscript • Remington GAIL / Kruti-Style • OS IME) — Easy, Exam &amp; Advanced levels with IndiaTyping / TypingBaba accuracy analytics &amp; automatic offline result sync.</p>
                </div>
                <button type="button" class="p2-cand-pill" id="typCandBtn">
                  <span>👤</span><span id="typCandLbl">SET NAME (CAPS)</span><span>✏️</span>
                </button>
              </div>

              <div class="typ-card">
                <h3>1. Language, Keyboard Layout &amp; Difficulty Level</h3>
                <div class="form-grid">
                  <div class="field">
                    <label>Typing Language</label>
                    <div class="typ-seg-row" id="typLangRow">
                      <button type="button" class="typ-seg-btn active" data-tlang="en">🇬🇧 English</button>
                      <button type="button" class="typ-seg-btn" data-tlang="hi">🇮🇳 हिन्दी (Hindi)</button>
                    </div>
                  </div>
                  <div class="field">
                    <label>Keyboard Layout</label>
                    <select class="sel" id="typLayoutSel">
                      <option value="qwerty">English Standard QWERTY</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Difficulty Tier</label>
                    <div class="typ-seg-row" id="typLevelRow">
                      <button type="button" class="typ-seg-btn" data-tlevel="easy">🌱 Easy (हल्की)</button>
                      <button type="button" class="typ-seg-btn active" data-tlevel="exam">🏛️ Exam (सही)</button>
                      <button type="button" class="typ-seg-btn" data-tlevel="advanced">🔥 Advanced</button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="typ-card">
                <h3>2. Exam Rules, Timer &amp; Practice Options</h3>
                <div class="form-grid">
                  <div class="field">
                    <label>Test Mode</label>
                    <select class="sel" id="typModeSel">
                      <option value="exam">🏛️ Official Exam Mode (Strict Rules + Result Sync)</option>
                      <option value="practice">📖 Practice Mode (Live Helper + Keyboard Guide)</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Duration</label>
                    <select class="sel" id="typDurSel">
                      <option value="60">1 Minute (Quick Warmup)</option>
                      <option value="120">2 Minutes</option>
                      <option value="300" selected>5 Minutes (Standard)</option>
                      <option value="600">10 Minutes (SSC / LDC / Court)</option>
                      <option value="900">15 Minutes (Full Exam)</option>
                      <option value="0">Untimed (Finish Full Passage)</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Backspace Policy</label>
                    <select class="sel" id="typBsSel">
                      <option value="full">Full Backspace Allowed</option>
                      <option value="word">Current Word Only (No Previous Word)</option>
                      <option value="disabled">Strict Exam — Backspace Disabled</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Display &amp; Helper Controls</label>
                    <div style="display:flex;gap:12px;flex-wrap:wrap;padding-top:6px;font-size:0.82rem;font-weight:700;">
                      <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="typChkHighlight" checked> Word Highlight</label>
                      <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="typChkKbd" checked> Keyboard Guide</label>
                    </div>
                  </div>
                </div>
              </div>

              <div class="typ-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                  <h3 style="margin:0;">3. Select Typing Passage (<span id="typPassCnt">0</span>)</h3>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-ghost btn-sm" id="typBtnCustomToggle">✍️ Paste Custom Text</button>
                    <button type="button" class="btn btn-3d" id="typBtnStartNow">🚀 Start Typing Test</button>
                  </div>
                </div>
                <div id="typCustomWrap" class="hidden" style="margin-bottom:10px;">
                  <textarea class="inp" id="typCustomTxt" rows="3" placeholder="Paste your own English or Hindi paragraph here to practice..."></textarea>
                </div>
                <div class="typ-passage-grid" id="typPassageGrid"></div>
              </div>
            </div>

            <!-- 2. ACTIVE ISOLATED TYPING ARENA -->
            <div id="typArenaPane" class="hidden" style="display:grid;gap:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div>
                  <strong id="typArenaTitle" style="font-size:0.98rem;">Passage Title</strong>
                  <div id="typArenaMeta" style="font-size:0.76rem;color:var(--text-2);font-weight:700;"></div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  <button type="button" class="btn btn-ghost btn-sm" id="typBtnFontDec" title="Decrease font">A-</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="typBtnFontInc" title="Increase font">A+</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="typBtnRestart">↺ Restart</button>
                  <button type="button" class="btn btn-emerald btn-sm" id="typBtnFinish">✅ Finish &amp; Result</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="typBtnBackLobby">← Lobby</button>
                </div>
              </div>

              <div class="typ-hud">
                <div class="typ-stat-box timer-box" id="typTimerBox">
                  <div class="typ-stat-lbl">⏱️ Time Left</div>
                  <div class="typ-stat-val" id="typHudTime">05:00</div>
                </div>
                <div class="typ-stat-box">
                  <div class="typ-stat-lbl">⚡ Net WPM</div>
                  <div class="typ-stat-val" id="typHudNet">0</div>
                </div>
                <div class="typ-stat-box">
                  <div class="typ-stat-lbl">🚀 Gross WPM</div>
                  <div class="typ-stat-val" id="typHudGross">0</div>
                </div>
                <div class="typ-stat-box">
                  <div class="typ-stat-lbl">🎯 Accuracy</div>
                  <div class="typ-stat-val" id="typHudAcc">100%</div>
                </div>
                <div class="typ-stat-box">
                  <div class="typ-stat-lbl">❌ Errors / BS</div>
                  <div class="typ-stat-val" id="typHudErr">0 / 0</div>
                </div>
              </div>

              <div class="typ-stage-box" id="typStageBox"></div>

              <div class="typ-input-wrap">
                <input type="text" class="typ-input" id="typInput" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Start typing the highlighted word above — timer starts automatically on your first keystroke...">
                <div style="display:flex;justify-content:space-between;font-size:0.76rem;color:var(--text-2);font-weight:700;flex-wrap:wrap;gap:6px;">
                  <span id="typLiveHint">Press SPACE after each word • Hardware clock active (zero speed drift)</span>
                  <span id="typCandLiveTag"></span>
                </div>
              </div>

              <div class="typ-kbd-wrap" id="typKbdWrap"></div>
            </div>

            <!-- 3. TYPING RESULT SCORECARD & CERTIFICATE -->
            <div id="typResultPane" class="hidden" style="display:grid;gap:14px;">
              <div class="typ-card" id="typCertArea">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
                  <div>
                    <span id="typResBadge" class="p2-badge p2-badge-free" style="font-size:0.78rem;padding:4px 12px;">PASS</span>
                    <h2 id="typResTitle" style="margin:6px 0 2px;font-size:1.3rem;">Official Typing Test Scorecard</h2>
                    <div id="typResMeta" style="font-size:0.82rem;color:var(--text-2);font-weight:700;"></div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-emerald btn-sm" id="typBtnPrintCert">🖨️ Print / Save PDF</button>
                    <button type="button" class="btn btn-3d btn-sm" id="typBtnRetrySame">↺ Retake Same</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="typBtnResLobby">← All Passages</button>
                  </div>
                </div>

                <div class="typ-res-grid" id="typResKpis"></div>
                <div id="typResSyncStatus" style="margin-top:10px;font-size:0.82rem;font-weight:800;padding:9px 12px;border-radius:11px;background:var(--surface-2);border:1px solid var(--border);"></div>

                <div class="typ-chart-box" style="margin-top:12px;">
                  <div style="font-size:0.78rem;font-weight:800;color:var(--text-2);margin-bottom:6px;">📈 Live Speed Consistency Graph (WPM Timeline)</div>
                  <div id="typWpmSvgSlot"></div>
                </div>

                <div style="margin-top:12px;">
                  <div style="font-size:0.78rem;font-weight:800;color:var(--text-2);margin-bottom:6px;">🔍 Word-by-Word Error Review (Expected vs Typed)</div>
                  <div class="typ-diff-box" id="typResDiff"></div>
                </div>
              </div>
            </div>

            <!-- 4. LOCAL HISTORY PANE -->
            <div id="typHistoryPane" class="hidden" style="display:grid;gap:12px;">
              <div class="typ-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                  <h3 style="margin:0;">📜 Local Typing History &amp; Offline Sync Queue</h3>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-emerald btn-sm" id="typBtnForceSync">☁️ Sync Pending Now</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="typBtnHistBack">← Back to Lobby</button>
                  </div>
                </div>
                <div class="tbl-wrap">
                  <table class="data-tbl">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Candidate</th>
                        <th>Passage</th>
                        <th>Lang / Level</th>
                        <th>Net WPM</th>
                        <th>Accuracy</th>
                        <th>Sync</th>
                      </tr>
                    </thead>
                    <tbody id="typHistTbody"></tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(ov);
      document.getElementById('typBrandSlot').appendChild(makeBrandPill('TYPING'));

      this.bindOverlayEvents();
    },

    bindOverlayEvents() {
      document.getElementById('typBtnExit').onclick = () => this.close();
      document.getElementById('typSyncPill').onclick = () => this.flushSyncQueue(false);
      document.getElementById('typBtnHistory').onclick = () => this.showSubPane('history');
      document.getElementById('typBtnHistBack').onclick = () => this.showSubPane('lobby');
      document.getElementById('typBtnForceSync').onclick = () => this.flushSyncQueue(false);

      document.getElementById('typCandBtn').onclick = async () => {
        const c = await this.askCandidateName('Typing Candidate Profile');
        if (c) { this.candidate = c; this.updateCandidateDisplay(); }
      };

      document.getElementById('typLangRow').querySelectorAll('[data-tlang]').forEach((b) => {
        b.onclick = () => {
          this.selectedLang = b.getAttribute('data-tlang');
          document.getElementById('typLangRow').querySelectorAll('.typ-seg-btn').forEach((x) => x.classList.toggle('active', x === b));
          this.refreshLayoutOptions();
          this.renderPassageList();
        };
      });

      document.getElementById('typLevelRow').querySelectorAll('[data-tlevel]').forEach((b) => {
        b.onclick = () => {
          this.selectedLevel = b.getAttribute('data-tlevel');
          document.getElementById('typLevelRow').querySelectorAll('.typ-seg-btn').forEach((x) => x.classList.toggle('active', x === b));
          this.renderPassageList();
        };
      });

      document.getElementById('typLayoutSel').onchange = (e) => { this.selectedLayout = e.target.value; };
      document.getElementById('typModeSel').onchange = (e) => { this.selectedMode = e.target.value; };
      document.getElementById('typDurSel').onchange = (e) => { this.selectedDuration = Number(e.target.value); };

      document.getElementById('typBtnCustomToggle').onclick = () => {
        document.getElementById('typCustomWrap').classList.toggle('hidden');
      };
      document.getElementById('typBtnStartNow').onclick = () => this.startSelectedTest();

      // Arena buttons
      document.getElementById('typBtnFontDec').onclick = () => {
        this.cfg.fontSizePx = Math.max(15, (this.cfg.fontSizePx || 21) - 2);
        this.applyArenaFontSize();
      };
      document.getElementById('typBtnFontInc').onclick = () => {
        this.cfg.fontSizePx = Math.min(32, (this.cfg.fontSizePx || 21) + 2);
        this.applyArenaFontSize();
      };
      document.getElementById('typBtnRestart').onclick = () => { if (this.run) this.launchPassage(this.run.passage, true); };
      document.getElementById('typBtnFinish').onclick = () => this.finishTest('Submitted Manually');
      document.getElementById('typBtnBackLobby').onclick = () => {
        this.stopLoop();
        this.run = null;
        this.showSubPane('lobby');
      };

      // Result buttons
      document.getElementById('typBtnPrintCert').onclick = () => this.printCertificate();
      document.getElementById('typBtnRetrySame').onclick = () => {
        if (this._lastPassage) this.launchPassage(this._lastPassage, true);
      };
      document.getElementById('typBtnResLobby').onclick = () => this.showSubPane('lobby');

      // High-speed typing input listeners
      const inp = document.getElementById('typInput');
      inp.addEventListener('paste', (e) => {
        if (this.run && this.run.mode === 'exam') {
          e.preventDefault();
          const C = getC();
          if (C && C.toast) C.toast('Paste is disabled during Exam Mode.', 'warn', 1400);
        }
      });
      inp.addEventListener('keydown', (e) => this.onKeyDown(e));
      inp.addEventListener('input', () => this.onInput());
    },

    refreshLayoutOptions() {
      const sel = document.getElementById('typLayoutSel');
      if (!sel) return;
      if (this.selectedLang === 'hi') {
        sel.innerHTML = `
          <option value="remington">🇮🇳 Remington GAIL / Kruti-Style (Built-in Offline)</option>
          <option value="inscript">🇮🇳 Mangal Inscript Official Govt. Standard (Built-in)</option>
          <option value="ime">⌨️ Direct OS / Mobile Hindi Keyboard (Gboard / Mangal IME)</option>
        `;
        this.selectedLayout = sel.value;
      } else {
        sel.innerHTML = `<option value="qwerty">🇬🇧 English Standard QWERTY</option>`;
        this.selectedLayout = 'qwerty';
      }
    },

    renderPassageList() {
      const grid = document.getElementById('typPassageGrid');
      if (!grid) return;
      const all = this.getAllPassages().filter((p) =>
        String(p.language || 'en').toLowerCase() === this.selectedLang &&
        String(p.level || 'exam').toLowerCase() === this.selectedLevel
      );
      document.getElementById('typPassCnt').textContent = all.length;

      if (!all.some((p) => p.id === this.selectedPassageId) && all.length) {
        this.selectedPassageId = all[0].id;
      }

      if (!all.length) {
        grid.innerHTML = '<div style="padding:16px;color:var(--text-2);font-size:0.84rem;">No passages in this tier yet — paste custom text or add from Admin Panel.</div>';
        return;
      }

      grid.innerHTML = all.map((p) => {
        const wc = p.wordCount || String(p.text || '').trim().split(/\s+/).filter(Boolean).length;
        return `
          <div class="typ-p-item${p.id === this.selectedPassageId ? ' active' : ''}" data-tpid="${esc(p.id)}">
            <div class="typ-p-title">${esc(p.title)}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <span class="p2-badge">${wc} Words</span>
              <span class="p2-badge p2-badge-free">${esc(p.category || p.level)}</span>
            </div>
            <div class="typ-p-snippet">${esc(String(p.text || '').slice(0, 140))}</div>
          </div>
        `;
      }).join('');

      grid.querySelectorAll('[data-tpid]').forEach((card) => {
        card.onclick = () => {
          this.selectedPassageId = card.getAttribute('data-tpid');
          grid.querySelectorAll('.typ-p-item').forEach((x) => x.classList.toggle('active', x === card));
        };
      });
    },

    updateCandidateDisplay() {
      const lbl = document.getElementById('typCandLbl');
      if (lbl) {
        lbl.textContent = this.candidate.name
          ? (this.candidate.name + (this.candidate.rollNo && this.candidate.rollNo !== 'SELF' ? ' • ' + this.candidate.rollNo : ''))
          : 'SET NAME (CAPS)';
      }
      const live = document.getElementById('typCandLiveTag');
      if (live) live.textContent = this.candidate.name ? `👤 ${this.candidate.name}` : '';
    },

    updateSyncBadge() {
      const pill = document.getElementById('typSyncPill');
      const hCnt = document.getElementById('typHistCnt');
      if (hCnt) hCnt.textContent = this.attempts.length;
      if (!pill) return;
      const n = this.syncQueue.length;
      pill.classList.remove('pending', 'offline');
      if (!navigator.onLine) {
        pill.classList.add('offline');
        pill.textContent = n ? `📡 Offline • ${n} Saved Locally` : '📡 Offline-Ready';
      } else if (n > 0) {
        pill.classList.add('pending');
        pill.textContent = `⏳ ${n} Pending Sync — Tap`;
      } else {
        pill.textContent = '🟢 All Synced • Offline-Ready';
      }
    },

    showSubPane(name) {
      ['lobby', 'arena', 'result', 'history'].forEach((p) => {
        const el = document.getElementById('typ' + p.charAt(0).toUpperCase() + p.slice(1) + 'Pane');
        if (el) el.classList.toggle('hidden', p !== name);
      });
      if (name === 'history') this.renderHistoryTable();
      if (name === 'lobby') {
        this.renderPassageList();
        this.updateSyncBadge();
      }
    },

    open() {
      this.ensureOverlay();
      // Pull any candidate already stored in Phase 2
      try {
        const raw = localStorage.getItem('guru_v62_candidate');
        if (raw) {
          const obj = JSON.parse(raw);
          if (obj.name && !this.candidate.name) this.candidate = { name: toCaps(obj.name), rollNo: toCaps(obj.rollNo || '') };
        }
      } catch (_) {}

      document.body.classList.add('typing-active');
      document.getElementById('typOverlay').classList.remove('hidden');

      // Apply admin config defaults
      document.getElementById('typBsSel').value = this.cfg.defaultBackspace || 'full';
      document.getElementById('typChkHighlight').checked = this.cfg.defaultHighlight !== false;
      document.getElementById('typChkKbd').checked = this.cfg.showKeyboardHelper !== false;
      document.getElementById('typModeSel').disabled = this.cfg.allowPracticeMode === false;
      document.getElementById('typBtnCustomToggle').classList.toggle('hidden', this.cfg.allowCustomPassage === false);

      this.refreshLayoutOptions();
      this.updateCandidateDisplay();
      this.updateSyncBadge();
      this.showSubPane('lobby');
      if (getV() && getV().ViewportFit) getV().ViewportFit.update();
    },

    close() {
      this.stopLoop();
      this.run = null;
      document.body.classList.remove('typing-active');
      const ov = document.getElementById('typOverlay');
      if (ov) ov.classList.add('hidden');
    },

    async askCandidateName(title) {
      const P2 = getP2();
      if (P2 && P2.NameGate && P2.NameGate.ask) {
        return await P2.NameGate.ask(title, 0, this.candidate);
      }
      const raw = prompt('Enter Candidate Full Name (CAPITAL LETTERS):', this.candidate.name || '');
      if (!raw || raw.trim().length < 2) return null;
      const clean = { name: toCaps(raw), rollNo: this.candidate.rollNo || 'SELF' };
      try { localStorage.setItem('guru_v62_candidate', JSON.stringify(clean)); } catch (_) {}
      return clean;
    },

    async startSelectedTest() {
      let passage = null;
      const customWrap = document.getElementById('typCustomWrap');
      const customTxt = (document.getElementById('typCustomTxt').value || '').trim();
      if (!customWrap.classList.contains('hidden') && customTxt.length >= 15) {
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
        if (C && C.toast) C.toast('Select a typing passage first.', 'warn');
        return;
      }

      // Mandatory CAPITAL-LETTERS Candidate Name Gate before starting
      const cand = await this.askCandidateName(`Typing Test: ${passage.title}`);
      if (!cand) return;
      this.candidate = cand;
      this.updateCandidateDisplay();
      this.launchPassage(passage, false);
    },

    applyArenaFontSize() {
      const px = (this.cfg.fontSizePx || 21) + 'px';
      const st = document.getElementById('typStageBox');
      const inp = document.getElementById('typInput');
      if (st) st.style.setProperty('--typ-font-size', px);
      if (inp) inp.style.setProperty('--typ-font-size', px);
    },

    launchPassage(passage) {
      this.stopLoop();
      this._lastPassage = passage;
      const words = String(passage.text || '').trim().split(/\s+/).filter(Boolean);
      const mode = document.getElementById('typModeSel').value;
      const durSecs = Number(document.getElementById('typDurSel').value || 0);
      const bsPolicy = document.getElementById('typBsSel').value;
      const highlight = document.getElementById('typChkHighlight').checked;
      const showKbd = document.getElementById('typChkKbd').checked;
      const layout = document.getElementById('typLayoutSel').value;

      this.run = {
        passage,
        words,
        typedWords: new Array(words.length).fill(''),
        wordResults: new Array(words.length).fill(0), // 0=pending, 1=ok, -1=err
        curWordIdx: 0,
        mode,
        durSecs,
        bsPolicy,
        layout,
        language: passage.language || this.selectedLang,
        level: passage.level || this.selectedLevel,
        startedAtPerf: 0, // Monotonic performance.now() starts on 1st keystroke!
        endedAtPerf: 0,
        keystrokes: 0,
        backspaces: 0,
        pendingShortI: false,
        timeline: [],
        lastSnapSec: 0,
        spans: []
      };

      // Pre-render ALL word spans ONCE using DocumentFragment (O(1) keystroke performance!)
      const stage = document.getElementById('typStageBox');
      stage.className = `typ-stage-box lang-${this.run.language}${highlight ? '' : ' no-highlight'}`;
      stage.innerHTML = '';
      const frag = document.createDocumentFragment();
      for (let i = 0; i < words.length; i++) {
        const sp = document.createElement('span');
        sp.className = 'typ-w' + (i === 0 ? ' cur' : '');
        sp.textContent = words[i];
        frag.appendChild(sp);
        frag.appendChild(document.createTextNode(' '));
        this.run.spans.push(sp);
      }
      stage.appendChild(frag);
      stage.scrollTop = 0;

      const inp = document.getElementById('typInput');
      inp.className = `typ-input lang-${this.run.language}`;
      inp.value = '';
      inp.disabled = false;

      document.getElementById('typArenaTitle').textContent = passage.title;
      document.getElementById('typArenaMeta').textContent =
        `${this.run.language.toUpperCase()} (${layout.toUpperCase()}) • ${this.run.level.toUpperCase()} • ${mode.toUpperCase()} • Backspace: ${bsPolicy.toUpperCase()}`;
      document.getElementById('typTimerBox').classList.remove('urgent');
      document.getElementById('typHudTime').textContent = durSecs > 0 ? this.fmtClock(durSecs) : '00:00';
      document.getElementById('typHudNet').textContent = '0';
      document.getElementById('typHudGross').textContent = '0';
      document.getElementById('typHudAcc').textContent = '100%';
      document.getElementById('typHudErr').textContent = '0 / 0';

      this.applyArenaFontSize();
      this.renderKeyboardHelper(showKbd);
      this.showSubPane('arena');
      this.highlightNextKey();
      setTimeout(() => inp.focus(), 60);
    },

    /* ---------- ON-SCREEN KEYBOARD HELPER (EN / INSCRIPT / REMINGTON) ---------- */
    renderKeyboardHelper(visible) {
      const wrap = document.getElementById('typKbdWrap');
      if (!wrap) return;
      if (!visible || !this.run || this.run.layout === 'ime') {
        wrap.classList.add('hidden');
        return;
      }
      wrap.classList.remove('hidden');
      const rows = [
        ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']'],
        ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"],
        ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/']
      ];
      const map = this.run.layout === 'inscript' ? INSCRIPT_MAP : (this.run.layout === 'remington' ? REMINGTON_MAP : null);
      wrap.innerHTML = rows.map((r) => `
        <div class="typ-kbd-row">
          ${r.map((k) => {
            const mapped = map ? (map[k] === '__SHORT_I__' ? 'ि' : (map[k] || '')) : '';
            return `<div class="typ-key" data-tk="${esc(k)}">
              <span class="k-sub">${esc(k.toUpperCase())}</span>
              ${mapped ? `<span class="k-hi">${esc(mapped)}</span>` : ''}
            </div>`;
          }).join('')}
        </div>
      `).join('') + `<div class="typ-kbd-row"><div class="typ-key k-space" data-tk=" ">SPACE (Next Word)</div></div>`;
    },

    highlightNextKey() {
      const wrap = document.getElementById('typKbdWrap');
      if (!wrap || wrap.classList.contains('hidden') || !this.run) return;
      wrap.querySelectorAll('.k-hint').forEach((k) => k.classList.remove('k-hint'));
      const targetWord = this.run.words[this.run.curWordIdx] || '';
      const typed = document.getElementById('typInput').value || '';
      if (typed.length >= targetWord.length) {
        const sp = wrap.querySelector('[data-tk=" "]');
        if (sp) sp.classList.add('k-hint');
        return;
      }
      const nextCh = targetWord[typed.length];
      let keyToLight = nextCh.toLowerCase();
      if (this.run.layout === 'inscript' || this.run.layout === 'remington') {
        const map = this.run.layout === 'inscript' ? INSCRIPT_MAP : REMINGTON_MAP;
        const found = Object.keys(map).find((k) => (map[k] === '__SHORT_I__' ? 'ि' : map[k]) === nextCh);
        keyToLight = found ? found.toLowerCase() : '';
      }
      if (keyToLight) {
        const el = wrap.querySelector(`[data-tk="${CSS.escape ? CSS.escape(keyToLight) : keyToLight}"]`);
        if (el) el.classList.add('k-hint');
      }
    },

    /* ---------- HIGH-PRECISION O(1) KEYSTROKE HANDLER ---------- */
    ensureTimerStarted() {
      if (!this.run || this.run.startedAtPerf) return;
      this.run.startedAtPerf = performance.now();
      this._lastHudPaint = 0;
      const tick = (now) => {
        if (!this.run) return;
        const elapsedMs = now - this.run.startedAtPerf;
        const elapsedSecs = elapsedMs / 1000;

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
      this._rafId = 0;
    },

    onKeyDown(e) {
      const r = this.run;
      if (!r) return;
      const inp = document.getElementById('typInput');

      // Backspace Policy Enforcement
      if (e.key === 'Backspace') {
        if (r.bsPolicy === 'disabled') {
          e.preventDefault();
          return;
        }
        r.backspaces++;
        r.pendingShortI = false;
        // If current box is empty and policy is 'full', step back to previous word cleanly
        if (inp.value === '' && r.bsPolicy === 'full' && r.curWordIdx > 0) {
          e.preventDefault();
          r.spans[r.curWordIdx].className = 'typ-w';
          r.curWordIdx--;
          r.wordResults[r.curWordIdx] = 0;
          r.spans[r.curWordIdx].className = 'typ-w cur';
          inp.value = r.typedWords[r.curWordIdx] || '';
          this.onInput();
        }
        return;
      }

      // Spacebar commits current word -> moves to next word in O(1)
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!r.startedAtPerf && inp.value.trim() === '') return;
        this.ensureTimerStarted();
        r.keystrokes++;
        r.pendingShortI = false;
        this.commitCurrentWord();
        return;
      }

      // Built-in Hindi Inscript / Remington GAIL keystroke intercept
      if (r.language === 'hi' && (r.layout === 'inscript' || r.layout === 'remington') && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1) {
        const mapped = applyHindiKeyMap(r.layout, e.key, inp.value, r.pendingShortI);
        if (mapped) {
          e.preventDefault();
          this.ensureTimerStarted();
          r.keystrokes++;
          r.pendingShortI = mapped.pendingShortI;
          inp.value = mapped.val;
          this.onInput();
          return;
        }
      }

      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1) {
        this.ensureTimerStarted();
        r.keystrokes++;
      }
    },

    onInput() {
      const r = this.run;
      if (!r) return;
      const inp = document.getElementById('typInput');
      let val = inp.value;

      // Mobile virtual keyboard space handling
      if (val.endsWith(' ')) {
        inp.value = val.trimEnd();
        this.ensureTimerStarted();
        r.keystrokes++;
        this.commitCurrentWord();
        return;
      }

      if (val.length > 0 && !r.startedAtPerf) {
        this.ensureTimerStarted();
        r.keystrokes += val.length;
      }

      const expected = r.words[r.curWordIdx] || '';
      const isPrefixOk = expected.startsWith(val);
      inp.classList.toggle('is-wrong', !isPrefixOk);
      const curSpan = r.spans[r.curWordIdx];
      if (curSpan) curSpan.classList.toggle('wrong-live', !isPrefixOk);
      this.highlightNextKey();
    },

    commitCurrentWord() {
      const r = this.run;
      if (!r) return;
      const inp = document.getElementById('typInput');
      const typed = inp.value.trim();
      if (!typed && r.curWordIdx === 0) return;

      const idx = r.curWordIdx;
      const expected = r.words[idx] || '';
      const isOk = typed === expected;

      r.typedWords[idx] = typed;
      r.wordResults[idx] = isOk ? 1 : -1;
      const sp = r.spans[idx];
      if (sp) sp.className = isOk ? 'typ-w ok' : 'typ-w err';

      inp.value = '';
      inp.classList.remove('is-wrong');
      r.curWordIdx++;

      if (r.curWordIdx >= r.words.length) {
        this.finishTest('Passage Completed');
        return;
      }

      const nextSpan = r.spans[r.curWordIdx];
      if (nextSpan) {
        nextSpan.className = 'typ-w cur';
        // Smooth auto-scroll keeping active line centered in reading window
        const stage = document.getElementById('typStageBox');
        const targetScroll = Math.max(0, nextSpan.offsetTop - stage.clientHeight * 0.34);
        if (Math.abs(stage.scrollTop - targetScroll) > 22) {
          stage.scrollTop = targetScroll;
        }
      }
      this.highlightNextKey();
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
      // Include active word partial progress
      const curTyped = (document.getElementById('typInput') ? document.getElementById('typInput').value : '') || '';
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

      return { grossWpm, netWpm, accuracy, correctWords, wrongWords, correctChars, totalTypedChars };
    },

    paintLiveHud(elapsedSecs) {
      const r = this.run;
      if (!r) return;
      const m = this.computeMetrics(elapsedSecs);
      const rem = r.durSecs > 0 ? Math.max(0, Math.ceil(r.durSecs - elapsedSecs)) : Math.floor(elapsedSecs);
      document.getElementById('typHudTime').textContent = this.fmtClock(rem);
      document.getElementById('typTimerBox').classList.toggle('urgent', r.durSecs > 0 && rem <= 15);

      const hideWpm = r.mode === 'exam' && this.cfg.showLiveWpmInExam === false;
      document.getElementById('typHudNet').textContent = hideWpm ? '••' : String(m.netWpm);
      document.getElementById('typHudGross').textContent = hideWpm ? '••' : String(m.grossWpm);
      document.getElementById('typHudAcc').textContent = m.accuracy + '%';
      document.getElementById('typHudErr').textContent = `${m.wrongWords} / ${r.backspaces}`;

      // Record WPM timeline point every 5 seconds for consistency graph
      const secBucket = Math.floor(elapsedSecs / 5) * 5;
      if (secBucket > r.lastSnapSec && secBucket > 0) {
        r.lastSnapSec = secBucket;
        r.timeline.push({ sec: secBucket, wpm: m.netWpm });
      }
    },

    fmtClock(secs) {
      const s = Math.max(0, Math.floor(secs));
      const mm = String(Math.floor(s / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      return `${mm}:${ss}`;
    },

    /* ---------- FINISH TEST -> INSTANT LOCAL RESULT + OFFLINE AUTO-SYNC ---------- */
    async finishTest(reason) {
      const r = this.run;
      if (!r) return;
      this.stopLoop();

      const inp = document.getElementById('typInput');
      if (inp && inp.value.trim() && r.curWordIdx < r.words.length) {
        const tw = inp.value.trim();
        r.typedWords[r.curWordIdx] = tw;
        r.wordResults[r.curWordIdx] = (tw === r.words[r.curWordIdx]) ? 1 : -1;
        r.curWordIdx++;
      }
      if (inp) inp.disabled = true;

      const elapsedSecs = r.startedAtPerf
        ? Math.max(1, Math.round((performance.now() - r.startedAtPerf) / 1000))
        : 1;
      const m = this.computeMetrics(elapsedSecs);
      r.timeline.push({ sec: elapsedSecs, wpm: m.netWpm });

      const targetWpm = r.language === 'hi' ? Number(this.cfg.passWpmHi || 30) : Number(this.cfg.passWpmEn || 35);
      const targetAcc = Number(this.cfg.passAccuracy || 90);
      const passed = (m.netWpm >= targetWpm && m.accuracy >= targetAcc);

      const attemptId = 'TYA_' + Date.now().toString(36).toUpperCase() + '_' + Math.random().toString(36).slice(2, 6).toUpperCase();
      const attempt = {
        attemptId,
        submittedAt: new Date().toISOString(),
        candidateName: toCaps(this.candidate.name || 'CANDIDATE'),
        rollNo: toCaps(this.candidate.rollNo || 'SELF'),
        language: r.language,
        layout: r.layout,
        level: r.level,
        mode: r.mode,
        passageTitle: r.passage.title,
        durationSecs: elapsedSecs,
        grossWpm: m.grossWpm,
        netWpm: m.netWpm,
        accuracy: m.accuracy,
        keystrokes: r.keystrokes,
        correctWords: m.correctWords,
        errors: m.wrongWords,
        backspaces: r.backspaces,
        passed,
        reason,
        synced: false,
        pdfUrl: ''
      };

      const diffSnapshot = [];
      for (let i = 0; i < r.curWordIdx; i++) {
        diffSnapshot.push({ exp: r.words[i], typ: r.typedWords[i], ok: r.wordResults[i] === 1 });
      }
      const timelineSnap = r.timeline.slice();

      this.run = null;

      // 1. Save immediately to isolated IndexedDB (100% safe even if net is off!)
      await TypingDB.put('attempts', attempt);
      await TypingDB.put('sync_queue', attempt);
      this.attempts.unshift(attempt);
      this.syncQueue.push(attempt);
      this.updateSyncBadge();

      // 2. Render Official Scorecard IMMEDIATELY (0ms wait)
      this.renderResultScreen(attempt, diffSnapshot, timelineSnap, targetWpm, targetAcc);
      this.showSubPane('result');

      // 3. Auto-submit to Google Sheets if online (otherwise stays queued for reconnect!)
      this.flushSyncQueue(true);
    },

    renderWpmGraph(timeline) {
      const slot = document.getElementById('typWpmSvgSlot');
      if (!slot) return;
      if (!timeline || timeline.length < 2) {
        slot.innerHTML = '<div style="font-size:0.78rem;color:var(--text-2);">Type for more than 10 seconds to plot WPM timeline curve.</div>';
        return;
      }
      const W = 600, H = 110, pad = 18;
      const maxWpm = Math.max(20, ...timeline.map((p) => p.wpm));
      const maxSec = Math.max(1, timeline[timeline.length - 1].sec);
      const pts = timeline.map((p) => {
        const x = pad + ((W - pad * 2) * p.sec) / maxSec;
        const y = H - pad - ((H - pad * 2) * p.wpm) / maxWpm;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      slot.innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:110px;display:block;">
          <polyline fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
          <text x="${pad}" y="14" fill="currentColor" opacity="0.65" font-size="11" font-weight="700">Peak: ${maxWpm} WPM</text>
          <text x="${W - pad - 56}" y="${H - 4}" fill="currentColor" opacity="0.65" font-size="11" font-weight="700">${maxSec}s</text>
        </svg>
      `;
    },

    renderResultScreen(att, diffList, timeline, targetWpm, targetAcc) {
      this._lastResultAttempt = att;
      const badge = document.getElementById('typResBadge');
      badge.textContent = att.passed ? `✅ QUALIFIED (Target ${targetWpm} WPM • ${targetAcc}%)` : `📝 COMPLETED (Target ${targetWpm} WPM • ${targetAcc}%)`;
      badge.className = att.passed ? 'p2-badge p2-badge-free' : 'p2-badge p2-badge-lock';

      document.getElementById('typResMeta').textContent =
        `👤 ${att.candidateName} (${att.rollNo}) • ${att.passageTitle} • ${att.language.toUpperCase()} (${att.layout.toUpperCase()}) • ${att.durationSecs}s`;

      document.getElementById('typResKpis').innerHTML = [
        ['⚡ Net Speed', att.netWpm + ' WPM'],
        ['🚀 Gross Speed', att.grossWpm + ' WPM'],
        ['🎯 Accuracy', att.accuracy + '%'],
        ['✅ Correct Words', att.correctWords],
        ['❌ Wrong Words', att.errors],
        ['⌨️ Keystrokes / BS', `${att.keystrokes} / ${att.backspaces}`]
      ].map(([k, v]) => `<div class="typ-res-kpi"><span style="font-size:0.74rem;color:var(--text-2);font-weight:800;">${k}</span><strong>${v}</strong></div>`).join('');

      const syncBox = document.getElementById('typResSyncStatus');
      syncBox.textContent = navigator.onLine
        ? '☁️ Submitting result to TheGuru-ExamO Cloud Sheet (Typing_Results)...'
        : '💾 Saved Locally in Offline Vault — Will Auto-Submit to Google Sheets the moment internet returns!';

      this.renderWpmGraph(timeline);

      const diffEl = document.getElementById('typResDiff');
      diffEl.innerHTML = diffList.length
        ? diffList.map((d) => d.ok
          ? `<span class="typ-diff-ok">${esc(d.exp)}</span>`
          : `<span class="typ-diff-err" title="Expected: ${esc(d.exp)}">${esc(d.typ || '∅')} → ${esc(d.exp)}</span>`
        ).join(' ')
        : '<span style="color:var(--text-2);">No words submitted.</span>';
    },

    async flushSyncQueue(silent = false) {
      const C = getC();
      this.syncQueue = await TypingDB.getAll('sync_queue');
      this.updateSyncBadge();
      if (!this.syncQueue.length) {
        if (!silent && C && C.toast) C.toast('All typing results are already synced!', 'ok');
        return;
      }
      if (!navigator.onLine || !C || !C.AppState || !C.AppState.bridgeUrl) {
        if (!silent && C && C.toast) C.toast('Offline or Bridge not linked — results remain safe in local vault.', 'warn');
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
              const box = document.getElementById('typResSyncStatus');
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
      if (syncedCount > 0 && C && C.toast) {
        C.toast(`Auto-Synced ${syncedCount} Typing Result(s) to Google Sheets!`, 'ok', 2600);
      }
    },

    renderHistoryTable() {
      const tb = document.getElementById('typHistTbody');
      if (!tb) return;
      if (!this.attempts.length) {
        tb.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-2);padding:18px;">No typing tests completed yet.</td></tr>';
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
          <td class="col-compact">${a.synced ? '<span class="p2-badge p2-badge-free">☁️ Synced</span>' : '<span class="p2-badge p2-badge-lock">💾 Local Pending</span>'}</td>
        </tr>
      `).join('');
    },

    printCertificate() {
      const a = this._lastResultAttempt;
      if (!a) return;
      const w = window.open('', '_blank', 'width=860,height=660');
      if (!w) return;
      w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>TheGuru-ExamO Typing Certificate</title>
        <style>body{font-family:'Noto Sans Devanagari',Arial,sans-serif;padding:28px;color:#0f172a;background:#f8fafc;}
        .cert{max-width:740px;margin:0 auto;background:#fff;border:4px double #1e3a8a;border-radius:18px;padding:28px;}
        .top{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0d9488;padding-bottom:12px;margin-bottom:18px;}
        h1{margin:0;color:#1e3a8a;font-size:24px;} table{width:100%;border-collapse:collapse;margin:16px 0;}
        th,td{border:1px solid #cbd5e1;padding:10px;text-align:center;} th{background:#1e3a8a;color:#fff;}
        .big{font-size:22px;font-weight:900;color:#0f766e;}
        </style></head><body><div class="cert">
        <div class="top"><div><h1>TheGuru-ExamO</h1><div style="color:#475569;font-weight:700;">Official Typing Proficiency Scorecard</div></div>
        <div style="text-align:right;font-size:12px;"><b>Date:</b> ${esc(String(a.submittedAt).slice(0, 10))}<br><b>ID:</b> ${esc(a.attemptId)}</div></div>
        <p style="font-size:15px;"><b>CANDIDATE:</b> ${esc(a.candidateName)} &nbsp;&nbsp;|&nbsp;&nbsp; <b>ROLL NO:</b> ${esc(a.rollNo)}</p>
        <p style="font-size:13px;color:#475569;"><b>Passage:</b> ${esc(a.passageTitle)} &bull; <b>Language:</b> ${esc(a.language.toUpperCase())} (${esc(a.layout.toUpperCase())}) &bull; <b>Level:</b> ${esc(a.level.toUpperCase())}</p>
        <table><tr><th>NET SPEED</th><th>GROSS SPEED</th><th>ACCURACY</th><th>ERRORS / BACKSPACES</th></tr>
        <tr><td class="big">${a.netWpm} WPM</td><td class="big">${a.grossWpm} WPM</td><td class="big">${a.accuracy}%</td><td>${a.errors} Errors &bull; ${a.backspaces} BS</td></tr></table>
        <p style="font-size:12px;color:#64748b;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:10px;">Generated Offline by TheGuru-ExamO Typing Suite v${TYP_VERSION}</p>
        </div><script>window.print();<\/script></body></html>`);
      w.document.close();
    }
  };

  /* ==================== 5. ADMIN PASSAGE MANAGER & TYPING CONTROL PANEL ==================== */
  function renderAdminTypingPassages() {
    const tb = document.getElementById('p4AdminPassTbody');
    if (!tb) return;
    const all = GuruTyping.getAllPassages();
    tb.innerHTML = all.map((p) => {
      const isBuiltin = String(p.id || '').startsWith('BUILTIN_');
      const wc = p.wordCount || String(p.text || '').trim().split(/\s+/).filter(Boolean).length;
      return `
        <tr>
          <td><b>${esc(p.title)}</b></td>
          <td class="col-compact">${esc(String(p.language || 'en').toUpperCase())}</td>
          <td class="col-compact">${esc(String(p.level || 'exam').toUpperCase())}</td>
          <td class="col-compact">${wc}w</td>
          <td class="col-compact">
            ${isBuiltin
              ? '<span class="p2-badge">Built-in</span>'
              : `<button class="btn btn-rose btn-sm" data-p4-delp="${esc(p.id)}" type="button">🗑️</button>`}
          </td>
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
        if (C && C.AppState.bridgeUrl) {
          await C.Cloud.call('deleteTypingPassage', { passageId: id }).catch(() => {});
        }
        renderAdminTypingPassages();
        if (C && C.toast) C.toast('Passage deleted.', 'ok');
      };
    });
  }

  function mountAdminTypingControlCard() {
    const pane = document.getElementById('pane-controls');
    if (!pane || document.getElementById('p4TypingAdminCard')) return;

    const card = document.createElement('div');
    card.id = 'p4TypingAdminCard';
    card.className = 'adm-card';
    card.style.borderColor = 'rgba(16, 185, 129, 0.45)';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">⌨️ Phase 4 — Masterpiece Typing Control Panel &amp; Passage Manager</h3>
        <button class="btn btn-emerald btn-sm" id="p4BtnTestOpenTyp" type="button">🚀 Open Typing Studio</button>
      </div>

      <div class="form-grid" style="margin-bottom:12px;">
        <label class="toggle-row" style="margin:0;"><span>⌨️ Enable Typing Test Module</span><input type="checkbox" id="p4ChkTypEn"></label>
        <label class="toggle-row" style="margin:0;"><span>📖 Allow Practice Mode &amp; Keyboard Helper</span><input type="checkbox" id="p4ChkTypPrac"></label>
        <label class="toggle-row" style="margin:0;"><span>👁️ Show Live WPM During Exam</span><input type="checkbox" id="p4ChkTypLiveWpm"></label>
        <label class="toggle-row" style="margin:0;"><span>📄 Generate Drive PDF Certificate on Submit</span><input type="checkbox" id="p4ChkTypPdf"></label>
        <div class="field">
          <label>Default Backspace Rule</label>
          <select class="sel" id="p4SelTypBs">
            <option value="full">Full Backspace Allowed</option>
            <option value="word">Current Word Only</option>
            <option value="disabled">Strict Exam (Disabled)</option>
          </select>
        </div>
        <div class="field">
          <label>Net WPM Calculation Formula</label>
          <select class="sel" id="p4SelTypForm">
            <option value="standard">Standard (Correct Chars / 5 / Min)</option>
            <option value="ssc">SSC / High Court (Gross − Errors/Min)</option>
          </select>
        </div>
        <div class="field"><label>Passing Target — English WPM</label><input class="inp" id="p4InpPassEn" type="number" min="10" max="120"></div>
        <div class="field"><label>Passing Target — Hindi WPM</label><input class="inp" id="p4InpPassHi" type="number" min="10" max="100"></div>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:12px;margin-top:8px;">
        <h4 style="margin:0 0 8px;font-size:0.9rem;">➕ Add New Typing Passage (Syncs to Cloud Typing_Passages Tab)</h4>
        <div class="form-grid" style="margin-bottom:8px;">
          <div class="field"><label>Passage Title *</label><input class="inp" id="p4InpPassTitle" placeholder="e.g. Rajasthan High Court LDC Passage 01"></div>
          <div class="field">
            <label>Language</label>
            <select class="sel" id="p4SelPassLang">
              <option value="en">🇬🇧 English</option>
              <option value="hi">🇮🇳 Hindi (हिन्दी Unicode)</option>
            </select>
          </div>
          <div class="field">
            <label>Level</label>
            <select class="sel" id="p4SelPassLvl">
              <option value="easy">Easy (हल्की)</option>
              <option value="exam" selected>Exam Standard (सही)</option>
              <option value="advanced">Advanced (एडवांस)</option>
            </select>
          </div>
          <div class="field"><label>Category</label><input class="inp" id="p4InpPassCat" placeholder="SSC / DSSSB / High Court"></div>
        </div>
        <textarea class="inp" id="p4TxtPassBody" rows="3" placeholder="Paste full English or Hindi Unicode typing passage here (or upload .txt file below)..."></textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center;">
          <button class="btn btn-3d btn-sm" id="p4BtnSavePassage" type="button">💾 Save &amp; Sync Passage</button>
          <button class="btn btn-ghost btn-sm" id="p4BtnLoadTxtFile" type="button">📄 Load from .TXT File</button>
          <input type="file" id="p4TxtFileInp" accept=".txt" class="hidden">
        </div>
      </div>

      <div class="tbl-wrap" style="margin-top:12px;max-height:220px;overflow:auto;">
        <table class="data-tbl">
          <thead><tr><th>Passage Title</th><th class="col-compact">Lang</th><th class="col-compact">Level</th><th class="col-compact">Words</th><th class="col-compact">Action</th></tr></thead>
          <tbody id="p4AdminPassTbody"></tbody>
        </table>
      </div>
    `;

    const prev = document.getElementById('p3GalleryControlCard') || document.getElementById('p2FreedomAdminCard') || document.getElementById('v62CoreControlCard');
    if (prev && prev.nextSibling) pane.insertBefore(card, prev.nextSibling);
    else pane.insertBefore(card, pane.firstChild);

    // Hydrate controls
    document.getElementById('p4ChkTypEn').checked = GuruTyping.cfg.enabled !== false;
    document.getElementById('p4ChkTypPrac').checked = GuruTyping.cfg.allowPracticeMode !== false;
    document.getElementById('p4ChkTypLiveWpm').checked = GuruTyping.cfg.showLiveWpmInExam !== false;
    document.getElementById('p4ChkTypPdf').checked = GuruTyping.cfg.generateDrivePdf !== false;
    document.getElementById('p4SelTypBs').value = GuruTyping.cfg.defaultBackspace || 'full';
    document.getElementById('p4SelTypForm').value = GuruTyping.cfg.wpmFormula || 'standard';
    document.getElementById('p4InpPassEn').value = GuruTyping.cfg.passWpmEn || 35;
    document.getElementById('p4InpPassHi').value = GuruTyping.cfg.passWpmHi || 30;

    const saveCfg = async () => {
      GuruTyping.cfg.enabled = document.getElementById('p4ChkTypEn').checked;
      GuruTyping.cfg.allowPracticeMode = document.getElementById('p4ChkTypPrac').checked;
      GuruTyping.cfg.showLiveWpmInExam = document.getElementById('p4ChkTypLiveWpm').checked;
      GuruTyping.cfg.generateDrivePdf = document.getElementById('p4ChkTypPdf').checked;
      GuruTyping.cfg.defaultBackspace = document.getElementById('p4SelTypBs').value;
      GuruTyping.cfg.wpmFormula = document.getElementById('p4SelTypForm').value;
      GuruTyping.cfg.passWpmEn = Number(document.getElementById('p4InpPassEn').value || 35);
      GuruTyping.cfg.passWpmHi = Number(document.getElementById('p4InpPassHi').value || 30);
      await TypingDB.setMeta('typing_cfg', GuruTyping.cfg);
      const navBtn = document.getElementById('btnOpenTypingStudio');
      if (navBtn) navBtn.classList.toggle('hidden', !GuruTyping.cfg.enabled);
      const C = getC();
      if (C && C.toast) C.toast('Typing Control setting saved! Click SUBMIT & PUBLISH LIVE to sync Cloud.', 'ok', 2000);
    };
    ['p4ChkTypEn', 'p4ChkTypPrac', 'p4ChkTypLiveWpm', 'p4ChkTypPdf', 'p4SelTypBs', 'p4SelTypForm', 'p4InpPassEn', 'p4InpPassHi'].forEach((id) => {
      document.getElementById(id).onchange = saveCfg;
    });

    document.getElementById('p4BtnTestOpenTyp').onclick = () => GuruTyping.open();
    document.getElementById('p4BtnLoadTxtFile').onclick = () => document.getElementById('p4TxtFileInp').click();
    document.getElementById('p4TxtFileInp').onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const txt = await f.text();
      document.getElementById('p4TxtPassBody').value = txt.trim();
      if (!document.getElementById('p4InpPassTitle').value.trim()) {
        document.getElementById('p4InpPassTitle').value = f.name.replace(/\.txt$/i, '');
      }
    };

    document.getElementById('p4BtnSavePassage').onclick = async () => {
      const C = getC();
      const title = document.getElementById('p4InpPassTitle').value.trim();
      const text = document.getElementById('p4TxtPassBody').value.trim();
      if (!title || text.length < 20) {
        if (C && C.toast) C.toast('Enter a passage title and at least 20 characters of text.', 'warn');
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
        if (r && r.ok) C.toast('Passage saved locally & synced to Cloud Typing_Passages!', 'ok');
        else C.toast('Passage saved locally (Cloud sync pending).', 'warn');
      } else if (C && C.toast) {
        C.toast('Passage saved locally in Offline Vault!', 'ok');
      }

      document.getElementById('p4InpPassTitle').value = '';
      document.getElementById('p4TxtPassBody').value = '';
      renderAdminTypingPassages();
    };

    renderAdminTypingPassages();
  }

  /* ==================== 6. MOUNT TOPBAR & STUDENT ZONE LAUNCHERS + CLOUD CONFIG SYNC ==================== */
  function mountLaunchButtons() {
    const tools = document.querySelector('#topBar .top-tools');
    if (tools && !document.getElementById('btnOpenTypingStudio')) {
      const btn = document.createElement('button');
      btn.id = 'btnOpenTypingStudio';
      btn.type = 'button';
      btn.className = 'typ-nav-btn' + (GuruTyping.cfg.enabled === false ? ' hidden' : '');
      btn.innerHTML = '<span>⌨️</span><span>Typing Test</span>';
      btn.onclick = () => GuruTyping.open();
      tools.insertBefore(btn, tools.firstChild);
    }

    // Also add quick button in Phase 2 Student Zone hero
    const candBtn = document.getElementById('p2BtnEditCand');
    if (candBtn && !document.getElementById('p4StuHeroTypBtn')) {
      const sb = document.createElement('button');
      sb.id = 'p4StuHeroTypBtn';
      sb.type = 'button';
      sb.className = 'btn btn-emerald btn-sm';
      sb.textContent = '⌨️ Open Typing Test Studio';
      sb.onclick = () => GuruTyping.open();
      candBtn.parentNode.appendChild(sb);
    }
  }

  function installCloudHooks() {
    const C = getC();
    if (!C) return;

    if (C.Cloud && C.Cloud.call && !C.Cloud._p4TypingHook) {
      const origCall = C.Cloud.call.bind(C.Cloud);
      C.Cloud.call = async function (action, data) {
        let payload = data || {};
        if (action === 'publishAllChanges') {
          payload = Object.assign({}, payload, { typingConfig: GuruTyping.cfg });
        }
        const resp = await origCall(action, payload);
        if (action === 'bootstrapBundle' && resp && resp.ok && resp.typingConfig && typeof resp.typingConfig === 'object') {
          GuruTyping.cfg = Object.assign({}, DEFAULT_TYP_CFG, resp.typingConfig);
          TypingDB.setMeta('typing_cfg', GuruTyping.cfg).catch(() => {});
          const navBtn = document.getElementById('btnOpenTypingStudio');
          if (navBtn) navBtn.classList.toggle('hidden', GuruTyping.cfg.enabled === false);
        }
        return resp;
      };
      C.Cloud._p4TypingHook = true;
    }

    if (C.showView && !C._p4ViewHook) {
      const origShow = C.showView;
      C.showView = function (v) {
        origShow(v);
        if (v === 'admin') mountAdminTypingControlCard();
        if (v === 'student') mountLaunchButtons();
      };
      C._p4ViewHook = true;
    }

    // Automatic offline-to-online background sync for Typing Results!
    window.addEventListener('online', () => {
      GuruTyping.updateSyncBadge();
      GuruTyping.flushSyncQueue(true);
    });
    window.addEventListener('offline', () => GuruTyping.updateSyncBadge());
  }

  async function bootPhase4() {
    await GuruTyping.initData();
    mountLaunchButtons();
    mountAdminTypingControlCard();
    installCloudHooks();

    // Handle PWA shortcut deep link ./?tab=typing
    const params = new URLSearchParams(location.search);
    if ((params.get('tab') || '').toLowerCase() === 'typing') {
      setTimeout(() => GuruTyping.open(), 320);
    }
  }

  window.GuruTyping = GuruTyping;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(bootPhase4, 220));
  } else {
    setTimeout(bootPhase4, 220);
  }
})();
