/* ============================================================================
 * TheGuru-ExamO v7.0 — Milestone 2: Pure Typing Data, Keymaps & 10-Finger Core
 * ============================================================================
 * High Cohesion, Zero DOM Coupling:
 *  - Complete EN QWERTY, HI Mangal Inscript, HI Remington GAIL (Kruti-Style)
 *  - 10-Finger Color & Hand Mapping Table (LP, LR, LM, LI, LT, RT, RI, RM, RR, RP)
 *  - Structured Character / Row / Matra / Halant / Sanyuktakshar / Numpad / Code Courses
 *  - 14 Authentic Offline Exam Passages (EN & HI: Easy, Exam Standard, Advanced)
 */
(function () {
  'use strict';

  /* ---------- 1. OFFICIAL MANGAL INSCRIPT KEYMAP ---------- */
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

  /* ---------- 2. REMINGTON GAIL / KRUTI-STYLE UNICODE MAP ---------- */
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
        return { val: currentVal, pendingShortI: true };
      }
      let nextVal = currentVal + ch;
      if (ch === 'ा' && currentVal.endsWith('अ')) nextVal = currentVal.slice(0, -1) + 'आ';
      else if (ch === 'े' && currentVal.endsWith('ए')) nextVal = currentVal.slice(0, -1) + 'ऐ';
      else if (ch === 'े' && currentVal.endsWith('आ')) nextVal = currentVal.slice(0, -1) + 'ओ';
      else if (ch === 'ै' && currentVal.endsWith('आ')) nextVal = currentVal.slice(0, -1) + 'औ';
      else if (ch === 'ा' && currentVal.endsWith('्')) nextVal = currentVal.slice(0, -1);

      if (pendingShortI) {
        if (nextVal.endsWith('्')) return { val: nextVal, pendingShortI: true };
        return { val: nextVal + 'ि', pendingShortI: false };
      }
      return { val: nextVal, pendingShortI: false };
    }
    return null;
  }

  /* ---------- 3. 10-FINGER ZONE METADATA & KEY-TO-FINGER MAP ---------- */
  const FINGER_META = {
    LP: { id: 'LP', hand: 'left',  labelEn: 'Left Pinky',   labelHi: 'बायां कनिष्ठा',  color: '#f43f5e' },
    LR: { id: 'LR', hand: 'left',  labelEn: 'Left Ring',    labelHi: 'बायां अनामिका',  color: '#f59e0b' },
    LM: { id: 'LM', hand: 'left',  labelEn: 'Left Middle',  labelHi: 'बायां मध्यमा',   color: '#10b981' },
    LI: { id: 'LI', hand: 'left',  labelEn: 'Left Index',   labelHi: 'बायां तर्जनी',   color: '#0ea5e9' },
    LT: { id: 'LT', hand: 'left',  labelEn: 'Left Thumb',   labelHi: 'बायां अंगूठा',   color: '#8b5cf6' },
    RT: { id: 'RT', hand: 'right', labelEn: 'Right Thumb',  labelHi: 'दायां अंगूठा',   color: '#8b5cf6' },
    RI: { id: 'RI', hand: 'right', labelEn: 'Right Index',  labelHi: 'दायां तर्जनी',   color: '#06b6d4' },
    RM: { id: 'RM', hand: 'right', labelEn: 'Right Middle', labelHi: 'दायां मध्यमा',   color: '#22c55e' },
    RR: { id: 'RR', hand: 'right', labelEn: 'Right Ring',   labelHi: 'दायां अनामिका',  color: '#eab308' },
    RP: { id: 'RP', hand: 'right', labelEn: 'Right Pinky',  labelHi: 'दायां कनिष्ठा',  color: '#ec4899' }
  };

  const KEY_TO_FINGER = {
    '`': 'LP', '1': 'LP', 'q': 'LP', 'a': 'LP', 'z': 'LP',
    '2': 'LR', 'w': 'LR', 's': 'LR', 'x': 'LR',
    '3': 'LM', 'e': 'LM', 'd': 'LM', 'c': 'LM',
    '4': 'LI', '5': 'LI', 'r': 'LI', 't': 'LI', 'f': 'LI', 'g': 'LI', 'v': 'LI', 'b': 'LI',
    '6': 'RI', '7': 'RI', 'y': 'RI', 'u': 'RI', 'h': 'RI', 'j': 'RI', 'n': 'RI', 'm': 'RI',
    '8': 'RM', 'i': 'RM', 'k': 'RM', ',': 'RM',
    '9': 'RR', 'o': 'RR', 'l': 'RR', '.': 'RR',
    '0': 'RP', '-': 'RP', '=': 'RP', 'p': 'RP', '[': 'RP', ']': 'RP', '\\': 'RP', ';': 'RP', "'": 'RP', '/': 'RP',
    ' ': 'RT'
  };

  const SHIFTED_TO_BASE = {
    '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=',
    '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/'
  };

  function resolveKeyHint(targetChar, layout) {
    if (!targetChar) return null;
    if (targetChar === ' ') {
      return { baseKey: ' ', needShift: false, finger: FINGER_META.RT, displayKey: 'SPACE' };
    }
    if (layout === 'inscript' || layout === 'remington') {
      const map = layout === 'inscript' ? INSCRIPT_MAP : REMINGTON_MAP;
      const found = Object.keys(map).find((k) => (map[k] === '__SHORT_I__' ? 'ि' : map[k]) === targetChar);
      if (found) {
        const isUpper = found !== found.toLowerCase() || !!SHIFTED_TO_BASE[found];
        const baseKey = SHIFTED_TO_BASE[found] || found.toLowerCase();
        const fId = KEY_TO_FINGER[baseKey] || 'RI';
        return { baseKey, needShift: isUpper, finger: FINGER_META[fId], displayKey: (isUpper ? 'Shift + ' : '') + baseKey.toUpperCase() };
      }
      return null;
    }
    const isUpper = (targetChar >= 'A' && targetChar <= 'Z') || !!SHIFTED_TO_BASE[targetChar];
    const baseKey = SHIFTED_TO_BASE[targetChar] || targetChar.toLowerCase();
    const fId = KEY_TO_FINGER[baseKey] || 'RI';
    return { baseKey, needShift: isUpper, finger: FINGER_META[fId], displayKey: (isUpper ? 'Shift + ' : '') + baseKey.toUpperCase() };
  }

  /* ---------- 4. STRUCTURED CHARACTER, ROW, MATRA, NUMPAD & CODE COURSES ---------- */
  const COURSE_LESSONS = [
    // === ENGLISH CHARACTER & TOUCH-TYPING COURSES ===
    {
      id: 'COURSE_EN_HOME', language: 'en', level: 'course', category: 'Lesson 01 • Home Row',
      title: 'EN Lesson 01 — Home Row Mastery (ASDF JKL;)',
      text: 'asdf jkl; asdf jkl; fjdk slaj fjdk slaj dad sad lad fall all ask flask; jazz lass; add half glad flag dash flash; a sad lad had a glass flask; dad asks all lads; half a glass falls; ask dad a glad tale; fall dash flash ask salad;'
    },
    {
      id: 'COURSE_EN_TOP', language: 'en', level: 'course', category: 'Lesson 02 • Top Row',
      title: 'EN Lesson 02 — Top Row Precision (QWERTY UIOP)',
      text: 'qwer uiop qwer uiop tree free pure quiet write power type query quote; our top typist writes quick reports with proper pride; quit worry try your true effort; quiet water flows past pure white towers; type every word with quiet rhythm;'
    },
    {
      id: 'COURSE_EN_BOT', language: 'en', level: 'course', category: 'Lesson 03 • Bottom Row',
      title: 'EN Lesson 03 — Bottom Row & Full Alpha Flow (ZXCV BNM)',
      text: 'zxcv bnm, zxcv bnm. calm mind, brave move, exact zone, vivid exam; maximum balance comes from calm zoom and zero panic; brave citizens value clean civic zones; mix quick boxes with calm rhythm and exact precision;'
    },
    {
      id: 'COURSE_EN_SHIFT', language: 'en', level: 'course', category: 'Lesson 04 • Shift & Capitals',
      title: 'EN Lesson 04 — Shift Keys & Capitalization Control',
      text: 'India Delhi Jaipur Rajasthan Mumbai Pune; TheGuru-ExamO Builds Speed And Precision; Always Press Left Shift For Right-Hand Capitals And Right Shift For Left-Hand Capitals; Monday Tuesday Wednesday Thursday Friday Saturday Sunday; January February March April;'
    },
    {
      id: 'COURSE_EN_NUM', language: 'en', level: 'course', category: 'Lesson 05 • Numbers & Data Entry',
      title: 'EN Lesson 05 — Numbers, Dates & Data Entry Drill',
      text: '101 204 358 492 507 619 783 846 920 1000; Roll 41/26 Date 04-12-2026 Score 178.50/200; Batch 2026-27 Fee 1,450.00 INR; PIN 302001 110001 306401 250001; Invoice #7890-45 Qty 36 Rate 249.75 Total 8,991.00; 98.45% Accuracy at 52 WPM;'
    },
    {
      id: 'COURSE_EN_SYM', language: 'en', level: 'course', category: 'Lesson 06 • Symbols & Code',
      title: 'EN Lesson 06 — Punctuation, Symbols & Developer Code Drill',
      text: 'const wpm = Math.round((chars / 5) / mins); if (acc >= 95.5 && errors === 0) { status = "PASS"; } email: support@theguru-examo.in; path: /modules/v7.0/typing_core.js; (Note: 100% pure [A-Z] & {0-9} precision!)'
    },
    // === HINDI CHARACTER, MATRA, HALANT & SANYUKTAKSHAR COURSES ===
    {
      id: 'COURSE_HI_HOME', language: 'hi', level: 'course', category: 'पाठ 01 • आधार पंक्ति',
      title: 'हिन्दी पाठ 01 — होम रो व सरल व्यंजन अभ्यास',
      text: 'कह कह रस रस कर कर कस कस यह यह सहर सहर कसर कसर असर असर रक्षक रक्षक कहकर कहकर सरस सरस करकर हरहर शहर शहर कहर कहर सहस सहस एक एक कल कल फल फल जल जल चल चल मन मन तन तन धन धन'
    },
    {
      id: 'COURSE_HI_MATRA', language: 'hi', level: 'course', category: 'पाठ 02 • मात्रा अभ्यास',
      title: 'हिन्दी पाठ 02 — सभी मात्राओं का सटीक अभ्यास (ा ि ी ु ू े ै ो ौ)',
      text: 'काम नाम राम शाम दिन पिन गिन किताब किसान विकास नदी गीत जीत संगीत कुल पुल सुख दुख फूल धूल सूरज देश खेल मेल सैर पैर मैदा मोर शोर कोमल औरत मौसम कौशल रंग संग गंगा आँख चाँद कृपा कृषि गृह'
    },
    {
      id: 'COURSE_HI_HALF', language: 'hi', level: 'course', category: 'पाठ 03 • आधे अक्षर व हलंत',
      title: 'हिन्दी पाठ 03 — आधे अक्षर, हलंत, रेफ़ व पदेन अभ्यास',
      text: 'क्या क्यों प्यार सत्य नित्य भक्त शक्ति राष्ट्र राज्य स्वास्थ्य पुस्तक नमस्ते स्थान स्कूल धर्म कर्म वर्ष पर्व कार्य सूर्य मार्ग प्रकाश क्रम प्रथम प्रकार ग्रह ग्राम प्रेम चक्र राष्ट्र ट्रक ड्रम'
    },
    {
      id: 'COURSE_HI_SANYUKT', language: 'hi', level: 'course', category: 'पाठ 04 • संयुक्ताक्षर मास्टर',
      title: 'हिन्दी पाठ 04 — संयुक्ताक्षर विशेष ड्रिल (क्ष त्र ज्ञ श्र द्य द्व)',
      text: 'कक्षा परीक्षा शिक्षा संरक्षण अक्षर क्षेत्र पत्र छात्र मित्र मंत्र नियंत्रण विज्ञान ज्ञान अज्ञात संज्ञा श्रम श्रमिक परिश्रम विश्राम विद्यालय विद्यार्थी उद्देश्य पद्य गद्य द्वार विद्वान युद्ध शुद्ध बुद्धि'
    },
    {
      id: 'COURSE_HI_NUM', language: 'hi', level: 'course', category: 'पाठ 05 • अंक व विराम चिह्न',
      title: 'हिन्दी पाठ 05 — हिन्दी अंक, तारीख व कार्यालयी विराम चिह्न',
      text: 'दिनांक 04/12/2026 को आदेश क्रमांक 41/26 जारी किया गया। कुल 200 प्रश्नों में से 175 उत्तर सही (87.5%) रहे! क्या आपने नियम 15(क) पढ़ा? हाँ, "समय प्रबंधन, सटीकता एवं धैर्य" — सफलता के तीन मूल आधार हैं।'
    }
  ];

  /* ---------- 5. AUTHENTIC EXAM & SPEED PASSAGES LIBRARY ---------- */
  const EXAM_PASSAGES = [
    {
      id: 'BUILTIN_EN_EASY_1', language: 'en', level: 'easy', category: 'Daily Fluency',
      title: 'English Easy 01 — Daily Habits & Steady Focus',
      text: 'Good habits build a strong mind and a calm daily life. Every morning gives us a fresh start to learn something useful and work with care. When you practice typing for just ten minutes each day, your fingers begin to remember the exact place of every key. Do not rush at the start because clean accuracy always brings smooth speed later. Keep your back straight, look at the text on the screen, and press each key with a light and steady touch. Small daily steps create great results over time.'
    },
    {
      id: 'BUILTIN_EN_EASY_2', language: 'en', level: 'easy', category: 'Word Flow',
      title: 'English Easy 02 — Power of Reading & Notes',
      text: 'Reading a good book opens the door to new ideas and wide knowledge. Students who read every day gain clear thinking and better words to express their thoughts. A quiet room, a bright lamp, and a good notebook make study time joyful and effective. Try to read slowly, understand each line, and write short notes in your own simple words. Over weeks and months, this simple routine turns average learners into confident speakers and sharp writers.'
    },
    {
      id: 'BUILTIN_EN_EXAM_1', language: 'en', level: 'exam', category: 'SSC / DSSSB Standard',
      title: 'English Exam 01 — Digital Governance in India',
      text: 'Digital transformation has reshaped public administration across India by bringing transparency, speed, and accountability to essential citizen services. Through integrated online portals, direct benefit transfers, and verified digital identity platforms, citizens in remote villages can now access educational scholarships, banking services, and official certificates without standing in long queues. Public institutions are increasingly adopting cloud storage, paperless records, and automated evaluation systems to minimize human error and save valuable administrative hours. However, sustainable progress depends equally on cybersecurity awareness, reliable broadband connectivity, and continuous skill training for government staff and students alike.'
    },
    {
      id: 'BUILTIN_EN_EXAM_2', language: 'en', level: 'exam', category: 'High Court / LDC',
      title: 'English Exam 02 — Modern Education & Skill Readiness',
      text: 'Modern education must strike a careful balance between strong conceptual understanding and practical workplace readiness. While textbook knowledge builds an intellectual foundation, hands-on training in computer applications, communication skills, and analytical problem solving prepares young graduates for competitive examinations and evolving industries. Schools and colleges across the country are upgrading their computer laboratories and introducing structured mock assessments so learners become comfortable with timed digital environments. Consistency, disciplined revision, and honest self-evaluation remain the most dependable pillars of long-term academic excellence.'
    },
    {
      id: 'BUILTIN_EN_EXAM_3', language: 'en', level: 'exam', category: 'Word Sprint (50 Common)',
      title: 'English Exam 03 — Rapid Word Sprint & Accuracy Builder',
      text: 'system process report office service record public school student exam result speed accuracy keyboard letter number format table margin header footer page print save file folder cloud server network portal browser window screen cursor focus timer check review submit score certificate practice daily progress quality'
    },
    {
      id: 'BUILTIN_EN_ADV_1', language: 'en', level: 'advanced', category: 'Tech & Numeric Audit',
      title: 'English Advanced 01 — Annual Tech & Data Audit (Numbers/Symbols)',
      text: 'In Quarter 4 (October-December 2026), the Regional IT Cell audited 1,485 terminals across 38 centers—recording 99.42% uptime and a 27.6% drop in latency! According to Report #2026/IT-09, memory allocation improved from 412 MB to 118 MB (saving nearly 71.3% RAM per node). "Precision under pressure," noted Chief Engineer R. K. Verma, "is not optional; it is mandatory." Every operator must verify SHA-256 checksums, log timestamps (e.g., 09:45:12 IST), and archive encrypted backups under /vault_2026/audit_final.csv before 18:00 hours.'
    },
    {
      id: 'BUILTIN_EN_ADV_2', language: 'en', level: 'advanced', category: 'Legal & Court',
      title: 'English Advanced 02 — Constitutional Procedure & Courts',
      text: 'Article 21 of the Constitution of India guarantees that no person shall be deprived of life or personal liberty except according to procedure established by law. In landmark rulings between 1978 and 2025, courts expanded this guarantee to encompass fair trial, privacy, clean environment, and timely justice. Pleadings drafted under Section 151 (Code of Civil Procedure, 1908) require exact citation of dates, annexures (Annexure A-1 through C-4), and verified affidavits—where even a single misplaced comma or numeral can alter legal interpretation.'
    },
    {
      id: 'BUILTIN_HI_EASY_1', language: 'hi', level: 'easy', category: 'हल्की शुरुआत',
      title: 'हिन्दी बेसिक 01 — समय का महत्व और सरल अभ्यास',
      text: 'समय हमारे जीवन का सबसे बड़ा धन है। जो व्यक्ति समय का सही उपयोग करता है वह हर काम में सफल होता है। रोज सुबह जल्दी उठना, मन लगाकर पढ़ना और नियमित अभ्यास करना बहुत अच्छी आदत है। टाइपिंग सीखते समय पहले शुद्धता पर ध्यान देना चाहिए। जब आपकी उंगलियां सही कुंजी पहचानने लगती हैं तब गति अपने आप तेज हो जाती है। हर दिन दस मिनट का शांत अभ्यास आपको बहुत आगे ले जा सकता है।'
    },
    {
      id: 'BUILTIN_HI_EASY_2', language: 'hi', level: 'easy', category: 'हल्की शुरुआत',
      title: 'हिन्दी बेसिक 02 — हमारा विद्यालय और पुस्तकालय',
      text: 'हमारे विद्यालय में एक सुंदर और शांत पुस्तकालय है। वहां हिंदी, अंग्रेजी, विज्ञान और गणित की अनेक उपयोगी पुस्तकें रखी हुई हैं। सभी छात्र खाली समय में वहां बैठकर ध्यान से पढ़ते हैं और नए नोट्स बनाते हैं। अच्छी किताबें हमारी सच्ची मित्र होती हैं जो हमें सही रास्ता दिखाती हैं। नियमित पढ़ाई और मेहनत से हर कठिन विषय आसान बन जाता है।'
    },
    {
      id: 'BUILTIN_HI_EXAM_1', language: 'hi', level: 'exam', category: 'LDC / High Court',
      title: 'हिन्दी एग्ज़ाम 01 — डिजिटल भारत और आधुनिक शिक्षा',
      text: 'आधुनिक युग में सूचना प्रौद्योगिकी ने शिक्षा और प्रशासन के क्षेत्र में क्रांतिकारी परिवर्तन किया है। आज ग्रामीण और शहरी दोनों क्षेत्रों के विद्यार्थी ऑनलाइन पोर्टल और डिजिटल पुस्तकालय के माध्यम से गुणवत्तापूर्ण अध्ययन सामग्री प्राप्त कर सकते हैं। प्रतियोगी परीक्षाओं की तैयारी में कंप्यूटर आधारित परीक्षण प्रणाली अत्यंत प्रभावी सिद्ध हुई है, क्योंकि इससे समय प्रबंधन, सटीकता और आत्मविश्वास में निरंतर सुधार होता है। सरकारी कार्यालयों में भी ई-गवर्नेंस के विस्तार से कार्यप्रणाली अधिक पारदर्शी, त्वरित और जनहितैषी बनी है। सफलता के लिए नियमित अभ्यास, धैर्य और अनुशासन सबसे आवश्यक गुण हैं।'
    },
    {
      id: 'BUILTIN_HI_EXAM_2', language: 'hi', level: 'exam', category: 'Rajasthan / UP Exam',
      title: 'हिन्दी एग्ज़ाम 02 — पर्यावरण संरक्षण और जल संचयन',
      text: 'पर्यावरण संरक्षण आज के समय की सबसे बड़ी आवश्यकता बन चुका है। बढ़ते शहरीकरण और वनों की कटाई के कारण जलवायु परिवर्तन का प्रभाव स्पष्ट रूप से दिखाई देने लगा है। राजस्थान जैसे प्रदेशों में पारंपरिक जल संचयन विधियां, जैसे बावड़ी, तालाब और टांका, सदियों से जीवन का आधार रही हैं। यदि प्रत्येक नागरिक वृक्षारोपण, वर्षा जल संग्रहण और ऊर्जा की बचत को अपने दैनिक जीवन का हिस्सा बना ले, तो आने वाली पीढ़ियों के लिए एक स्वच्छ और सुरक्षित भविष्य सुनिश्चित किया जा सकता है।'
    },
    {
      id: 'BUILTIN_HI_ADV_1', language: 'hi', level: 'advanced', category: 'एडवांस संयुक्ताक्षर व अंक',
      title: 'हिन्दी एडवांस 01 — भारतीय अर्थव्यवस्था, विज्ञान व संविधान',
      text: 'भारतीय संविधान (26 जनवरी 1950) के अंतर्गत न्याय, स्वतंत्रता, समता एवं बंधुत्व के आदर्शों को सर्वोच्च प्राथमिकता प्रदान की गई है। वर्ष 2025-26 के आंकड़ों के अनुसार देश की अर्थव्यवस्था में कृषि, विनिर्माण, अंतरिक्ष अनुसंधान एवं सूचना प्रौद्योगिकी क्षेत्रों ने उल्लेखनीय प्रगति दर्ज की है। "राष्ट्र निर्माण का वास्तविक आधार अनुशासित युवा शक्ति एवं वैज्ञानिक दृष्टिकोण है।" प्रशासनिक दक्षता हेतु शुद्ध वर्तनी, संयुक्ताक्षरों (क्ष, त्र, ज्ञ, श्र, द्व, प्र) तथा विराम-चिह्नों का यथोचित प्रयोग अनिवार्य माना जाता है।'
    },
    {
      id: 'BUILTIN_HI_ADV_2', language: 'hi', level: 'advanced', category: 'न्यायालयीन व कार्यालयी',
      title: 'हिन्दी एडवांस 02 — उच्च न्यायालय एवं कार्यालयी टिप्पणी',
      text: 'कार्यालय आदेश क्रमांक 41/26 (दिनांक 04 दिसंबर 2026) के अनुपालन में समस्त अनुभाग अधिकारियों को निर्देशित किया जाता है कि लंबित प्रकरणों का निस्तारण 15 कार्य-दिवसों के भीतर सुनिश्चित किया जाए। प्रतिवेदन में प्रस्तुत तथ्यों, प्रमाण-पत्रों एवं संलग्नकों (परिशिष्ट 1 से 4) का सूक्ष्म परीक्षण अनिवार्य है। किसी भी प्रकार की त्रुटि, अस्पष्टता अथवा विलंब की स्थिति में संबंधित कार्मिक का उत्तरदायित्व निर्धारित किया जाएगा।'
    }
  ];

  const KEYBOARD_ROWS = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/']
  ];

  window.GuruTypingData = {
    version: '7.0.0',
    INSCRIPT_MAP,
    REMINGTON_MAP,
    FINGER_META,
    KEY_TO_FINGER,
    KEYBOARD_ROWS,
    COURSE_LESSONS,
    EXAM_PASSAGES,
    ALL_BUILTIN: COURSE_LESSONS.concat(EXAM_PASSAGES),
    applyHindiKeyMap,
    resolveKeyHint
  };
})();
