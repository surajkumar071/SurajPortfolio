import { useEffect, useRef, useState, memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FaWhatsapp,
  FaGithub,
  FaLinkedin,
  FaTimes,
  FaEnvelope,
  FaPaperPlane,
  FaFilePdf,
  FaDownload,
  FaEye,
  FaThumbsUp,
  FaThumbsDown,
  FaShieldAlt,
  FaCloudUploadAlt,
  FaCheck,
  FaGlobe,
  FaMapMarkerAlt,
} from "react-icons/fa";
import { FaXTwitter, FaInstagram } from "react-icons/fa6";
import portfolioData from "../data/portfolioData.json";
import {
  classifyMessage,
  learnFromInteraction,
  getLearnedCount,
  detectLanguage,
  translateText,
  teachCustomQA,
  trainKnowledgeBase,
  searchKnowledgeBase,
  getTrainingProgress,
} from "../utils/chatbotML";
import { ADMIN_TOKEN_KEY, isLikelyAdminCommand, parseAdminCommand } from "../utils/anyaAdmin";
import { PUBLIC_DIR_PATH, fetchLatestPortfolioData, fileToBase64, publishToGitHub } from "../utils/githubSync";

const CONTACT_ICON_META = {
  whatsapp: FaWhatsapp,
  email: FaEnvelope,
  github: FaGithub,
  linkedin: FaLinkedin,
  twitter: FaXTwitter,
  instagram: FaInstagram,
};

const CONTACT_ITEMS = portfolioData.contact.items.map((item) => ({
  ...item,
  icon: CONTACT_ICON_META[item.iconKey] || FaEnvelope,
}));

const ADMIN_SESSION_KEY = "anya_admin_session_secret";
const SECRET_HASH = "f02dd8bcf631c582ac92fdbd7d73eaaa5e9334f5f42642b0be5da61fc9f1d7f2";

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good Morning! ☀️";
  if (hour >= 12 && hour < 17) return "Good Afternoon! 🌤️";
  if (hour >= 17 && hour < 21) return "Good Evening! 🌆";
  return "Good Evening! 🌙";
}

