import { useEffect, useState } from "react";
import {
  FaCheckCircle,
  FaCloudUploadAlt,
  FaExternalLinkAlt,
  FaGithub,
  FaImage,
  FaKey,
  FaLock,
  FaPlus,
  FaSignOutAlt,
  FaSyncAlt,
  FaTrash,
} from "react-icons/fa";
import initialData from "../data/portfolioData.json";
import {
  PUBLIC_DIR_PATH,
  fetchLatestPortfolioData,
  fileToBase64,
  publishToGitHub,
  verifyGitHubToken,
} from "../utils/githubSync";

const TOKEN_STORAGE_KEY = "suraj_portfolio_gh_token";

const TABS = [
  { id: "hero", label: "Hero" },
  { id: "about", label: "About" },
  { id: "skills", label: "Skills" },
  { id: "education", label: "Education" },
  { id: "projects", label: "Projects" },
  { id: "contact", label: "Contact" },
  { id: "resume", label: "Resume" },
];

const COLOR_PRESETS = [
  { label: "Blue", value: "from-blue-600 to-blue-400" },
  { label: "Red", value: "from-red-600 to-red-400" },
  { label: "Orange", value: "from-orange-600 to-orange-400" },
  { label: "Green", value: "from-green-600 to-green-400" },
  { label: "Cyan", value: "from-cyan-600 to-cyan-400" },
  { label: "Purple", value: "from-purple-600 to-purple-400" },
  { label: "Yellow", value: "from-yellow-600 to-yellow-400" },
  { label: "Gray", value: "from-gray-600 to-gray-400" },
];

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "-");
}

function InputField({ label, value, onChange, placeholder = "", type = "text", isDark }) {
  return (
    <label className="block space-y-1.5">
      <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? "text-gray-300" : "text-slate-600"}`}>
        {label}
      </span>
      <input
        type={type}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
          isDark
            ? "border-red-900/40 bg-zinc-900/90 text-white placeholder:text-gray-500 focus:border-red-500"
            : "border-red-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-red-500"
        }`}
      />
    </label>
  );
}

function TextAreaField({ label, value, onChange, rows = 3, isDark }) {
  return (
    <label className="block space-y-1.5">
      <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? "text-gray-300" : "text-slate-600"}`}>
        {label}
      </span>
      <textarea
        rows={rows}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
          isDark
            ? "border-red-900/40 bg-zinc-900/90 text-white placeholder:text-gray-500 focus:border-red-500"
            : "border-red-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-red-500"
        }`}
      />
    </label>
  );
}

