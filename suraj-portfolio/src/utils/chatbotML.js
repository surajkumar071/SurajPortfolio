// Lightweight Browser ML Engine: TF-IDF + Cosine Similarity + Online Reinforcement Learning
const MEMORY_KEY = "suraj_chatbot_ml_memory_v1";

const BASE_TRAINING_CORPUS = [
  {
    intent: "self_intro",
    samples: [
      "how are you", "who are you", "about yourself", "tell me about you", "what are you", "anya", "who is anya",
      "kaise ho", "kaisi ho", "kaise hain", "kya haal", "kya hal", "tum kaun ho", "aap kaun", "apne bare me", "apne baare me",
      "कैसे हो", "कैसी हो", "तुम कौन हो", "आप कौन हैं", "अपने बारे में", "अन्या"
    ],
  },
  {
    intent: "greeting",
    samples: [
      "hi", "hello", "hey", "namaste", "namaskar", "pranam", "hola", "hii", "hlo",
      "good morning", "good afternoon", "good evening", "how are you",
      "kya haal", "kya hal", "kaise ho", "kaise hain", "aur batao", "subh prabhat",
      "नमस्ते", "नमस्कार", "कैसे हो", "क्या हाल है", "हेलो", "हाय",
    ],
  },
  {
    intent: "affirmative",
    samples: [
      "yes", "yeah", "yep", "yup", "ok", "okay", "sure", "please", "send",
      "haan", "ha", "ji", "bilkul", "bhejo", "dikhao", "de do", "chahiye", "next", "more", "another", "aur", "agla", "dusra",
      "हाँ", "जी", "बिल्कुल", "दिखाओ", "भेजो", "चाहिए", "अगला", "और",
    ],
  },
  {
    intent: "resume",
    samples: [
      "resume", "cv", "biodata", "download resume", "send resume", "show cv", "resume pdf", "his resume", "suraj resume", "want resume",
      "resume bhejo", "resume dikhao", "cv chahiye", "apna resume do", "biodata bhejo", "resume chahiye",
      "रिज्यूमे", "बायोडाटा", "सीवी", "रिज्यूमे भेजो", "रिज्यूमे दिखाओ",
    ],
  },
  {
    intent: "skills",
    samples: [
      "skills", "tech stack", "technologies", "programming languages", "what does he know", "react", "python", "data science", "agentic ai", "full stack", "tools", "database",
      "kya aata hai", "kaunsi skills", "kya jante ho", "coding", "python aata hai", "kya sikha hai",
      "स्किल्स", "क्या आता है", "कौशल", "कोडिंग", "टेक्नोलॉजी",
    ],
  },
  {
    intent: "projects",
    samples: [
      "projects", "his work", "portfolio", "what has he built", "apps", "smartcreationpoint", "websites", "live projects", "show projects",
      "kya banaya hai", "projects dikhao", "kaam dikhao", "website banayi", "kya kaam kiya hai",
      "प्रोजेक्ट्स", "काम", "क्या बनाया है", "वेबसाइट",
    ],
  },
  {
    intent: "about",
    samples: [
      "who is suraj", "tell me about suraj", "about him", "behaviour", "behavior", "personality", "nature", "why hire suraj", "strengths", "introduce",
      "suraj kaun hai", "suraj ke bare me batao", "kaisa ladka hai", "nature kaisa hai", "kya karte hain", "wo kaise hain",
      "सूरज कौन है", "सूरज के बारे में", "स्वभाव", "व्यवहार", "कौन है",
    ],
  },
  {
    intent: "education",
    samples: [
      "education", "college", "degree", "bca", "vgu", "vivekananda global university", "school", "schooling", "study", "studied", "qualification", "certification",
      "10th", "12th", "matric", "intermediate", "adca", "kyp",
      "padhai", "kaha padhte ho", "college kaunsi hai", "degree kya hai", "kaha se padhe ho", "10th kaha se", "12th kaha se",
      "पढ़ाई", "कॉलेज", "डिग्री", "शिक्षा", "कहाँ पढ़ते हैं", "मैट्रिक", "स्कूल",
    ],
  },
  {
    intent: "contact_whatsapp",
    samples: [
      "whatsapp", "phone", "phone number", "mobile", "call", "contact number", "no",
      "number do", "mobile number", "phone no", "whatsapp number", "call karna hai", "number chahiye",
      "नंबर", "मोबाइल नंबर", "व्हाट्सएप", "फोन नंबर", "कॉल",
    ],
  },
  {
    intent: "contact_email",
    samples: ["email", "mail", "gmail", "email id", "send mail", "email do", "mail id", "ईमेल", "मेल"],
  },
  {
    intent: "contact_github",
    samples: ["github", "git", "repositories", "repos", "source code", "github link", "गिटहब"],
  },
  {
    intent: "contact_linkedin",
    samples: ["linkedin", "linkedin profile", "professional profile", "लिंक्डइन"],
  },
  {
    intent: "contact_twitter",
    samples: ["twitter", "x", "x profile", "tweet", "ट्विटर"],
  },
  {
    intent: "contact_instagram",
    samples: ["instagram", "insta", "ig", "insta id", "इंस्टाग्राम"],
  },
  {
    intent: "contact_general",
    samples: [
      "contact", "connect", "talk to suraj", "hire", "reach out", "message suraj", "collaborate", "meet",
      "baat karni hai", "contact kaise kare", "milna hai", "sampark", "kaise jude", "baat karna hai",
      "बात करनी है", "संपर्क", "कैसे जुड़ें", "मिलना है",
    ],
  },
  {
    intent: "appreciation",
    samples: [
      "wow", "nice", "awesome", "great", "amazing", "cool", "impressive", "love it", "good job",
      "bahut badhiya", "mast", "zabardast", "shandaar", "bahut acha", "badiya",
      "बहुत अच्छा", "मस्त", "शानदार", "बढ़िया", "कमाल",
    ],
  },
];