function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const [contactCursor, setContactCursor] = useState(0);
  const [ghStats, setGhStats] = useState(null);
  const [learnedCount, setLearnedCount] = useState(() => getLearnedCount());
  const [teachInputs, setTeachInputs] = useState({});
  const [adminBusy, setAdminBusy] = useState(false);
  const [popupPlacement, setPopupPlacement] = useState({ openDown: false, openLeftAligned: false });
  const [hasAdminToken, setHasAdminToken] = useState(() => {
    try {
      return Boolean(
        window.sessionStorage.getItem(ADMIN_SESSION_KEY) ||
          window.localStorage.getItem(ADMIN_TOKEN_KEY)
      );
    } catch {
      return false;
    }
  });
  const [messages, setMessages] = useState(() => [
    {
      id: "welcome",
      sender: "bot",
      text: "Namaste! 🙏 I'm Anya, Suraj's Personal Assistant. Ask me anything about Suraj!",
    },
  ]);

  const variantRef = useRef({});
  const lastOfferRef = useRef(null);
  const lastEduRef = useRef(null);
  const sharedTopicsRef = useRef(new Set());
  const widgetRef = useRef(null);
  const bodyRef = useRef(null);
  const wasDraggedRef = useRef(false);
  const [dragBounds, setDragBounds] = useState({ left: -260, right: 0, top: -420, bottom: 0 });

  useEffect(() => {
    const updateBounds = () => {
      setDragBounds({
        left: -Math.max(160, window.innerWidth - 130),
        right: 8,
        top: -Math.max(200, window.innerHeight - 170),
        bottom: 8,
      });
    };
    updateBounds();
    window.addEventListener("resize", updateBounds);
    return () => window.removeEventListener("resize", updateBounds);
  }, []);

  const pickNext = (topic, variants) => {
    const idx = variantRef.current[topic] || 0;
    variantRef.current[topic] = (idx + 1) % variants.length;
    return variants[idx];
  };

  const setNextOffer = (preferred) => {
    const order = ["resume", "projects", "skills", "contact"];
    if (preferred && !sharedTopicsRef.current.has(preferred)) {
      lastOfferRef.current = preferred;
      return;
    }
    const unshared = order.find((t) => !sharedTopicsRef.current.has(t));
    lastOfferRef.current = unshared || preferred || "contact";
  };

  useEffect(() => {
    trainKnowledgeBase(portfolioData, null);
  }, []);

  useEffect(() => {
    if (!isOpen || ghStats) return undefined;
    let cancelled = false;

    const loadGitHub = async () => {
      try {
        const [userRes, reposRes] = await Promise.all([
          fetch("https://api.github.com/users/surajkumar071"),
          fetch("https://api.github.com/users/surajkumar071/repos?sort=updated&per_page=15"),
        ]);
        if (!userRes.ok || !reposRes.ok) return;
        const user = await userRes.json();
        const repos = await reposRes.json();
        if (cancelled) return;

        trainKnowledgeBase(portfolioData, { user, repos });

        const languages = Array.from(
          new Set(repos.map((r) => r.language).filter(Boolean))
        ).slice(0, 6);
        const topRepos = repos
          .filter((r) => !r.fork)
          .slice(0, 4)
          .map((r) => r.name);

        setGhStats({
          publicRepos: user.public_repos || repos.length,
          followers: user.followers || 0,
          bio: user.bio || "",
          languages,
          topRepos,
        });
      } catch {
        // Fallback silently to portfolioData.json
      }
    };

    loadGitHub();
    return () => {
      cancelled = true;
    };
  }, [isOpen, ghStats]);

  const updatePopupPlacement = () => {
    if (!widgetRef.current) return;
    const rect = widgetRef.current.getBoundingClientRect();
    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openDown = spaceAbove < 390 && spaceBelow > spaceAbove;
    const openLeftAligned = rect.right < 350;
    setPopupPlacement({ openDown, openLeftAligned });
  };

  useEffect(() => {
    if (isOpen) updatePopupPlacement();
  }, [isOpen]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleOutsideInteraction = (event) => {
      if (widgetRef.current && !widgetRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideInteraction);
    return () => document.removeEventListener("pointerdown", handleOutsideInteraction);
  }, [isOpen]);

  const buildBotReply = (rawText, forcedLang = null, forcedIntent = null) => {
    const latestResume = portfolioData.resumes?.[0] || {
      name: "Latest Resume",
      fileName: "Resume.pdf",
      date: "May 2026",
    };

    const kbHit = !forcedIntent ? searchKnowledgeBase(rawText) : null;
    if (kbHit && kbHit.source === "custom") {
      return {
        intent: "custom_qa",
        query: rawText,
        text: kbHit.answer,
      };
    }

    const predicted = forcedIntent
      ? { intent: forcedIntent, confidence: 1 }
      : classifyMessage(rawText);
    const { intent, confidence } = predicted;
    const lang = forcedLang || detectLanguage(rawText);
    if (!forcedIntent && confidence >= 0.58) {
      learnFromInteraction(rawText, intent, true);
      setLearnedCount(getLearnedCount());
    }

    const byLang = (en, hinglish, hi) => (lang === "hi" ? hi : lang === "hinglish" ? hinglish : en);

    if (intent === "decline") {
      sharedTopicsRef.current.add("resume");
      lastOfferRef.current = null;
      return {
        intent,
        query: rawText,
        text: pickNext(`decline_${lang}`, [
          byLang(
            `Got it, no problem! 😊 Let me know what else you'd like to explore — Suraj's skills, projects, or contact details?`,
            `Bilkul, koi baat nahi! 😊 Bataiye ab aap kya jaanna chahenge — Suraj ki skills, projects, ya unse contact karna hai?`,
            `ठीक है, कोई बात नहीं! 😊 बताइए अब आप क्या जानना चाहेंगे — सूरज की स्किल्स, प्रोजेक्ट्स या उनसे संपर्क करना है?`
          ),
        ]),
      };
    }

    if (intent === "self_intro") {
      if (kbHit) {
      return {
        intent: "kb_match",
        query: rawText,
        text: kbHit.answer,
      };
    }

    lastOfferRef.current = null;
      return {
        intent,
        query: rawText,
        text: pickNext(`self_intro_${lang}`, [
          byLang(
            `I'm doing great, thank you for asking! 😊 I'm Anya, Suraj's Personal Assistant — always ready to help you. And speaking of Suraj, he's a Data Science & Agentic AI Developer who builds fast, modern web apps. Want to see his resume?`,
            `Main bilkul badhiya hu, puchne ke liye shukriya! 😊 Main Anya hu, Suraj ki Personal Assistant — hamesha aapki help ke liye ready. Aur Suraj ke baare me batau to wo ek talented Data Science & Agentic AI Developer hain jo fast aur modern web apps banate hain. Kya aap unka resume dekhna chahenge?`,
            `मैं बिल्कुल ठीक हूँ, पूछने के लिए धन्यवाद! 😊 मैं अन्या हूँ, सूरज की पर्सनल असिस्टेंट। और सूरज के बारे में बताऊं तो वे एक बेहतरीन Data Science और Agentic AI डेवलपर हैं। क्या आप उनका रिज्यूमे देखना चाहेंगे?`
          ),
          byLang(
            `I'm Anya, Suraj's interactive Personal Assistant! ✨ I can share Suraj's live GitHub work, skills, or connect you with him — he's a passionate Full-Stack & AI builder. Want to explore his projects?`,
            `Main Anya hu, Suraj ki smart Personal Assistant! ✨ Main aapke sawalon se seekhti rehti hu. Aur Suraj ek creative Full-Stack & AI developer hain jinhone ${ghStats?.publicRepos || "kai"} GitHub projects banaye hain. Unka resume ya contact chahiye?`,
            `मैं अन्या हूँ, सूरज की स्मार्ट पर्सनल असिस्टेंट! ✨ सूरज एक रचनात्मक Full-Stack और AI डेवलपर हैं। क्या आपको उनका रिज्यूमे या संपर्क जानकारी चाहिए?`
          ),
        ]),
      };
    }

    if (intent === "greeting") {
      lastOfferRef.current = null;
      return {
        intent,
        query: rawText,
        text: pickNext(`greeting_${lang}`, [
          byLang(
            `${getTimeGreeting()} I'm Anya, Suraj's Personal Assistant. Suraj is a Data Science & Agentic AI Developer who builds fast, production-ready web apps. How can I help you today?`,
            `${getTimeGreeting()} Main Anya hu, Suraj ki Personal Assistant! Suraj Data Science & Agentic AI Developer hain jo fast aur modern web apps banate hain. Aap kya jaanna chahte hain?`,
            `${getTimeGreeting()} मैं अन्या हूँ, सूरज की पर्सनल असिस्टेंट! सूरज एक Data Science और Agentic AI डेवलपर हैं। बताइए, मैं आपकी क्या मदद कर सकती हूँ?`
          ),
          byLang(
            `${getTimeGreeting()} Welcome! I'm Anya — ask me about Suraj's real-world projects, tech skills, resume, or how to connect with him directly.`,
            `${getTimeGreeting()} Swagat hai! Main Anya hu — aap Suraj ke projects, skills, resume ya contact details ke baare me puch sakte hain.`,
            `${getTimeGreeting()} आपका स्वागत है! मैं अन्या हूँ — आप सूरज के प्रोजेक्ट्स, स्किल्स, रिज्यूमे या संपर्क के बारे में पूछ सकते हैं।`
          ),
        ]),
      };
    }

    if (intent === "affirmative") {
      if (!lastOfferRef.current) {
        return {
          intent: "appreciation",
          query: rawText,
          text: byLang(
            `Got it! 😊 Let me know if you'd like to know anything else about Suraj.`,
            `Samajh gayi! 😊 Kuch aur jaanna ho to zaroor puchein.`,
            `समझ गई! 😊 कुछ और जानना हो तो ज़रूर पूछें।`
          ),
        };
      }
      if (lastOfferRef.current === "resume") {
        sharedTopicsRef.current.add("resume");
        setNextOffer("contact");
        return {
          intent: "resume",
          query: rawText,
          text: byLang(
            `Here is Suraj's latest resume (${latestResume.date}) — you can download the PDF right here or view it inline!`,
            `Ye lijiye Suraj ka latest resume (${latestResume.date}) — aap yahin se PDF download ya view kar sakte hain!`,
            `यह रहा सूरज का लेटेस्ट रिज्यूमे (${latestResume.date}) — आप यहीं से PDF डाउनलोड या देख सकते हैं!`
          ),
          resume: latestResume,
        };
      }
      if (lastOfferRef.current === "projects") {
        sharedTopicsRef.current.add("projects");
        setNextOffer("contact");
        const featured = portfolioData.projects.map((p) => p.title).join(", ");
        return {
          intent: "projects",
          query: rawText,
          text: byLang(
            `Suraj has shipped live projects like ${featured} — focused on clean UI and real-world utility. Would you like to contact him?`,
            `Suraj ne ${featured} jaise live projects banaye hain. Kya aap unse contact karna chahenge?`,
            `सूरज ने ${featured} जैसे लाइव प्रोजेक्ट्स बनाए हैं। क्या आप उनसे संपर्क करना चाहेंगे?`
          ),
        };
      }
      if (lastOfferRef.current === "skills") {
        sharedTopicsRef.current.add("skills");
        setNextOffer("contact");
        const ghLangs = ghStats?.languages?.length ? ghStats.languages.join(", ") : "React, Python, JavaScript, Next.js";
        return {
          intent: "skills",
          query: rawText,
          text: byLang(
            `Suraj blends Full-Stack Web (React, Next.js, Node.js) with Data Science & Agentic AI (${ghLangs}). Would you like to connect with him?`,
            `Suraj ko React, Next.js, Node.js ke saath Data Science aur Agentic AI (${ghLangs}) me strong command hai. Unse judna chahenge?`,
            `सूरज को React, Next.js, Node.js के साथ Data Science और Agentic AI (${ghLangs}) की अच्छी समझ है। क्या आप उनसे जुड़ना चाहेंगे?`
          ),
        };
      }
      const item = CONTACT_ITEMS[contactCursor % CONTACT_ITEMS.length];
      setContactCursor((contactCursor + 1) % CONTACT_ITEMS.length);
      sharedTopicsRef.current.add("contact");
      lastOfferRef.current = "contact";
      return {
        intent: "contact_general",
        query: rawText,
        text: byLang(
          `Here is Suraj's ${item.label}. Say "next" if you'd like another contact option!`,
          `Ye raha Suraj ka ${item.label}. Agar dusra option chahiye to "next" ya "aur" likhein!`,
          `यह रहा सूरज का ${item.label}। कोई और विकल्प चाहिए तो "अगला" लिखें!`
        ),
        contact: item,
      };
    }

    if (intent === "resume") {
      sharedTopicsRef.current.add("resume");
      setNextOffer("contact");
      return {
        intent,
        query: rawText,
        text: pickNext(`resume_${lang}`, [
          byLang(
            `Here is Suraj's latest resume (${latestResume.date}) — you can download the PDF right here or jump to the full preview!`,
            `Bilkul! Ye raha Suraj ka updated resume (${latestResume.date}) — aap yahin se download ya view kar sakte hain.`,
            `बिल्कुल! यह रहा सूरज का अपडेटेड रिज्यूमे (${latestResume.date}) — आप यहीं से डाउनलोड कर सकते हैं।`
          ),
        ]),
        resume: latestResume,
      };
    }

    const directContactMap = {
      contact_whatsapp: "whatsapp",
      contact_email: "email",
      contact_github: "github",
      contact_linkedin: "linkedin",
      contact_twitter: "twitter",
      contact_instagram: "instagram",
    };

    if (directContactMap[intent]) {
      const item = CONTACT_ITEMS.find((c) => c.iconKey === directContactMap[intent]) || CONTACT_ITEMS[0];
      const extraNote =
        item.iconKey === "github" && ghStats
          ? ` (${ghStats.publicRepos} public repos)`
          : "";
      lastOfferRef.current = "contact";
      return {
        intent,
        query: rawText,
        text: byLang(
          `Here is Suraj's ${item.label}${extraNote}. Ask if you'd like another way to reach him!`,
          `Ye raha Suraj ka ${item.label}${extraNote}. Koi aur contact option chahiye to bataiye!`,
          `यह रहा सूरज का ${item.label}${extraNote}। किसी और माध्यम से जुड़ना हो तो बताएं!`
        ),
        contact: item,
      };
    }

    if (intent === "contact_general") {
      const item = CONTACT_ITEMS[contactCursor % CONTACT_ITEMS.length];
      setContactCursor((contactCursor + 1) % CONTACT_ITEMS.length);
      lastOfferRef.current = "contact";
      return {
        intent,
        query: rawText,
        text: byLang(
          `You can reach Suraj on ${item.label}. Say "next" anytime if you'd like another contact option!`,
          `Aap Suraj se ${item.label} par jud sakte hain. Dusra option dekhne ke liye "next" likhein!`,
          `आप सूरज से ${item.label} पर जुड़ सकते हैं। अगला विकल्प देखने के लिए "अगला" लिखें!`
        ),
        contact: item,
      };
    }

    if (intent === "skills") {
      sharedTopicsRef.current.add("skills");
      const ghLangs = ghStats?.languages?.length ? ghStats.languages.join(", ") : "React, Python, JavaScript, Next.js";
      setNextOffer("resume");
      const followUp = lastOfferRef.current === "resume"
        ? byLang("Want to see his resume?", "Kya aap unka resume dekhna chahenge?", "क्या आप उनका रिज्यूमे देखना चाहेंगे?")
        : byLang("Would you like to connect with him?", "Kya aap unse contact karna chahenge?", "क्या आप उनसे संपर्क करना चाहेंगे?");
      return {
        intent,
        query: rawText,
        text: pickNext(`skills_${lang}`, [
          byLang(
            `Suraj blends Full-Stack Web (React, Next.js, Node.js) with Data Science & Agentic AI (Python, MySQL, MongoDB, Docker). Active GitHub stack: ${ghLangs}. ${followUp}`,
            `Suraj ko Full-Stack Web (React, Next.js, Node.js) ke saath Data Science aur Agentic AI (Python, MySQL, MongoDB) me strong command hai. Unke GitHub par ${ghLangs} active hai. ${followUp}`,
            `सूरज को Full-Stack Web (React, Next.js, Node.js) के साथ Data Science और Agentic AI (Python, MySQL, MongoDB) की गहरी समझ है। ${followUp}`
          ),
          byLang(
            `From UI craft in React & Tailwind to backend APIs in Node.js/Python and AI workflows — Suraj ships clean, scalable products. ${followUp}`,
            `Frontend design se lekar Backend APIs aur AI automation tak — Suraj fast aur production-ready products banate hain. ${followUp}`,
            `फ्रंटएंड डिज़ाइन से लेकर बैकएंड और AI ऑटोमेशन तक — सूरज तेज़ और आधुनिक प्रोडक्ट्स बनाते हैं। ${followUp}`
          ),
        ]),
      };
    }

    if (intent === "projects") {
      sharedTopicsRef.current.add("projects");
      const featured = portfolioData.projects.map((p) => p.title).join(", ");
      const repoList = ghStats?.topRepos?.length ? ghStats.topRepos.join(", ") : featured;
      setNextOffer("contact");
      return {
        intent,
        query: rawText,
        text: pickNext(`projects_${lang}`, [
          byLang(
            `Suraj has shipped live projects like ${featured} — focused on clean UI, smooth motion, and real-world utility. Would you like to contact him?`,
            `Suraj ne ${featured} jaise live projects banaye hain jo clean UI aur real-world kaam par focus karte hain. Kya aap unse contact karna chahenge?`,
            `सूरज ने ${featured} जैसे लाइव प्रोजेक्ट्स बनाए हैं। क्या आप उनसे संपर्क करना चाहेंगे?`
          ),
          byLang(
            `On GitHub (${ghStats?.publicRepos || "multiple"} repos), Suraj actively builds with ${ghStats?.languages?.join(", ") || "React & Python"}, including ${repoList}. Want to connect with him?`,
            `GitHub par unke ${ghStats?.publicRepos || "kai"} repos hain (${repoList}). Unse baat karne ke liye "yes" likhein!`,
            `गिटहब पर उनके ${ghStats?.publicRepos || "कई"} प्रोजेक्ट्स हैं (${repoList})। उनसे बात करने के लिए "हाँ" लिखें!`
          ),
        ]),
      };
    }

    if (intent === "about") {
      sharedTopicsRef.current.add("about");
      setNextOffer("projects");
      const followUp = lastOfferRef.current === "resume"
        ? byLang("Want his resume?", "Kya unka resume dikhau?", "क्या आप उनका रिज्यूमे देखना चाहेंगे?")
        : byLang("Want to see his projects or contact him?", "Unke projects dekhna chahenge ya contact karna hai?", "क्या आप उनके प्रोजेक्ट्स देखना या संपर्क करना चाहेंगे?");
      return {
        intent,
        query: rawText,
        text: pickNext(`about_${lang}`, [
          byLang(
            `Suraj is a curious, detail-oriented builder who turns complex ideas into fast, polished products. With ${ghStats?.publicRepos || "consistent"} GitHub projects and strong Agentic AI + Full-Stack skills, he's always ready to ship! ${followUp}`,
            `Suraj ek creative aur detail-oriented developer hain jo mushkil ideas ko fast aur smooth products me badal dete hain. Unke ${ghStats?.publicRepos || "kai"} GitHub projects unki consistency dikhate hain. ${followUp}`,
            `सूरज एक रचनात्मक और मेहनती डेवलपर हैं जो जटिल विचारों को बेहतरीन डिजिटल प्रोडक्ट्स में बदल देते हैं। ${followUp}`
          ),
        ]),
      };
    }

    if (intent === "education") {
      sharedTopicsRef.current.add("education");
      lastOfferRef.current = null;
      const lowerQ = rawText.toLowerCase();
      const eduList = portfolioData.education || [];

      let targetEdu = null;
      if (/(10th|matric|school|khrist)/i.test(lowerQ) && eduList[0]) {
        targetEdu = eduList[0];
      } else if (/(12th|inter|intermediate|sns)/i.test(lowerQ) && eduList[1]) {
        targetEdu = eduList[1];
      } else if (/(adca|kyp|diploma|certif)/i.test(lowerQ) && eduList[2]) {
        targetEdu = eduList[2];
      } else if (/(bca|vgu|college|university|vivekananda)/i.test(lowerQ) && eduList[3]) {
        targetEdu = eduList[3];
      } else if (/(location|map|address|website|site|link|detail|details|more|aur\s+batao|about\s+it|kaisa)/i.test(lowerQ)) {
        targetEdu = lastEduRef.current || eduList[3] || eduList[0];
      }

      const wantsDetails = /(detail|details|more|about\s+it|kaisa|kaisi|describe|explain|aur\s+batao|vishesh|special)/i.test(lowerQ);
      const wantsWebsite = /(website|site|web\s*address|url|link|वेबसाइट)/i.test(lowerQ);
      const wantsLocation = /(location|map|maps|address|लोकेशन)/i.test(lowerQ);

      if (targetEdu) {
        lastEduRef.current = targetEdu;
        const cleanTitle = targetEdu.title.replace(/^\d+-?\s*/, "");
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(targetEdu.institution)}`;
        const hasWebsite = Boolean(targetEdu.website && targetEdu.website !== "#");

        const isKRSchool = /khrist\s*raja/i.test(targetEdu.institution);
        const alumniNote = isKRSchool
          ? byLang(
              " Notably, acclaimed actor Manoj Bajpayee is also an alumnus of K.R. High School, Bettiah (completed his schooling there in the mid-1980s).",
              " Khaas baat ye hai ki famous Bollywood actor Manoj Bajpayee bhi isi K.R. High School, Bettiah se padhkar nikle hain (mid-1980s me)!",
              " खास बात यह है कि प्रसिद्ध अभिनेता मनोज बाजपेयी भी इसी के.आर. हाई स्कूल, बेतिया के पूर्व छात्र रहे हैं (1980 के दशक में)!"
            )
          : "";

        if (!wantsWebsite && !wantsLocation) {
          if (wantsDetails) {
            return {
              intent,
              query: rawText,
              fetchEduUrl: hasWebsite ? targetEdu.website : null,
              eduContext: { ...targetEdu, cleanTitle },
              text: byLang(
                `${targetEdu.institution} (${targetEdu.period}) played a key role in Suraj's ${cleanTitle} journey.${alumniNote} ${targetEdu.description || ""}`,
                `${targetEdu.institution} (${targetEdu.period}) ne Suraj ke ${cleanTitle} safar me ek strong foundation banayi!${alumniNote} ${targetEdu.description || ""}`,
                `${targetEdu.institution} (${targetEdu.period}) ने सूरज की ${cleanTitle} यात्रा में मजबूत नींव रखी।${alumniNote} ${targetEdu.description || ""}`
              ),
            };
          }
          return {
            intent,
            query: rawText,
            text: byLang(
              `Suraj completed his ${cleanTitle} (${targetEdu.period}) from ${targetEdu.institution}.${alumniNote}`,
              `Suraj ne apni ${cleanTitle} (${targetEdu.period}) ${targetEdu.institution} se complete ki hai!${alumniNote}`,
              `सूरज ने अपनी ${cleanTitle} (${targetEdu.period}) ${targetEdu.institution} से पूरी की है।${alumniNote}`
            ),
          };
        }

        return {
          intent,
          query: rawText,
          text: byLang(
            `Here is the ${wantsWebsite && wantsLocation ? "website & location" : wantsWebsite ? "official website" : "Google Maps location"} for ${targetEdu.institution}:`,
            `Ye rahi ${targetEdu.institution} ki ${wantsWebsite && wantsLocation ? "website aur location" : wantsWebsite ? "official website" : "Google Maps location"}:`,
            `यह रही ${targetEdu.institution} की ${wantsWebsite && wantsLocation ? "वेबसाइट और लोकेशन" : wantsWebsite ? "वेबसाइट" : "लोकेशन"}:`
          ),
          educationCard: {
            title: cleanTitle,
            institution: targetEdu.institution,
            period: targetEdu.period,
            website: wantsWebsite && hasWebsite ? targetEdu.website : null,
            mapUrl: wantsLocation ? mapUrl : null,
          },
        };
      }

      const vgu = eduList[3] || eduList[0];
      lastEduRef.current = vgu;
      return {
        intent,
        query: rawText,
        text: pickNext(`education_${lang}`, [
          byLang(
            `Suraj is pursuing his Bachelor of Computer Application (BCA) at Vivekananda Global University (2024–Present), after Matric from Khrist Raja Senior Secondary School, Intermediate from SNS College, and ADCA & KYP.`,
            `Suraj abhi Vivekananda Global University se BCA (2024–Present) kar rahe hain — isse pehle unhone 10th Khrist Raja School (Bettiah) aur 12th SNS College (Motihari) se kiya hai.`,
            `सूरज अभी विवेकानंद ग्लोबल यूनिवर्सिटी से BCA (2024–वर्तमान) कर रहे हैं, और उन्होंने 10वीं ख्रिस्त राजा स्कूल व 12वीं SNS कॉलेज से की है।`
          ),
        ]),
      };
    }

    if (intent === "appreciation") {
      lastOfferRef.current = null;
      // Auto-reinforce the previous bot answer when user says "good", "nice", "thanks", etc.
      const lastBot = [...messages].reverse().find((m) => m.sender === "bot" && m.query && m.intent && m.intent !== "fallback");
      if (lastBot) {
        learnFromInteraction(lastBot.query, lastBot.intent, true);
      }
      return {
        intent,
        query: rawText,
        text: pickNext(`appreciation_${lang}`, [
          byLang(
            `Thank you! 😊 Glad that helped — feel free to ask anything else!`,
            `Shukriya! 😊 Khushi hui ki jawab pasand aaya — koi aur sawal ho to zaroor puchein!`,
            `धन्यवाद! 😊 खुशी हुई कि यह मददगार रहा — कोई और सवाल हो तो ज़रूर पूछें!`
          ),
          byLang(
            `You're welcome! ✨ Always here if you need more info about Suraj.`,
            `Aapka swagat hai! ✨ Suraj ke baare me kuch aur jaanna ho to bataiye.`,
            `आपका स्वागत है! ✨ सूरज के बारे में कुछ और जानना हो तो बताएं।`
          ),
        ]),
      };
    }

    if (kbHit) {
      return {
        intent: "kb_match",
        query: rawText,
        text: kbHit.answer,
      };
    }

    lastOfferRef.current = null;
    return {
      intent: "fallback",
      query: rawText,
      text: pickNext(`fallback_${lang}`, [
        byLang(
          `I can tell you about Suraj's skills, projects, personality, share his Resume PDF right here, or connect you with him step-by-step. Want to see his resume?`,
          `Main aapko Suraj ki skills, projects, nature ke baare me bata sakti hu, yahin Resume PDF de sakti hu, ya unse contact kara sakti hu. Kya unka resume dikhau?`,
          `मैं आपको सूरज की स्किल्स, प्रोजेक्ट्स के बारे में बता सकती हूँ, यहीं रिज्यूमे दे सकती हूँ या उनसे संपर्क करा सकती हूँ। क्या मैं उनका रिज्यूमे दिखाऊं?`
        ),
      ]),
    };
  };

  const executeAdminAction = async (msgId, action, pendingFile = null) => {
    let token = "";
    let sessionSecret = "";
    try {
      sessionSecret = window.sessionStorage.getItem(ADMIN_SESSION_KEY) || "";
      token = window.localStorage.getItem(ADMIN_TOKEN_KEY) || "";
    } catch {
      token = "";
      sessionSecret = "";
    }
    if (!sessionSecret && !token) return;

    setAdminBusy(true);
    try {
      const prepareNextData = async (latest) => {
        let nextData = latest;
        const pendingFiles = [];
        let commitMessage = action.commitMessage || "chore(anya-admin): update portfolio";

        if (pendingFile) {
          const safeName = pendingFile.targetName.replace(/[^a-zA-Z0-9._-]/g, "-");
          const base64 = await fileToBase64(pendingFile.file);
          pendingFiles.push({ repoPath: `${PUBLIC_DIR_PATH}/${safeName}`, base64 });

          nextData = structuredClone(latest);
          if (pendingFile.uploadKind === "resume") {
            const nowLabel = new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" });
            if (nextData.resumes?.[0]) {
              nextData.resumes[0] = { ...nextData.resumes[0], fileName: "Resume.pdf", date: nowLabel };
            }
            commitMessage = "chore(anya-admin): update Resume.pdf";
          } else if (pendingFile.uploadKind === "hero_image") {
            const idx = pendingFile.slideIndex || 0;
            if (nextData.heroSlides?.[idx]) {
              nextData.heroSlides[idx] = { ...nextData.heroSlides[idx], img: `/${safeName}` };
            }
            commitMessage = `chore(anya-admin): update hero slide ${idx + 1} photo`;
          }
        } else if (action.apply) {
          nextData = action.apply(latest);
        }

        return { nextData, pendingFiles, commitMessage };
      };

      let res;
      if (sessionSecret) {
        try {
          const getRes = await fetch("/api/admin-publish", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "get", secret: sessionSecret }),
          });
          const getJson = await getRes.json();
          if (!getRes.ok || !getJson.ok) {
            throw new Error(getJson.error || "Failed to load data from /api/admin-publish");
          }
          const { nextData, pendingFiles, commitMessage } = await prepareNextData(getJson.data);
          const pubRes = await fetch("/api/admin-publish", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "publish",
              secret: sessionSecret,
              data: nextData,
              pendingFiles,
              commitMessage,
            }),
          });
          const pubJson = await pubRes.json();
          if (!pubRes.ok || !pubJson.ok) {
            throw new Error(pubJson.error || "Failed to publish via /api/admin-publish");
          }
          res = pubJson;
        } catch (apiErr) {
          if (!token) throw apiErr;
          const latest = await fetchLatestPortfolioData(token);
          const { nextData, pendingFiles, commitMessage } = await prepareNextData(latest);
          res = await publishToGitHub({ token, data: nextData, pendingFiles, commitMessage });
        }
      } else {
        const latest = await fetchLatestPortfolioData(token);
        const { nextData, pendingFiles, commitMessage } = await prepareNextData(latest);
        res = await publishToGitHub({ token, data: nextData, pendingFiles, commitMessage });
      }

      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, adminAction: { ...m.adminAction, status: "done", commitUrl: res.commitUrl } } : m)),
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: `Done! ✅ GitHub par commit ho gaya hai — Vercel ~30-60s me auto-deploy kar dega.`,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, adminAction: { ...m.adminAction, status: "error", error: err.message } } : m)),
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: `Update fail ho gaya: ${err.message}`,
        },
      ]);
    } finally {
      setAdminBusy(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isReplying) return;

    const userMsg = { id: `u-${Date.now()}`, sender: "user", text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    // Secret-word session unlock ("Hello Chand")
    const inputHash = await sha256Hex(trimmed);
    if (inputHash === SECRET_HASH) {
      try {
        window.sessionStorage.setItem(ADMIN_SESSION_KEY, trimmed);
      } catch {
        // ignore
      }
      setHasAdminToken(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now() + 1}`,
          sender: "bot",
          text: "Welcome back, Suraj! 🔓 Admin Mode is now active for this session only. Tell me what you want to update, delete, enable/disable, or upload!",
        },
      ]);
      return;
    }

    // Session lock command
    if (/^(lock admin|admin lock|admin band karo|logout admin)$/i.test(trimmed)) {
      try {
        window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
      } catch {
        // ignore
      }
      setHasAdminToken(Boolean(window.localStorage.getItem(ADMIN_TOKEN_KEY)));
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now() + 1}`,
          sender: "bot",
          text: "Admin Mode locked for this session. 🔒",
        },
      ]);
      return;
    }

    // Owner Admin Mode check
    if (isLikelyAdminCommand(trimmed)) {
      let sessionSecret = "";
      let token = "";
      try {
        sessionSecret = window.sessionStorage.getItem(ADMIN_SESSION_KEY) || "";
        token = window.localStorage.getItem(ADMIN_TOKEN_KEY) || "";
      } catch {
        sessionSecret = "";
        token = "";
      }

      if (!sessionSecret && !token) {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now() + 1}`,
            sender: "bot",
            text: "Ye sirf Suraj (Owner) ke liye hai! 🔒 Admin Mode unlock karne ke liye apna secret word bolein.",
          },
        ]);
        return;
      }

      const action = parseAdminCommand(trimmed);
      if (action) {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now() + 1}`,
            sender: "bot",
            text: action.type === "upload" ? action.summary : `Confirm karein — main ye change kar dungi:`,
            adminAction: { ...action, status: "pending" },
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now() + 1}`,
          sender: "bot",
          text: `Samajh nahi aaya — try karein: "add skill TypeScript in Frontend", "disable skills section", "delete hero slide 2", "upload new resume", ya /admin kholein.`,
        },
      ]);
      return;
    }

    const lang = detectLanguage(trimmed);

    // Previous-answer language conversion ("give me in english", "hindi me batao", "in hinglish")
    const langSwitchMatch = trimmed.match(
      /^(?:(?:give|tell|say|convert|translate|write|show|batao|bhejo|likho)\s+(?:me\s+|it\s+|this\s+|previous\s+answer\s+)?)?(?:in|me|mein|to)\s+(english|hindi|hinglish|spanish|french|bengali|marathi|tamil|arabic)\b/i
    ) || trimmed.match(/^(english|hindi|hinglish)\s+(?:me|mein)\s*(?:batao|do|likho|chahiye)?$/i);

    if (langSwitchMatch) {
      const targetRaw = langSwitchMatch[1].toLowerCase();
      const targetCode =
        targetRaw === "english"
          ? "en"
          : targetRaw === "hindi"
            ? "hi"
            : targetRaw === "hinglish"
              ? "hinglish"
              : targetRaw.slice(0, 2);

      const lastBot = [...messages]
        .reverse()
        .find((m) => m.sender === "bot" && m.text && m.id !== "welcome");

      if (lastBot) {
        if (lastBot.query && lastBot.intent && ["en", "hi", "hinglish"].includes(targetCode)) {
          const converted = buildBotReply(lastBot.query, targetCode, lastBot.intent);
          setMessages((prev) => [...prev, { id: `b-${Date.now() + 1}`, sender: "bot", ...converted }]);
          return;
        }
        setIsReplying(true);
        try {
          const { text: translated } = await translateText(lastBot.text, targetCode === "hinglish" ? "hi" : targetCode, "auto");
          setMessages((prev) => [
            ...prev,
            { id: `b-${Date.now() + 1}`, sender: "bot", text: translated, query: lastBot.query, intent: lastBot.intent },
          ]);
        } catch {
          setMessages((prev) => [...prev, { id: `b-${Date.now() + 1}`, sender: "bot", text: lastBot.text }]);
        } finally {
          setIsReplying(false);
        }
        return;
      }
    }

    // Native fast path for English, Hinglish, and Hindi
    if (lang === "en" || lang === "hinglish" || lang === "hi") {
      const { confidence } = classifyMessage(trimmed);
      if (lang !== "en" || confidence >= 0.25) {
        // If user asked for more details about a school/college, enrich from /api/edu-info if available
        const isEduDetailFollowUp =
          lastEduRef.current &&
          /\b(detail|details|more|aur\s+batao|kaisa|about\s+it|explain)\b/i.test(trimmed) &&
          !/\b(project|skill|resume|suraj|anya)\b/i.test(trimmed);
        const reply = buildBotReply(trimmed, lang, isEduDetailFollowUp ? "education" : null);

        if (reply.fetchEduUrl) {
          setIsReplying(true);
          try {
            const r = await fetch(`/api/edu-info?url=${encodeURIComponent(reply.fetchEduUrl)}`);
            if (r.ok) {
              const info = await r.json();
              if (info?.ok && (info.description || info.title)) {
                const siteNote = info.description || info.title;
                reply.text = `${reply.text} (${siteNote})`;
              }
            }
          } catch {
            // Keep graceful portfolioData-based positive summary
          } finally {
            setIsReplying(false);
          }
        }

        setMessages((prev) => [...prev, { id: `b-${Date.now() + 1}`, sender: "bot", ...reply }]);
        return;
      }
    }

    // Multilingual auto-translate path for any other language (Spanish, French, Bengali, Marathi, Arabic, etc.)
    setIsReplying(true);
    try {
      const { text: enQuery, detectedLang } = await translateText(trimmed, "en", "auto");
      const reply = buildBotReply(enQuery, "en");
      if (detectedLang && detectedLang !== "en" && detectedLang !== "auto") {
        const { text: localizedReply } = await translateText(reply.text, detectedLang, "en");
        reply.text = localizedReply;
      }
      setMessages((prev) => [...prev, { id: `b-${Date.now() + 1}`, sender: "bot", ...reply }]);
    } catch {
      const reply = buildBotReply(trimmed, "en");
      setMessages((prev) => [...prev, { id: `b-${Date.now() + 1}`, sender: "bot", ...reply }]);
    } finally {
      setIsReplying(false);
    }
  };

  return (
    <motion.div
      ref={widgetRef}
      drag
      dragConstraints={dragBounds}
      dragMomentum={false}
      dragElastic={0.05}
      onDragStart={() => {
        wasDraggedRef.current = true;
      }}
      onDragEnd={() => {
        updatePopupPlacement();
        setTimeout(() => {
          wasDraggedRef.current = false;
        }, 120);
      }}
      className="fixed bottom-5 right-5 z-[9999] h-32 w-24 sm:bottom-6 sm:right-6 sm:h-36 sm:w-28"
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: popupPlacement.openDown ? -14 : 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: popupPlacement.openDown ? -10 : 10, scale: 0.95 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className={`absolute flex max-h-[75vh] w-[calc(100vw-2.5rem)] max-w-[330px] flex-col overflow-hidden rounded-3xl border border-rose-300/40 bg-white/95 text-slate-900 shadow-[0_20px_55px_rgba(0,0,0,0.22)] backdrop-blur-2xl dark:border-rose-500/25 dark:bg-zinc-950/95 dark:text-white dark:shadow-[0_20px_60px_rgba(127,29,29,0.38)] ${
              popupPlacement.openDown ? "top-full mt-3" : "bottom-full mb-3"
            } ${popupPlacement.openLeftAligned ? "left-0" : "right-0"}`}
          >
              {/* Compact Header */}
              <div className="flex items-center justify-between border-b border-rose-200/60 bg-gradient-to-r from-rose-50 via-white to-rose-50/70 px-3.5 py-2.5 dark:border-rose-900/40 dark:from-rose-950/70 dark:via-zinc-950 dark:to-black">
                <div className="flex items-center gap-2.5">
                  <div className="relative flex h-11 w-11 shrink-0 items-end justify-center">
                    {/* Back 3D Beveled Squircle Frame (smaller than character so head pops out!) */}
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 h-9 w-9 rounded-2xl bg-gradient-to-br from-rose-400/85 via-pink-500/45 to-amber-200/80 p-[1.5px] shadow-[0_8px_18px_rgba(225,29,72,0.42)]"
                    >
                      <span className="block h-full w-full rounded-[calc(1rem-1.5px)] bg-gradient-to-b from-rose-950/95 via-zinc-900 to-black shadow-[inset_0_2px_5px_rgba(255,255,255,0.22),inset_0_-5px_8px_rgba(0,0,0,0.8)]" />
                    </span>

                    {/* Character taller than frame — clipped only at bottom edge so head/headphones pop out in 3D */}
                    <span className="relative z-10 flex h-12 w-11 items-end justify-center overflow-hidden rounded-b-2xl">
                      <img
                        src="/anya-header-avatar.png?v=2"
                        alt="Anya"
                        className="h-11 w-11 max-w-none translate-y-0.5 object-contain object-bottom"
                      />
                    </span>

                    {/* Front Lower Rim Arc over waist for 3D emerging depth */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 z-20 h-4 w-9 rounded-b-2xl border-x-[1.5px] border-b-[1.5px] border-rose-300/85"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-bold tracking-tight text-slate-900 dark:text-white">Anya</p>
                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-300/90">
                      Suraj&apos;s Personal Assistant • {getTrainingProgress(Boolean(ghStats))}% Trained
                      {hasAdminToken ? " • Admin" : ""}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close assistant"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-rose-200/80 bg-white text-slate-600 transition hover:bg-rose-600 hover:text-white dark:border-rose-800/50 dark:bg-zinc-900 dark:text-rose-200 dark:hover:bg-rose-600"
                >
                  <FaTimes size={12} />
                </button>
              </div>

              {/* Chat Messages */}
              <div ref={bodyRef} className="max-h-64 space-y-2.5 overflow-y-auto p-3.5">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}>
                    <div className={`flex max-w-[92%] items-end gap-1.5 ${msg.sender === "user" ? "flex-row-reverse" : "flex-row"}`}>
                      {msg.sender === "bot" && (
                        <span className="flex h-6 w-6 shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-tr from-rose-500/80 via-pink-400/60 to-amber-200/70 p-[1px] shadow-sm">
                          <span className="flex h-full w-full items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-rose-950 to-black">
                            <img
                              src="/anya-header-avatar.png?v=2"
                              alt="Anya"
                              className="h-5.5 w-5.5 object-contain object-bottom"
                            />
                          </span>
                        </span>
                      )}
                      <div
                        className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                          msg.sender === "user"
                            ? "bg-gradient-to-r from-red-600 to-rose-500 text-white"
                            : "border border-rose-200/60 bg-rose-50/75 text-slate-800 dark:border-rose-900/40 dark:bg-rose-950/35 dark:text-rose-100"
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>

                    {msg.contact && (
                      <a
                        href={msg.contact.href}
                        target={msg.contact.href.startsWith("http") ? "_blank" : undefined}
                        rel={msg.contact.href.startsWith("http") ? "noreferrer" : undefined}
                        className="mt-1.5 flex w-[85%] items-center gap-2.5 rounded-2xl border border-rose-300/60 bg-white px-3 py-2 text-xs shadow-sm transition hover:border-rose-500 dark:border-rose-700/40 dark:bg-zinc-900 dark:hover:border-rose-500"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300">
                          <msg.contact.icon size={13} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-900 dark:text-white">{msg.contact.label}</p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-gray-400">{msg.contact.value}</p>
                        </div>
                      </a>
                    )}

                    {msg.educationCard && (
                      <div className="mt-1.5 w-[88%] space-y-2 rounded-2xl border border-rose-300/60 bg-white p-2.5 text-xs shadow-sm dark:border-rose-700/40 dark:bg-zinc-900">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{msg.educationCard.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-gray-400">
                            {msg.educationCard.institution} • {msg.educationCard.period}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {msg.educationCard.website && (
                            <a
                              href={msg.educationCard.website}
                              target="_blank"
                              rel="noreferrer"
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white"
                            >
                              <FaGlobe size={10} /> Website
                            </a>
                          )}
                          {msg.educationCard.mapUrl && (
                            <a
                              href={msg.educationCard.mapUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-300/60 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:border-rose-700/50 dark:text-rose-300"
                            >
                              <FaMapMarkerAlt size={10} /> Maps Location
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {msg.resume && (
                      <div className="mt-1.5 w-[85%] space-y-2 rounded-2xl border border-rose-300/60 bg-white p-2.5 text-xs shadow-sm dark:border-rose-700/40 dark:bg-zinc-900">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-600 dark:text-red-400">
                            <FaFilePdf size={14} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-bold text-slate-900 dark:text-white">{msg.resume.name}</p>
                            <p className="text-[11px] text-slate-500 dark:text-gray-400">{msg.resume.date} • PDF</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <a
                            href={`/${msg.resume.fileName}`}
                            download
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white"
                          >
                            <FaDownload size={10} /> Download
                          </a>
                          <a
                            href="#resume"
                            onClick={() => setIsOpen(false)}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-300/60 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:border-rose-700/50 dark:text-rose-300"
                          >
                            <FaEye size={10} /> View
                          </a>
                        </div>
                      </div>
                    )}

                    {msg.adminAction && (
                      <div className="mt-1.5 w-[88%] space-y-2 rounded-2xl border border-rose-400/50 bg-white p-2.5 text-xs shadow-sm dark:border-rose-700/50 dark:bg-zinc-900">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-300">
                          <FaShieldAlt size={11} /> Owner Admin Action
                        </div>
                        <p className="text-[11px] text-slate-700 dark:text-gray-200">{msg.adminAction.summary}</p>

                        {msg.adminAction.status === "pending" && msg.adminAction.type === "patch" && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={adminBusy}
                              onClick={() => executeAdminAction(msg.id, msg.adminAction)}
                              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                            >
                              <FaCheck size={10} /> {adminBusy ? "Publishing..." : "Confirm & Publish"}
                            </button>
                            <button
                              type="button"
                              disabled={adminBusy}
                              onClick={() =>
                                setMessages((prev) =>
                                  prev.map((m) =>
                                    m.id === msg.id ? { ...m, adminAction: { ...m.adminAction, status: "cancelled" } } : m
                                  )
                                )
                              }
                              className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:border-zinc-700 dark:text-gray-300"
                            >
                              Cancel
                            </button>
                          </div>
                        )}

                        {msg.adminAction.status === "pending" && msg.adminAction.type === "upload" && (
                          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-3 py-1.5 text-[11px] font-bold text-white">
                            <FaCloudUploadAlt size={13} />
                            {adminBusy ? "Uploading..." : msg.adminAction.uploadKind === "resume" ? "Choose Resume PDF" : "Choose Photo"}
                            <input
                              type="file"
                              accept={msg.adminAction.uploadKind === "resume" ? "application/pdf" : "image/*"}
                              className="hidden"
                              disabled={adminBusy}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const ext = file.name.split(".").pop() || "jpg";
                                const targetName =
                                  msg.adminAction.uploadKind === "resume"
                                    ? "Resume.pdf"
                                    : `uploads-hero-${(msg.adminAction.slideIndex || 0) + 1}-${Date.now()}.${ext}`;
                                executeAdminAction(msg.id, msg.adminAction, {
                                  file,
                                  targetName,
                                  uploadKind: msg.adminAction.uploadKind,
                                  slideIndex: msg.adminAction.slideIndex || 0,
                                });
                              }}
                            />
                          </label>
                        )}

                        {msg.adminAction.status === "done" && (
                          <a
                            href={msg.adminAction.commitUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-[11px] font-semibold text-emerald-500 underline"
                          >
                            ✓ Published to GitHub (View Commit)
                          </a>
                        )}
                        {msg.adminAction.status === "cancelled" && (
                          <span className="text-[11px] text-slate-400">Cancelled</span>
                        )}
                      </div>
                    )}

                    {msg.sender === "bot" && msg.query && msg.intent && msg.intent !== "fallback" && !msg.liked && !msg.disliked && (
                      <div className="mt-1 flex items-center gap-2.5 px-1">
                        <button
                          type="button"
                          onClick={() => {
                            learnFromInteraction(msg.query, msg.intent, true);
                            setLearnedCount(getLearnedCount());
                            setMessages((prev) =>
                              prev.map((m) => (m.id === msg.id ? { ...m, liked: true } : m))
                            );
                          }}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-400 transition hover:text-emerald-500 dark:text-gray-500 dark:hover:text-emerald-400"
                          title="Mark answer as helpful"
                        >
                          <FaThumbsUp size={9} /> Helpful
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            learnFromInteraction(msg.query, msg.intent, false);
                            setLearnedCount(getLearnedCount());
                            setMessages((prev) =>
                              prev.map((m) => (m.id === msg.id ? { ...m, disliked: true } : m))
                            );
                          }}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-400 transition hover:text-rose-500 dark:text-gray-500 dark:hover:text-rose-400"
                          title="Correct Anya if answer was wrong"
                        >
                          <FaThumbsDown size={9} /> Wrong
                        </button>
                      </div>
                    )}
                    {msg.liked && (
                      <span className="mt-1 px-1 text-[10px] font-medium text-emerald-500">
                        ✓ Learned
                      </span>
                    )}
                    {msg.disliked && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const customAns = (teachInputs[msg.id] || "").trim();
                          if (!customAns) return;
                          teachCustomQA(msg.query, customAns);
                          setLearnedCount(getLearnedCount());
                          setTeachInputs((prev) => ({ ...prev, [msg.id]: "" }));
                          setMessages((prev) => [
                            ...prev.map((m) =>
                              m.id === msg.id ? { ...m, disliked: false, liked: true } : m
                            ),
                            {
                              id: `b-${Date.now()}`,
                              sender: "bot",
                              text: `Got it! 🧠 I've learned this permanently: "${customAns}"`,
                            },
                          ]);
                        }}
                        className="mt-1.5 flex w-[88%] items-center gap-1.5 rounded-xl border border-rose-300/60 bg-white px-2.5 py-1.5 dark:border-rose-700/50 dark:bg-zinc-900"
                      >
                        <input
                          type="text"
                          value={teachInputs[msg.id] || ""}
                          onChange={(e) =>
                            setTeachInputs((prev) => ({ ...prev, [msg.id]: e.target.value }))
                          }
                          placeholder="Type the right answer to teach Anya..."
                          style={{ backgroundColor: "transparent" }}
                          className="min-w-0 flex-1 bg-transparent text-[11px] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-gray-400"
                        />
                        <button
                          type="submit"
                          className="shrink-0 rounded-lg bg-gradient-to-r from-red-600 to-rose-500 px-2.5 py-1 text-[10px] font-bold text-white"
                        >
                          Teach
                        </button>
                      </form>
                    )}
                  </div>
                ))}
                {isReplying && (
                  <div className="flex items-start">
                    <div className="rounded-2xl border border-rose-200/60 bg-rose-50/75 px-3 py-2 text-xs text-rose-600 dark:border-rose-900/40 dark:bg-rose-950/35 dark:text-rose-300">
                      Typing...
                    </div>
                  </div>
                )}
              </div>

              {/* Message Input */}
              <form
                onSubmit={handleSend}
                className="border-t border-rose-200/60 bg-white/90 p-2.5 dark:border-rose-900/40 dark:bg-zinc-950/95"
              >
                <div className="flex items-center gap-2 rounded-2xl border border-rose-200/70 bg-slate-100/90 px-3 py-1.5 focus-within:border-rose-500 dark:border-rose-800/40 dark:bg-zinc-900">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask skills, resume, or contact..."
                    style={{ backgroundColor: "transparent" }}
                    className="min-w-0 flex-1 border-none bg-transparent py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-gray-400"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-red-600 to-rose-500 text-white shadow-sm transition hover:scale-105 hover:opacity-95"
                  >
                    <FaPaperPlane size={10} />
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3D Pop-Out Circular Portal Trigger */}
        <motion.button
          type="button"
          onClick={() => {
            if (wasDraggedRef.current) return;
            setIsOpen((current) => !current);
          }}
          whileHover={{ scale: 1.07, y: -4 }}
          whileTap={{ scale: 0.95 }}
          className="group relative flex h-32 w-24 cursor-grab touch-none items-end justify-center bg-transparent p-0 focus:outline-none active:cursor-grabbing sm:h-36 sm:w-28"
          aria-label="Toggle or drag assistant"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 h-20 w-20 rounded-full bg-gradient-to-tr from-rose-600/45 via-red-500/25 to-amber-300/30 blur-xl transition-transform duration-500 group-hover:scale-110 sm:h-24 sm:w-24"
          />

          <span
            aria-hidden="true"
            className="absolute bottom-0 h-20 w-20 rounded-full bg-gradient-to-tr from-rose-700 via-rose-400/75 to-amber-200/75 p-[2px] shadow-[0_16px_36px_rgba(0,0,0,0.6),0_8px_24px_rgba(225,29,72,0.45)] sm:h-24 sm:w-24"
          >
            <span className="block h-full w-full rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,228,230,0.35),rgba(136,19,55,0.9)_52%,rgba(12,10,14,0.98)_100%)] shadow-[inset_0_-10px_18px_rgba(0,0,0,0.8)]" />
          </span>

          <span className="relative z-10 flex h-32 w-24 items-end justify-center overflow-hidden rounded-b-full sm:h-36 sm:w-28">
            <img
              src="/chatbot-avatar.png?v=3"
              alt="Anya — Suraj's Personal Assistant"
              draggable={false}
              className="h-32 w-auto max-w-none translate-y-1 select-none object-contain object-bottom sm:h-36"
              style={{
                WebkitMaskImage: "linear-gradient(to bottom, black 78%, transparent 100%)",
                maskImage: "linear-gradient(to bottom, black 78%, transparent 100%)",
              }}
            />
          </span>

          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 z-20 h-10 w-20 rounded-b-full border-x-2 border-b-2 border-rose-300/80 bg-gradient-to-t from-black/75 via-rose-950/35 to-transparent sm:h-12 sm:w-24"
          />
        </motion.button>
      </motion.div>
  );
}

export default memo(ChatBot);