export default function AdminPage({ theme }) {
  const isDark = theme === "dark";
  const [token, setToken] = useState(() => {
    try {
      return window.localStorage.getItem(TOKEN_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [tokenInput, setTokenInput] = useState("");
  const [authStatus, setAuthStatus] = useState({ verified: false, checking: false, error: "" });

  const [activeTab, setActiveTab] = useState("hero");
  const [data, setData] = useState(() => structuredClone(initialData));
  const [pendingFiles, setPendingFiles] = useState([]);
  const [commitMessage, setCommitMessage] = useState("chore(portfolio): update from mobile admin");
  const [syncing, setSyncing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    const init = async () => {
      setAuthStatus({ verified: false, checking: true, error: "" });
      try {
        const info = await verifyGitHubToken(token);
        if (!info.canPush) {
          throw new Error("Token does not have write (Contents: Read and write) permission.");
        }
        const latest = await fetchLatestPortfolioData(token);
        if (!cancelled) {
          setData(latest);
          setAuthStatus({ verified: true, checking: false, error: "" });
        }
      } catch (err) {
        if (!cancelled) {
          setAuthStatus({ verified: false, checking: false, error: err.message || "Invalid token" });
        }
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleConnectToken = (e) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    try {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, cleaned);
    } catch {
      // ignore storage failure
    }
    setToken(cleaned);
    setTokenInput("");
  };

  const handleDisconnect = () => {
    try {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
    setToken("");
    setAuthStatus({ verified: false, checking: false, error: "" });
    setPendingFiles([]);
    setPublishResult(null);
  };

  const handleReloadFromGitHub = async () => {
    if (!token) return;
    setSyncing(true);
    setErrorMsg("");
    try {
      const latest = await fetchLatestPortfolioData(token);
      setData(latest);
      setPendingFiles([]);
    } catch (err) {
      setErrorMsg(err.message || "Failed to fetch latest data from GitHub.");
    } finally {
      setSyncing(false);
    }
  };

  const queueFileUpload = async (file, targetName) => {
    if (!file) return null;
    const safeName = sanitizeFileName(targetName || file.name);
    const base64 = await fileToBase64(file);
    const repoPath = `${PUBLIC_DIR_PATH}/${safeName}`;
    const publicPath = `/${safeName}`;

    setPendingFiles((prev) => [
      ...prev.filter((item) => item.repoPath !== repoPath),
      { repoPath, publicPath, fileName: safeName, base64, previewUrl: URL.createObjectURL(file) },
    ]);

    return { safeName, publicPath };
  };

  const handlePublish = async () => {
    setPublishing(true);
    setErrorMsg("");
    setPublishResult(null);
    try {
      const result = await publishToGitHub({
        token,
        data,
        pendingFiles,
        commitMessage: commitMessage.trim() || "chore(portfolio): update from mobile admin",
      });
      setPendingFiles([]);
      setPublishResult(result);
    } catch (err) {
      setErrorMsg(err.message || "Failed to publish changes to GitHub.");
    } finally {
      setPublishing(false);
    }
  };

  const cardClass = `rounded-2xl border p-4 sm:p-5 space-y-4 ${
    isDark
      ? "border-red-900/40 bg-zinc-950/90 text-white"
      : "border-red-200/80 bg-white/95 text-slate-900 shadow-sm"
  }`;

  if (!token || !authStatus.verified) {
    return (
      <section className="min-h-screen px-4 pb-20 pt-28 sm:px-6">
        <div className="mx-auto max-w-lg">
          <div className={cardClass}>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-red-500 text-white">
                <FaLock size={18} />
              </div>
              <div>
                <h1 className="text-xl font-black">Mobile Portfolio Admin</h1>
                <p className={`text-xs ${isDark ? "text-gray-400" : "text-slate-500"}`}>
                  Direct GitHub + Vercel Sync
                </p>
              </div>
            </div>

            {authStatus.checking ? (
              <p className="text-sm text-red-400">Verifying GitHub token...</p>
            ) : (
              <>
                <p className={`text-sm leading-relaxed ${isDark ? "text-gray-300" : "text-slate-600"}`}>
                  Apne phone se portfolio ke text, images, skills, projects aur resume update karne ke liye apna{" "}
                  <strong>GitHub Fine-Grained Token</strong> paste karein. Ye token sirf aapke phone ke browser me save
                  rahega.
                </p>

                <div
                  className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                    isDark ? "border-red-900/30 bg-black/40 text-gray-300" : "border-red-100 bg-red-50/70 text-slate-700"
                  }`}
                >
                  <p className="font-bold text-red-400">Token kaise banayein (sirf 1 baar):</p>
                  <p>1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens</p>
                  <p>2. Repository access: Only select repositories → <strong>SurajPortfolio</strong></p>
                  <p>3. Permissions → Repository permissions → <strong>Contents: Read and write</strong></p>
                </div>

                {authStatus.error && (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                    {authStatus.error}
                  </div>
                )}

                <form onSubmit={handleConnectToken} className="space-y-3">
                  <InputField
                    label="GitHub Personal Access Token"
                    type="password"
                    value={tokenInput}
                    onChange={setTokenInput}
                    placeholder="github_pat_..."
                    isDark={isDark}
                  />
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/25 transition hover:opacity-95"
                  >
                    <FaKey /> Connect & Open Admin
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-screen px-3 pb-36 pt-24 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black sm:text-3xl">
              Portfolio <span className="text-red-500">Admin</span>
            </h1>
            <p className={`text-xs ${isDark ? "text-gray-400" : "text-slate-500"}`}>
              Edit on phone → Single commit to GitHub → Auto-deploy on Vercel
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReloadFromGitHub}
              disabled={syncing}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                isDark
                  ? "border-red-900/40 bg-zinc-900 text-gray-200 hover:border-red-500"
                  : "border-red-200 bg-white text-slate-700 hover:border-red-400"
              }`}
            >
              <FaSyncAlt className={syncing ? "animate-spin" : ""} /> Sync
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400"
            >
              <FaSignOutAlt /> Lock
            </button>
          </div>
        </div>

        {/* Publish status banners */}
        {errorMsg && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
            {errorMsg}
          </div>
        )}

        {publishResult && (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm space-y-2">
            <div className="flex items-center gap-2 font-bold text-emerald-400">
              <FaCheckCircle /> Published to GitHub! Vercel auto-deploy started (~30–60 sec).
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <a
                href={publishResult.commitUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 underline"
              >
                <FaGithub /> View Commit <FaExternalLinkAlt size={10} />
              </a>
              <a
                href="https://suraj-portfolio-blue.vercel.app"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 underline"
              >
                Open Live Site <FaExternalLinkAlt size={10} />
              </a>
            </div>
          </div>
        )}

        {/* Scrollable Mobile Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                activeTab === tab.id
                  ? "bg-gradient-to-r from-red-600 to-red-500 text-white shadow-md shadow-red-600/25"
                  : isDark
                    ? "border border-red-900/40 bg-zinc-900 text-gray-300"
                    : "border border-red-200 bg-white text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* HERO TAB */}
        {activeTab === "hero" && (
          <div className="space-y-4">
            {data.heroSlides.map((slide, idx) => {
              const queued = pendingFiles.find((f) => f.publicPath === slide.img);
              return (
                <div key={slide.id || idx} className={cardClass}>
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-red-400">Slide #{idx + 1}</h2>
                    {data.heroSlides.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-xs text-red-400 hover:underline flex items-center gap-1"
                      >
                        <FaTrash /> Remove
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <img
                      src={queued?.previewUrl || slide.img}
                      alt={slide.title}
                      className="h-20 w-20 rounded-xl object-cover border border-red-500/30"
                    />
                    <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400">
                      <FaImage /> Change Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const ext = file.name.split(".").pop() || "jpg";
                          const uploaded = await queueFileUpload(file, `uploads/hero-${idx + 1}-${Date.now()}.${ext}`);
                          if (!uploaded) return;
                          setData((prev) => {
                            const next = [...prev.heroSlides];
                            next[idx] = { ...next[idx], img: uploaded.publicPath };
                            return { ...prev, heroSlides: next };
                          });
                        }}
                      />
                    </label>
                  </div>

                  <InputField
                    label="Title"
                    value={slide.title}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.heroSlides];
                        next[idx] = { ...next[idx], title: val };
                        return { ...prev, heroSlides: next };
                      })
                    }
                  />
                  <InputField
                    label="Subtitle"
                    value={slide.subtitle}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.heroSlides];
                        next[idx] = { ...next[idx], subtitle: val };
                        return { ...prev, heroSlides: next };
                      })
                    }
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <InputField
                      label="Primary Button"
                      value={slide.ctaPrimary?.text}
                      isDark={isDark}
                      onChange={(val) =>
                        setData((prev) => {
                          const next = [...prev.heroSlides];
                          next[idx] = { ...next[idx], ctaPrimary: { ...next[idx].ctaPrimary, text: val } };
                          return { ...prev, heroSlides: next };
                        })
                      }
                    />
                    <InputField
                      label="Secondary Button"
                      value={slide.ctaSecondary?.text}
                      isDark={isDark}
                      onChange={(val) =>
                        setData((prev) => {
                          const next = [...prev.heroSlides];
                          next[idx] = { ...next[idx], ctaSecondary: { ...next[idx].ctaSecondary, text: val } };
                          return { ...prev, heroSlides: next };
                        })
                      }
                    />
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  heroSlides: [
                    ...prev.heroSlides,
                    {
                      id: Date.now(),
                      title: "New Slide Title",
                      subtitle: "Your role or tagline",
                      img: "/profile.jpg",
                      ctaPrimary: { text: "View Projects", href: "#projects" },
                      ctaSecondary: { text: "Contact Me", href: "#contact" },
                    },
                  ],
                }))
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-red-500/40 py-3 text-sm font-semibold text-red-400"
            >
              <FaPlus /> Add Hero Slide
            </button>
          </div>
        )}

        {/* ABOUT TAB */}
        {activeTab === "about" && (
          <div className={cardClass}>
            <InputField
              label="Section Subtitle"
              value={data.about.subtitle}
              isDark={isDark}
              onChange={(val) => setData((prev) => ({ ...prev, about: { ...prev.about, subtitle: val } }))}
            />
            {data.about.paragraphs.map((p, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? "text-gray-300" : "text-slate-600"}`}>
                    Bio Paragraph {idx + 1}
                  </span>
                  {data.about.paragraphs.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          about: {
                            ...prev.about,
                            paragraphs: prev.about.paragraphs.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs text-red-400 hover:underline"
                    >
                      <FaTrash size={10} /> Delete
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={p || ""}
                  onChange={(e) =>
                    setData((prev) => {
                      const next = [...prev.about.paragraphs];
                      next[idx] = e.target.value;
                      return { ...prev, about: { ...prev.about, paragraphs: next } };
                    })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
                    isDark
                      ? "border-red-900/40 bg-zinc-900/90 text-white placeholder:text-gray-500 focus:border-red-500"
                      : "border-red-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-red-500"
                  }`}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  about: {
                    ...prev.about,
                    paragraphs: [...prev.about.paragraphs, "New bio paragraph..."],
                  },
                }))
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400"
            >
              <FaPlus /> Add Paragraph
            </button>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-red-400">Stats Cards</p>
                <button
                  type="button"
                  onClick={() =>
                    setData((prev) => ({
                      ...prev,
                      about: {
                        ...prev.about,
                        stats: [...prev.about.stats, { label: "New Stat", value: "1+" }],
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-400"
                >
                  <FaPlus size={10} /> Add Stat
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {data.about.stats.map((stat, idx) => (
                  <div key={idx} className="space-y-2 rounded-xl border border-red-900/30 p-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <InputField
                        label="Value"
                        value={stat.value}
                        isDark={isDark}
                        onChange={(val) =>
                          setData((prev) => {
                            const next = [...prev.about.stats];
                            next[idx] = { ...next[idx], value: val };
                            return { ...prev, about: { ...prev.about, stats: next } };
                          })
                        }
                      />
                      <InputField
                        label="Label"
                        value={stat.label}
                        isDark={isDark}
                        onChange={(val) =>
                          setData((prev) => {
                            const next = [...prev.about.stats];
                            next[idx] = { ...next[idx], label: val };
                            return { ...prev, about: { ...prev.about, stats: next } };
                          })
                        }
                      />
                    </div>
                    {data.about.stats.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            about: {
                              ...prev.about,
                              stats: prev.about.stats.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-red-400 hover:underline"
                      >
                        <FaTrash size={10} /> Remove Stat
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SKILLS TAB */}
        {activeTab === "skills" && (
          <div className="space-y-4">
            {data.skillCategories.map((cat, catIdx) => (
              <div key={catIdx} className={cardClass}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1">
                    <InputField
                      label="Category Name"
                      value={cat.category}
                      isDark={isDark}
                      onChange={(val) =>
                        setData((prev) => {
                          const next = [...prev.skillCategories];
                          next[catIdx] = { ...next[catIdx], category: val };
                          return { ...prev, skillCategories: next };
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        skillCategories: prev.skillCategories.filter((_, i) => i !== catIdx),
                      }))
                    }
                    className="mt-5 rounded-xl border border-red-500/40 p-2.5 text-red-400"
                    title="Delete category"
                  >
                    <FaTrash size={13} />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {cat.skills.map((skill, skillIdx) => (
                    <div
                      key={skillIdx}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-red-900/30 p-3 sm:grid-cols-[1fr_1fr_auto]"
                    >
                      <InputField
                        label="Skill Name"
                        value={skill.name}
                        isDark={isDark}
                        onChange={(val) =>
                          setData((prev) => {
                            const nextCats = [...prev.skillCategories];
                            const nextSkills = [...nextCats[catIdx].skills];
                            nextSkills[skillIdx] = {
                              ...nextSkills[skillIdx],
                              name: val,
                              iconKey: val.toLowerCase().replace(/[^a-z0-9]/g, ""),
                            };
                            nextCats[catIdx] = { ...nextCats[catIdx], skills: nextSkills };
                            return { ...prev, skillCategories: nextCats };
                          })
                        }
                      />
                      <label className="block space-y-1.5">
                        <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? "text-gray-300" : "text-slate-600"}`}>
                          Accent Color
                        </span>
                        <select
                          value={skill.color}
                          onChange={(e) =>
                            setData((prev) => {
                              const nextCats = [...prev.skillCategories];
                              const nextSkills = [...nextCats[catIdx].skills];
                              nextSkills[skillIdx] = { ...nextSkills[skillIdx], color: e.target.value };
                              nextCats[catIdx] = { ...nextCats[catIdx], skills: nextSkills };
                              return { ...prev, skillCategories: nextCats };
                            })
                          }
                          className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${
                            isDark ? "border-red-900/40 bg-zinc-900 text-white" : "border-red-200 bg-white text-slate-900"
                          }`}
                        >
                          {COLOR_PRESETS.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => {
                            const nextCats = [...prev.skillCategories];
                            nextCats[catIdx] = {
                              ...nextCats[catIdx],
                              skills: nextCats[catIdx].skills.filter((_, i) => i !== skillIdx),
                            };
                            return { ...prev, skillCategories: nextCats };
                          })
                        }
                        className="self-end rounded-xl border border-red-500/40 px-3 py-2.5 text-xs text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setData((prev) => {
                      const nextCats = [...prev.skillCategories];
                      nextCats[catIdx] = {
                        ...nextCats[catIdx],
                        skills: [
                          ...nextCats[catIdx].skills,
                          { name: "New Skill", iconKey: "code", color: "from-red-600 to-red-400" },
                        ],
                      };
                      return { ...prev, skillCategories: nextCats };
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400"
                >
                  <FaPlus /> Add Skill
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  skillCategories: [
                    ...prev.skillCategories,
                    { category: "New Category", skills: [{ name: "TypeScript", iconKey: "typescript", color: "from-blue-600 to-blue-400" }] },
                  ],
                }))
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-red-500/40 py-3 text-sm font-semibold text-red-400"
            >
              <FaPlus /> Add Skill Category
            </button>
          </div>
        )}

        {/* EDUCATION TAB */}
        {activeTab === "education" && (
          <div className="space-y-4">
            {data.education.map((edu, idx) => (
              <div key={idx} className={cardClass}>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-red-400">Education #{idx + 1}</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        education: prev.education.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-xs text-red-400 flex items-center gap-1"
                  >
                    <FaTrash /> Remove
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <InputField
                    label="Period"
                    value={edu.period}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.education];
                        next[idx] = { ...next[idx], period: val };
                        return { ...prev, education: next };
                      })
                    }
                  />
                  <InputField
                    label="Title / Degree"
                    value={edu.title}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.education];
                        next[idx] = { ...next[idx], title: val };
                        return { ...prev, education: next };
                      })
                    }
                  />
                </div>
                <InputField
                  label="Institution"
                  value={edu.institution}
                  isDark={isDark}
                  onChange={(val) =>
                    setData((prev) => {
                      const next = [...prev.education];
                      next[idx] = { ...next[idx], institution: val };
                      return { ...prev, education: next };
                    })
                  }
                />
                <InputField
                  label="Website URL"
                  value={edu.website}
                  isDark={isDark}
                  onChange={(val) =>
                    setData((prev) => {
                      const next = [...prev.education];
                      next[idx] = { ...next[idx], website: val };
                      return { ...prev, education: next };
                    })
                  }
                />
                <TextAreaField
                  label="Description"
                  value={edu.description}
                  isDark={isDark}
                  onChange={(val) =>
                    setData((prev) => {
                      const next = [...prev.education];
                      next[idx] = { ...next[idx], description: val };
                      return { ...prev, education: next };
                    })
                  }
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  education: [
                    ...prev.education,
                    {
                      period: "2026 – Present",
                      title: "New Degree / Certification",
                      institution: "Institution Name",
                      website: "#",
                      description: "",
                    },
                  ],
                }))
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-red-500/40 py-3 text-sm font-semibold text-red-400"
            >
              <FaPlus /> Add Education
            </button>
          </div>
        )}

        {/* PROJECTS TAB */}
        {activeTab === "projects" && (
          <div className="space-y-4">
            {data.projects.map((proj, idx) => {
              const queued = pendingFiles.find((f) => f.publicPath === proj.image);
              return (
                <div key={idx} className={cardClass}>
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-red-400">Project #{idx + 1}</h2>
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          projects: prev.projects.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-xs text-red-400 flex items-center gap-1"
                    >
                      <FaTrash /> Remove
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <img
                      src={queued?.previewUrl || proj.image}
                      alt={proj.title}
                      className="h-16 w-24 rounded-xl object-cover border border-red-500/30"
                    />
                    <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400">
                      <FaImage /> Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const ext = file.name.split(".").pop() || "jpg";
                          const uploaded = await queueFileUpload(file, `uploads/project-${idx + 1}-${Date.now()}.${ext}`);
                          if (!uploaded) return;
                          setData((prev) => {
                            const next = [...prev.projects];
                            next[idx] = { ...next[idx], image: uploaded.publicPath };
                            return { ...prev, projects: next };
                          });
                        }}
                      />
                    </label>
                  </div>

                  <InputField
                    label="Project Title"
                    value={proj.title}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.projects];
                        next[idx] = { ...next[idx], title: val };
                        return { ...prev, projects: next };
                      })
                    }
                  />
                  <TextAreaField
                    label="Description"
                    value={proj.description}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.projects];
                        next[idx] = { ...next[idx], description: val };
                        return { ...prev, projects: next };
                      })
                    }
                  />
                  <InputField
                    label="Tags (comma separated)"
                    value={(proj.tags || []).join(", ")}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.projects];
                        next[idx] = {
                          ...next[idx],
                          tags: val
                            .split(",")
                            .map((t) => t.trim())
                            .filter(Boolean),
                        };
                        return { ...prev, projects: next };
                      })
                    }
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <InputField
                      label="GitHub URL"
                      value={proj.github}
                      isDark={isDark}
                      onChange={(val) =>
                        setData((prev) => {
                          const next = [...prev.projects];
                          next[idx] = { ...next[idx], github: val };
                          return { ...prev, projects: next };
                        })
                      }
                    />
                    <InputField
                      label="Live URL"
                      value={proj.live}
                      isDark={isDark}
                      onChange={(val) =>
                        setData((prev) => {
                          const next = [...prev.projects];
                          next[idx] = { ...next[idx], live: val };
                          return { ...prev, projects: next };
                        })
                      }
                    />
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  projects: [
                    ...prev.projects,
                    {
                      title: "New Project",
                      description: "Short project description",
                      tags: ["React", "Tailwind"],
                      image: "/profile.jpg",
                      github: "https://github.com/surajkumar071",
                      live: "#",
                    },
                  ],
                }))
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-red-500/40 py-3 text-sm font-semibold text-red-400"
            >
              <FaPlus /> Add Project
            </button>
          </div>
        )}

        {/* CONTACT TAB */}
        {activeTab === "contact" && (
          <div className="space-y-4">
            <div className={cardClass}>
              <InputField
                label="Contact Heading"
                value={data.contact.heading}
                isDark={isDark}
                onChange={(val) => setData((prev) => ({ ...prev, contact: { ...prev.contact, heading: val } }))}
              />
              <TextAreaField
                label="Contact Description"
                value={data.contact.description}
                isDark={isDark}
                onChange={(val) => setData((prev) => ({ ...prev, contact: { ...prev.contact, description: val } }))}
              />
            </div>

            {data.contact.items.map((item, idx) => (
              <div key={idx} className={cardClass}>
                <h2 className="font-bold text-red-400">{item.label}</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <InputField
                    label="Display Value"
                    value={item.value}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.contact.items];
                        next[idx] = { ...next[idx], value: val };
                        return { ...prev, contact: { ...prev.contact, items: next } };
                      })
                    }
                  />
                  <InputField
                    label="Link (href)"
                    value={item.href}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.contact.items];
                        next[idx] = { ...next[idx], href: val };
                        return { ...prev, contact: { ...prev.contact, items: next } };
                      })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* RESUME TAB */}
        {activeTab === "resume" && (
          <div className="space-y-4">
            <div className={cardClass}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-bold text-red-400">Manage Resumes (PDF)</h2>
                  <p className={`text-xs ${isDark ? "text-gray-400" : "text-slate-500"}`}>
                    Phone se naya resume add karein, replace karein, ya purana delete karein.
                  </p>
                </div>
                <label className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-red-600/20">
                  <FaPlus size={12} /> Add New Resume (PDF)
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const isFirst = data.resumes.length === 0;
                      const targetName = isFirst ? "Resume.pdf" : `uploads/Resume-${Date.now()}.pdf`;
                      const uploaded = await queueFileUpload(file, targetName);
                      if (!uploaded) return;
                      const nowLabel = new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" });
                      const cleanTitle = file.name.replace(/\.pdf$/i, "") || "Resume";
                      setData((prev) => ({
                        ...prev,
                        resumes: [
                          ...prev.resumes,
                          {
                            id: Date.now(),
                            name: isFirst ? "Latest Resume" : cleanTitle,
                            fileName: targetName,
                            date: nowLabel,
                            description: "Uploaded from mobile admin",
                          },
                        ],
                      }));
                    }}
                  />
                </label>
              </div>
            </div>

            {data.resumes.map((res, idx) => (
              <div key={res.id || idx} className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-red-400">{res.name}</h3>
                    <span className="text-xs text-gray-400">{res.fileName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400">
                      <FaCloudUploadAlt size={13} /> Replace PDF
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const targetName = res.fileName || `uploads/Resume-${Date.now()}.pdf`;
                          await queueFileUpload(file, targetName);
                          const nowLabel = new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" });
                          setData((prev) => {
                            const next = [...prev.resumes];
                            next[idx] = { ...next[idx], fileName: targetName, date: nowLabel };
                            return { ...prev, resumes: next };
                          });
                        }}
                      />
                    </label>
                    {data.resumes.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            resumes: prev.resumes.filter((_, i) => i !== idx),
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-red-500/40 px-2.5 py-1.5 text-xs text-red-400"
                      >
                        <FaTrash size={11} /> Delete
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <InputField
                    label="Display Name"
                    value={res.name}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.resumes];
                        next[idx] = { ...next[idx], name: val };
                        return { ...prev, resumes: next };
                      })
                    }
                  />
                  <InputField
                    label="Date Label"
                    value={res.date}
                    isDark={isDark}
                    onChange={(val) =>
                      setData((prev) => {
                        const next = [...prev.resumes];
                        next[idx] = { ...next[idx], date: val };
                        return { ...prev, resumes: next };
                      })
                    }
                  />
                </div>
                <InputField
                  label="Description"
                  value={res.description}
                  isDark={isDark}
                  onChange={(val) =>
                    setData((prev) => {
                      const next = [...prev.resumes];
                      next[idx] = { ...next[idx], description: val };
                      return { ...prev, resumes: next };
                    })
                  }
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sticky Bottom Publish Bar (Mobile-first) */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-40 border-t px-3 py-3 backdrop-blur-xl ${
          isDark ? "border-red-900/50 bg-black/90" : "border-red-200 bg-white/95"
        }`}
      >
        <div className="mx-auto flex max-w-4xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-2">
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder="Commit message..."
              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                isDark ? "border-red-900/40 bg-zinc-900 text-white" : "border-red-200 bg-white text-slate-900"
              }`}
            />
            {pendingFiles.length > 0 && (
              <span className="shrink-0 rounded-full bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-400">
                +{pendingFiles.length} file{pendingFiles.length > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-red-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition disabled:opacity-60"
          >
            <FaCloudUploadAlt size={16} />
            {publishing ? "Publishing..." : "Publish to GitHub & Vercel"}
          </button>
        </div>
      </div>
    </section>
  );
}