const STOPWORDS = new Set([
  "i", "me", "my", "we", "you", "your", "he", "him", "his", "she", "her",
  "it", "its", "they", "them", "the", "a", "an", "is", "am", "are", "was",
  "to", "of", "in", "on", "for", "with", "and", "or", "want", "give", "get",
  "tell", "show", "can", "could", "would", "please", "pls", "id", "link",
]);

function tokenize(text) {
  const words = String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => (w.length > 1 || w === "x") && !STOPWORDS.has(w));

  // Add character 3-grams so typos & Hinglish spelling variants still match accurately
  const features = [...words];
  for (const w of words) {
    if (w.length >= 4) {
      for (let i = 0; i <= w.length - 3; i += 1) {
        features.push(`#${w.slice(i, i + 3)}`);
      }
    }
  }
  return features;
}

export function detectLanguage(text) {
  const s = String(text || "").trim();
  if (/[\u0900-\u097F]/.test(s)) return "hi";
  if (
    /\b(kya|kaise|kaisa|kaisi|kaun|kon|kaha|kahan|kidhar|kab|kyu|kyun|batao|bata|bataiye|btaiye|btao|batayein|bhejo|bhej|bhejiye|dikhao|dikha|dikhaiye|dijiye|kijiye|kariye|chahiye|karna|karni|karo|kr|kro|krna|krke|hai|hain|ho|hu|hun|h|haan|ha|ji|nahi|nhi|na|mera|mere|meri|apna|apne|apni|tera|tere|tum|tumhara|aap|aapka|aapke|unka|unke|unki|inhe|unhe|aur|bhi|se|ko|ke|ki|ka|me|mein|par|pe|padhai|baat|bare|baare|samjhe|samajh|mast|badhiya|badiya|acha|achha|achhe|namaste|namaskar|shukriya|dhanyavaad|bhai|yaar|sir|aata|aati|jante|banaya|banayi|ladka|hum|wo|woh|ye|yeh|iska|uska|de|do|lo|le|kuch|kuchh|bahut|bohot|thoda|abhi|raha|rahi|rahe|rha|rhi|rhe|sakta|sakti|sakte|wala|wali|wale|kaam|naam|jaanna|puchna)\b/i.test(
      s
    )
  ) {
    return "hinglish";
  }
  // If non-ASCII (e.g. Arabic, Bengali, Japanese, Cyrillic, accented European) -> auto-translate
  if (/[^\x00-\x7F]/.test(s)) return "auto";
  return "en";
}

