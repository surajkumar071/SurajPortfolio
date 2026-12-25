import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Document, Page, pdfjs } from "react-pdf";
import { FaEye, FaDownload, FaTimes, FaCalendar, FaExpand, FaCompress, FaSearchPlus, FaSearchMinus } from "react-icons/fa";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import portfolioData from "../data/portfolioData.json";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

// Available resumes list
const RESUMES_LIST = portfolioData.resumes;

const particles = Array.from({ length: 14 }, (_, index) => ({
  id: index,
  left: `${8 + ((index * 7) % 84)}%`,
  top: `${6 + ((index * 11) % 86)}%`,
  delay: (index % 6) * 0.35,
  duration: 4 + (index % 4),
}));

export default function ResumePage({ theme }) {
  const isDark = theme === "dark";
  const viewerRef = useRef(null);
  const fullscreenModalRef = useRef(null);
  const fullscreenViewerRef = useRef(null);
  const [selectedResume, setSelectedResume] = useState(RESUMES_LIST[0]);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [pdfError, setPdfError] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [pageWidth, setPageWidth] = useState(900);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [fullscreenLoading, setFullscreenLoading] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  const clampZoom = (value) => Math.min(1.65, Math.max(0.75, Number(value.toFixed(2))));

  const handleZoomIn = () => setZoomLevel((cur) => clampZoom(cur + 0.1));
  const handleZoomOut = () => setZoomLevel((cur) => clampZoom(cur - 0.1));
  const handleResetZoom = () => setZoomLevel(1);

  const toggleBrowserFullscreen = async () => {
    const target = fullscreenModalRef.current;
    if (!target) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (target.requestFullscreen) {
        await target.requestFullscreen();
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const updateWidth = () => {
      if (!viewerRef.current) {
        return;
      }

      const nextWidth = Math.max(280, Math.floor(viewerRef.current.clientWidth - 24));
      setPageWidth(nextWidth);
    };

    updateWidth();

    const resizeObserver = new ResizeObserver(updateWidth);
    if (viewerRef.current) {
      resizeObserver.observe(viewerRef.current);
    }

    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  return (
    <section id="resume" className="relative scroll-mt-20 overflow-hidden px-4 py-20 sm:px-6 lg:px-10">
      {/* Animated gradients */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <motion.div
          aria-hidden="true"
          animate={{ x: [0, 80, -60, 0], y: [0, -60, 60, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute -left-24 top-20 h-72 w-72 rounded-full bg-gradient-to-br from-red-900/35 via-red-600/10 to-transparent blur-3xl"
        />
        <motion.div
          aria-hidden="true"
          animate={{ x: [0, -70, 50, 0], y: [0, 55, -45, 0] }}
          transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
          className="absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-gradient-to-tr from-red-800/25 via-red-500/10 to-transparent blur-3xl"
        />

        {/* Subtle particles */}
        {particles.map((particle) => (
          <motion.span
            key={particle.id}
            aria-hidden="true"
            className="absolute h-1.5 w-1.5 rounded-full bg-red-400/30"
            style={{ left: particle.left, top: particle.top }}
            animate={{ y: [0, -14, 0], opacity: [0.2, 0.85, 0.2], scale: [1, 1.35, 1] }}
            transition={{
              duration: particle.duration,
              delay: particle.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      <div className="mx-auto w-full max-w-6xl">
        {/* Modern Split Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className={`mb-6 flex flex-col gap-5 rounded-3xl border p-6 backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between sm:p-8 ${
            isDark
              ? "border-red-900/40 bg-zinc-950/75 shadow-[0_20px_60px_rgba(127,29,29,0.2)]"
              : "border-red-200/70 bg-white/85 shadow-[0_20px_50px_rgba(15,23,42,0.06)]"
          }`}
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-red-400">
              <FaCalendar size={10} />
              <span>{selectedResume.name}</span>
              <span>•</span>
              <span>{selectedResume.date}</span>
            </div>
            <h1 className="bg-gradient-to-r from-red-500 via-red-400 to-orange-400 bg-clip-text text-3xl font-black tracking-tight text-transparent sm:text-5xl fancy-heading">
              My Resume
            </h1>
            <p className={`text-sm sm:text-base ${isDark ? "text-gray-400" : "text-slate-600"}`}>
              {selectedResume.description || "View and download my professional resume"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              onClick={() => setFullscreenOpen(true)}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-5 py-3 text-sm font-semibold transition ${
                isDark
                  ? "border-red-500/35 bg-black/60 text-red-100 hover:border-red-400"
                  : "border-red-300 bg-white text-red-700 hover:border-red-500"
              }`}
            >
              <FaExpand size={14} />
              Fullscreen
            </motion.button>

            <motion.a
              href={`/${selectedResume.fileName}`}
              download
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-red-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition hover:opacity-95"
            >
              <FaDownload size={14} />
              Download PDF
            </motion.a>
          </div>
        </motion.div>

        {/* Version Switcher — auto-shown only when multiple resumes exist */}
        {RESUMES_LIST.length > 1 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 flex flex-wrap items-center gap-2"
          >
            <span className={`mr-1 text-xs font-semibold uppercase tracking-wider ${isDark ? "text-gray-400" : "text-slate-500"}`}>
              Versions:
            </span>
            {RESUMES_LIST.map((resume) => (
              <button
                key={resume.id}
                type="button"
                onClick={() => {
                  setSelectedResume(resume);
                  setPdfLoading(true);
                  setFullscreenLoading(true);
                }}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                  selectedResume.id === resume.id
                    ? "border-red-500 bg-gradient-to-r from-red-600 to-red-500 text-white shadow-md shadow-red-600/25"
                    : isDark
                      ? "border-red-900/40 bg-zinc-900/80 text-gray-300 hover:border-red-500/50"
                      : "border-red-200 bg-white text-slate-700 hover:border-red-400"
                }`}
              >
                <span>{resume.name}</span>
                <span className="opacity-75">({resume.date})</span>
              </button>
            ))}
          </motion.div>
        )}

        {/* Modern Docked PDF Viewer — A4 natural height, no inner scroll */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className={`mx-auto max-w-4xl overflow-hidden rounded-3xl border backdrop-blur-2xl ${
            isDark
              ? "border-red-900/40 bg-zinc-950/85 shadow-[0_24px_70px_rgba(127,29,29,0.28)]"
              : "border-red-200/80 bg-white/90 shadow-[0_24px_60px_rgba(15,23,42,0.08)]"
          }`}
        >
          {/* Docked Toolbar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6 ${
              isDark ? "border-red-900/30 bg-black/50" : "border-red-100 bg-slate-50/90"
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              <span className={isDark ? "text-gray-200" : "text-slate-800"}>
                {selectedResume.fileName.split("/").pop()}
              </span>
              {numPages > 0 && (
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] ${isDark ? "bg-red-950/70 text-red-300" : "bg-red-50 text-red-700"}`}>
                  {numPages} {numPages === 1 ? "Page" : "Pages"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleZoomOut}
                aria-label="Zoom out"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition hover:scale-105 ${
                  isDark ? "border-red-900/50 bg-zinc-900 text-red-200" : "border-red-200 bg-white text-red-700"
                }`}
              >
                <FaSearchMinus size={12} />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                title="Reset zoom"
                className={`rounded-xl border px-3 py-1 text-xs font-bold ${
                  isDark ? "border-red-900/50 bg-zinc-900 text-gray-200" : "border-red-200 bg-white text-slate-700"
                }`}
              >
                {Math.round(zoomLevel * 100)}%
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                aria-label="Zoom in"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition hover:scale-105 ${
                  isDark ? "border-red-900/50 bg-zinc-900 text-red-200" : "border-red-200 bg-white text-red-700"
                }`}
              >
                <FaSearchPlus size={12} />
              </button>
            </div>
          </div>

          {/* PDF Canvas Area — full A4 height without inner vertical scrollbar */}
          <div
            ref={viewerRef}
            className="relative overflow-x-auto p-3 sm:p-6"
          >
            {pdfLoading && !pdfError && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-black/70 px-4 py-3 text-sm text-red-100">
                  <span className="inline-block h-3 w-3 animate-ping rounded-full bg-red-400" />
                  Loading resume preview...
                </div>
              </div>
            )}

            <div className="w-full">
              <Document
                file={`/${selectedResume.fileName}`}
                loading={null}
                onLoadSuccess={({ numPages: totalPages }) => {
                  setNumPages(totalPages);
                  setPdfLoading(false);
                  setPdfError(false);
                }}
                onLoadError={() => {
                  setPdfLoading(false);
                  setPdfError(true);
                }}
                className="flex flex-col items-center gap-5"
              >
                {Array.from({ length: numPages }, (_, index) => (
                  <Page
                    key={`resume-page-${index + 1}`}
                    pageNumber={index + 1}
                    width={Math.round(Math.min(pageWidth, 794) * zoomLevel)}
                    renderAnnotationLayer
                    renderTextLayer
                    className="overflow-hidden rounded-2xl border border-red-500/20 bg-white shadow-2xl"
                  />
                ))}
              </Document>
            </div>

            {pdfError && (
              <div className="flex h-full min-h-[340px] w-full items-center justify-center rounded-2xl border border-red-500/20 bg-black/30 text-center">
                <p className="px-6 text-sm text-red-100/90">
                  Resume preview failed to load. Use Download PDF to open it directly.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Fullscreen Modal */}
      <AnimatePresence>
        {fullscreenOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={() => setFullscreenOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex h-[95vh] w-[95vw] max-w-6xl flex-col rounded-2xl border border-red-500/30 bg-black/60 backdrop-blur-2xl"
            >
              {/* Close button */}
              <button
                onClick={() => setFullscreenOpen(false)}
                className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-red-500/30 bg-red-900/40 text-red-200 transition-all hover:border-red-500/60 hover:bg-red-900/70"
              >
                <FaTimes size={20} />
              </button>

              {/* Fullscreen toolbar */}
              <div className="absolute right-16 top-4 z-10 flex items-center gap-2">
                <button
                  onClick={toggleBrowserFullscreen}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm shadow-sm hover:opacity-90 ${isDark ? 'border-red-700 bg-red-900 text-red-100' : 'border-red-200 bg-white text-slate-700'}`}
                >
                  {isBrowserFullscreen ? <FaCompress /> : <FaExpand />}
                  <span className="hidden sm:inline">{isBrowserFullscreen ? "Exit" : "Browser"}</span>
                </button>
                <button
                  onClick={handleZoomOut}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-sm hover:scale-105 ${isDark ? 'border-red-700 bg-red-900 text-red-100' : 'border-red-500/15 bg-white text-red-700'}`}
                >
                  <FaSearchMinus />
                </button>
                <div className={`flex items-center justify-center rounded-full border px-3 py-1 text-sm font-semibold ${isDark ? 'border-red-700 bg-red-800 text-red-100' : 'border-red-100 bg-white text-slate-700'}`}>
                  {Math.round(zoomLevel * 100)}%
                </div>
                <button
                  onClick={handleZoomIn}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-sm hover:scale-105 ${isDark ? 'border-red-700 bg-red-900 text-red-100' : 'border-red-500/15 bg-white text-red-700'}`}
                >
                  <FaSearchPlus />
                </button>
                <button
                  onClick={handleResetZoom}
                  className={`inline-flex h-9 items-center justify-center rounded-full border px-3 text-sm font-semibold transition ${isDark ? 'border-red-700 bg-red-900 text-red-100 hover:border-red-700' : 'border-red-200 bg-white text-slate-700 hover:border-red-400'}`}
                >
                  Fit
                </button>
              </div>

              {/* Loading overlay */}
              {fullscreenLoading && (
                <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-black/40 backdrop-blur-sm">
                  <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-black/60 px-4 py-3 text-sm text-red-100">
                    <span className="inline-block h-3 w-3 animate-ping rounded-full bg-red-400" />
                    Loading resume...
                  </div>
                </div>
              )}

              {/* PDF Viewer */}
              <div className="flex-1 overflow-y-auto p-4">
                <Document
                  file={`/${selectedResume.fileName}`}
                  loading={null}
                  onLoadSuccess={({ numPages: totalPages }) => {
                    setFullscreenLoading(false);
                  }}
                  onLoadError={() => {
                    setFullscreenLoading(false);
                  }}
                  className="flex flex-col items-center gap-4"
                >
                  {Array.from({ length: numPages }, (_, index) => (
                    <Page
                      key={`fullscreen-page-${index + 1}`}
                      pageNumber={index + 1}
                      width={Math.round(Math.min(800, window.innerWidth - 80) * zoomLevel)}
                      renderAnnotationLayer
                      renderTextLayer
                      className="overflow-hidden rounded-lg border border-red-500/20 bg-white shadow-xl"
                    />
                  ))}
                </Document>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