export async function translateText(text, targetLang, sourceLang = "auto") {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
    sourceLang
  )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error("Translate failed");
    const data = await res.json();
    const translated = Array.isArray(data?.[0])
      ? data[0].map((chunk) => chunk?.[0] || "").join("")
      : text;
    const detected = data?.[2] || sourceLang;
    return { text: translated || text, detectedLang: detected };
  } finally {
    clearTimeout(timer);
  }
}

function loadLearnedSamples() {
  try {
    const raw = window.localStorage.getItem(MEMORY_KEY);
    if (!raw) return { samples: [], positiveHits: {}, qaPairs: [] };
    const parsed = JSON.parse(raw);
    const skip = new Set(["affirmative", "appreciation", "greeting", "decline"]);
    return {
      samples: Array.isArray(parsed.samples)
        ? parsed.samples.filter((s) => !skip.has(s.intent) && !/^(ok|okay|yes|no|good|nice|hi|hello)$/i.test(s.text))
        : [],
      positiveHits: parsed.positiveHits || {},
      qaPairs: Array.isArray(parsed.qaPairs)
        ? parsed.qaPairs
            .filter(
              (p) =>
                !/(previous answer|prevoius answer|convert karke|covert karke|bola jaye)/i.test(p.answer || "")
            )
            .map((p) => ({ ...p, answer: extractTaughtAnswer(p.answer) }))
        : [],
    };
  } catch {
    return { samples: [], positiveHits: {}, qaPairs: [] };
  }
}

function saveLearnedSamples(memory) {
  try {
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // Ignore storage quota errors
  }
}

function buildTFIDFModel(corpus) {
  const docs = [];
  for (const group of corpus) {
    for (const text of group.samples) {
      const tokens = tokenize(text);
      if (tokens.length) docs.push({ intent: group.intent, tokens });
    }
  }

  const df = new Map();
  for (const doc of docs) {
    const unique = new Set(doc.tokens);
    for (const term of unique) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }

  const N = docs.length || 1;
  const idf = new Map();
  for (const [term, count] of df.entries()) {
    idf.set(term, Math.log((N + 1) / (count + 1)) + 1);
  }

  const vectorize = (tokens) => {
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    const vec = new Map();
    let normSq = 0;
    for (const [term, freq] of tf.entries()) {
      const weight = (freq / tokens.length) * (idf.get(term) || 1.2);
      vec.set(term, weight);
      normSq += weight * weight;
    }
    return { vec, norm: Math.sqrt(normSq) || 1 };
  };

  const docVectors = docs.map((d) => ({ intent: d.intent, ...vectorize(d.tokens) }));

  return {
    predict(query) {
      const qTokens = tokenize(query);
      if (!qTokens.length) return { intent: "fallback", confidence: 0 };

      const qv = vectorize(qTokens);
      let bestIntent = "fallback";
      let bestScore = 0;

      for (const dv of docVectors) {
        let dot = 0;
        for (const [term, w] of qv.vec.entries()) {
          if (dv.vec.has(term)) dot += w * dv.vec.get(term);
        }
        const cosine = dot / (qv.norm * dv.norm);
        if (cosine > bestScore) {
          bestScore = cosine;
          bestIntent = dv.intent;
        }
      }

      return {
        intent: bestScore >= 0.25 ? bestIntent : "fallback",
        confidence: Number(bestScore.toFixed(2)),
      };
    },
  };
}

let cachedMemory = loadLearnedSamples();

function getMergedCorpus() {
  const map = new Map();
  for (const g of BASE_TRAINING_CORPUS) {
    map.set(g.intent, [...g.samples]);
  }
  for (const item of cachedMemory.samples) {
    if (map.has(item.intent)) {
      map.get(item.intent).push(item.text);
    }
  }
  return Array.from(map.entries()).map(([intent, samples]) => ({ intent, samples }));
}

let model = buildTFIDFModel(getMergedCorpus());

const EXPLICIT_RULES = [
  { intent: "self_intro", pattern: /(how are you|who are you|about yourself|tell me about you|who is anya|what is your name|what's your name|\byour name\b|\banya\b|kaise ho|kaisi ho|kaise hain|kya haal|kya hal|tum kaun|aap kaun|apne bare|apne baare|tumhara naam|tumhara name|कैसे हो|कैसी हो|तुम कौन|अपने बारे|अन्या|तुम्हारा नाम)/i },
  { intent: "contact_github", pattern: /(github|गिटहब|\brepo\b|\brepos\b)/i },
  { intent: "contact_linkedin", pattern: /(linkedin|लिंक्डइन)/i },
  { intent: "contact_instagram", pattern: /(instagram|\binsta\b|\big\b|इंस्टाग्राम)/i },
  { intent: "contact_twitter", pattern: /(twitter|ट्विटर|\bx\.com\b)/i },
  { intent: "contact_whatsapp", pattern: /(whatsapp|व्हाट्सएप|\bphone\b|\bmobile\b|\bnumber\b|\bcall\b|नंबर|फोन)/i },
  { intent: "contact_email", pattern: /(\bemail\b|\bmail\b|\bgmail\b|ईमेल|मेल)/i },
  { intent: "resume", pattern: /(\bresume\b|\bcv\b|biodata|bio\s*data|रिज्यूमे|बायोडाटा|सीवी)/i },
  { intent: "skills", pattern: /(\bskill|\btech\b|\bstack\b|\bpython\b|\breact\b|\bcoding\b|स्किल|टेक्नोलॉजी)/i },
  { intent: "projects", pattern: /(\bproject|smartcreationpoint|प्रोजेक्ट)/i },
  { intent: "education", pattern: /(\beducation\b|\bcollege\b|\bbca\b|\bvgu\b|\bdegree\b|\bschool|\bmatric\b|\bintermediate\b|\b10th\b|\b12th\b|\badca\b|\bkyp\b|\bpadhai\b|\bstudied\b|\buniversity\b|\blocation\b|\bmap\b|\baddress\b|\bwebsite\b|khrist\s*raja|sns\s*college|vivekananda|पढ़ाई|कॉलेज|स्कूल|मैट्रिक|लोकेशन|वेबसाइट)/i },
  { intent: "about", pattern: /(behaviour|behavior|personality|\bnature\b|who is suraj|suraj kaun|bare me|baare me|स्वभाव|व्यवहार)/i },
  { intent: "contact_general", pattern: /(\bcontact\b|\bconnect\b|\bhire\b|\bbaat\b|\bsampark\b|संपर्क|बात करनी)/i },
  { intent: "affirmative", pattern: /^(yes|yeah|yep|yup|haan|ha|ji|ok|okay|sure|please|next|more|aur|agla|हाँ|जी|अगला)\b/i },
  { intent: "appreciation", pattern: /^(good|nice|great|awesome|amazing|cool|wow|perfect|superb|excellent|badhiya|badiya|mast|shandaar|zabardast|bahut\s+acha|bahut\s+badhiya|thanks|thank\s+you|thnx|ty|shukriya|dhanyavaad|बहुत\s+अच्छा|बढ़िया|मस्त|शानदार|धन्यवाद|शुक्रिया)[!.\s]*$/i },
  { intent: "greeting", pattern: /^(hi|hii+|hello|hey|namaste|namaskar|pranam|hola|hlo|good\s*(morning|afternoon|evening|night)|नमस्ते|नमस्कार|हेलो|हाय)\b/i },
];

const NEGATION_PATTERN = /(\bnhi\b|\bnahi\b|\bno need\b|\bdon'?t\b|\bnot\b|\bmat\b|\balready\b|pahle hi|pehle hi|dekh liya|dekh chuka|jarurat nhi|zarurat nhi|jarurat nahi|नहीं|पहले ही|जरूरत नहीं)/i;

export function classifyMessage(text) {
  const s = String(text || "").trim();
  const cleaned = s.toLowerCase();

  // 1. User-taught corrections in localStorage ALWAYS take highest priority
  const learnedExact = cachedMemory.samples.find((item) => item.text === cleaned);
  if (learnedExact) {
    return { intent: learnedExact.intent, confidence: 1 };
  }

  // 2. Negation / Decline detection ("resume dekh liya", "nhi chahiye", "no need")
  if (NEGATION_PATTERN.test(s) && !/^(hi|hello|namaste)/i.test(s)) {
    return { intent: "decline", confidence: 0.95 };
  }

  // 3. Explicit entity rules
  for (const rule of EXPLICIT_RULES) {
    if (rule.pattern.test(s)) {
      return { intent: rule.intent, confidence: 1 };
    }
  }

  // 4. Hybrid word + char 3-gram TF-IDF ML model
  return model.predict(s);
}

/**
 * Self-learning hook: reinforces a query->intent pair in localStorage
 * and rebuilds the TF-IDF weights immediately.
 */
export function learnFromInteraction(query, intent, isPositive = true) {
  if (!query || !intent || intent === "fallback") return;
  if (["affirmative", "appreciation", "greeting", "decline"].includes(intent)) return;
  const cleaned = query.trim().toLowerCase();
  if (cleaned.length < 2 || /^(ok|okay|yes|no|good|nice|hi|hello)$/i.test(cleaned)) return;

  if (isPositive) {
    cachedMemory.samples = cachedMemory.samples.filter((s) => s.text !== cleaned);
    cachedMemory.samples = [...cachedMemory.samples.slice(-149), { text: cleaned, intent }];
    cachedMemory.positiveHits[intent] = (cachedMemory.positiveHits[intent] || 0) + 1;
  } else {
    cachedMemory.samples = cachedMemory.samples.filter(
      (s) => !(s.text === cleaned && s.intent === intent)
    );
  }
  saveLearnedSamples(cachedMemory);
  model = buildTFIDFModel(getMergedCorpus());
}

export function getLearnedCount() {
  return cachedMemory.samples.length + (cachedMemory.qaPairs?.length || 0);
}

export function getTrainingProgress(hasGitHubSync = false) {
  const base = 65;
  const ghBonus = hasGitHubSync ? 15 : 0;
  const learnedBonus = Math.min(
    19,
    cachedMemory.samples.length * 1.2 +
      (cachedMemory.qaPairs?.length || 0) * 3 +
      Object.values(cachedMemory.positiveHits || {}).reduce((a, b) => a + b, 0) * 0.5
  );
  return Math.min(99, Math.round(base + ghBonus + learnedBonus));
}

// ============ CUSTOM Q&A + AUTO-TRAINED KNOWLEDGE BASE ============
let dynamicKB = [];

function buildKBVector(text) {
  const tokens = tokenize(text);
  const tf = new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  let normSq = 0;
  for (const v of tf.values()) normSq += v * v;
  return { tf, norm: Math.sqrt(normSq) || 1 };
}

function extractTaughtAnswer(raw) {
  const s = String(raw || "").trim();
  // Strip Hinglish/English instruction wrappers like:
  // "Agar koi ... puche to unko reply karna hai ki <ACTUAL>"
  // "If someone asks ... tell them <ACTUAL>"
  const hinglishKi = s.match(
    /(?:agar|if)\s+.*?\b(?:reply|answer|bolo|bolna|kahna|batao|batana|say|tell)\b.*?\b(?:ki|that|:)\s+(.+)$/i
  );
  if (hinglishKi?.[1]) return hinglishKi[1].replace(/^["']|["']$/g, "").trim();

  const simplePrefix = s.match(
    /^(?:reply|answer|bolo|bolna|say|tell\s+them)\s+(?:karna\s+hai\s+)?(?:ki|that|:)\s+(.+)$/i
  );
  if (simplePrefix?.[1]) return simplePrefix[1].replace(/^["']|["']$/g, "").trim();

  return s;
}

export function teachCustomQA(question, answer) {
  const q = String(question || "").trim();
  const rawA = String(answer || "").trim();
  if (!q || !rawA) return;

  // If user typed a meta-instruction (e.g. "previous answer ko english me convert karo"), map it to intent instead of parroting
  if (/(previous\s+answer|prevoius\s+answer|convert|translate|english\s+me|hindi\s+me)/i.test(rawA) && /(bola\s+jaye|karna\s+hai|dena\s+hai)/i.test(rawA)) {
    learnFromInteraction(q, "translate_previous", true);
    return;
  }

  const cleanA = extractTaughtAnswer(rawA);
  const existing = Array.isArray(cachedMemory.qaPairs) ? cachedMemory.qaPairs : [];
  const filtered = existing.filter((item) => item.question.toLowerCase() !== q.toLowerCase());
  cachedMemory.qaPairs = [...filtered.slice(-99), { question: q, answer: cleanA }];
  saveLearnedSamples(cachedMemory);
}

export function trainKnowledgeBase(portfolioData, ghData = null) {
  const docs = [];

  // 1. Train from portfolioData.json
  if (portfolioData?.about?.paragraphs) {
    docs.push({
      question: "about suraj bio background experience",
      answer: portfolioData.about.paragraphs.join(" "),
      source: "portfolio",
    });
  }
  for (const proj of portfolioData?.projects || []) {
    docs.push({
      question: `${proj.title} project ${(proj.tags || []).join(" ")} ${proj.description}`,
      answer: `${proj.title}: ${proj.description} (Built with ${(proj.tags || []).join(", ")}) — Live: ${proj.live}`,
      source: "project",
    });
  }
  for (const edu of portfolioData?.education || []) {
    docs.push({
      question: `${edu.title} ${edu.institution} ${edu.period} education school college`,
      answer: `${edu.title} (${edu.period}) at ${edu.institution}. ${edu.description || ""}`,
      source: "education",
    });
  }

  // 2. Train from live GitHub repos & profile
  if (ghData?.repos?.length) {
    for (const repo of ghData.repos) {
      docs.push({
        question: `${repo.name} github repository ${repo.language || ""} ${repo.description || ""}`,
        answer: `On GitHub, Suraj built "${repo.name}"${repo.language ? ` using ${repo.language}` : ""}${repo.description ? ` — ${repo.description}` : ""}.`,
        source: "github",
      });
    }
  }

  dynamicKB = docs.map((d) => ({ ...d, ...buildKBVector(d.question) }));
}

export function searchKnowledgeBase(query) {
  const qVec = buildKBVector(query);
  if (!qVec.tf.size) return null;

  const customPairs = (Array.isArray(cachedMemory.qaPairs) ? cachedMemory.qaPairs : []).map((p) => ({
    ...p,
    source: "custom",
    ...buildKBVector(p.question),
  }));

  // Search user-taught custom Q&A first (lower threshold), then auto-trained KB
  let bestCustom = null;
  let bestCustomScore = 0;
  for (const doc of customPairs) {
    let dot = 0;
    for (const [k, w] of qVec.tf.entries()) {
      if (doc.tf.has(k)) dot += w * doc.tf.get(k);
    }
    const score = dot / (qVec.norm * doc.norm);
    if (score > bestCustomScore) {
      bestCustomScore = score;
      bestCustom = doc;
    }
  }
  if (bestCustom && bestCustomScore >= 0.45) {
    return { answer: bestCustom.answer, score: bestCustomScore, source: "custom" };
  }

  let bestKB = null;
  let bestKBScore = 0;
  for (const doc of dynamicKB) {
    let dot = 0;
    for (const [k, w] of qVec.tf.entries()) {
      if (doc.tf.has(k)) dot += w * doc.tf.get(k);
    }
    const score = dot / (qVec.norm * doc.norm);
    if (score > bestKBScore) {
      bestKBScore = score;
      bestKB = doc;
    }
  }
  if (bestKB && bestKBScore >= 0.28) {
    return { answer: bestKB.answer, score: bestKBScore, source: bestKB.source };
  }

  return null;
}
