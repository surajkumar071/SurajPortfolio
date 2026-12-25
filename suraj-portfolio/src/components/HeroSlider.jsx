import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FaArrowRight } from "react-icons/fa";
import portfolioData from "../data/portfolioData.json";

const slides = portfolioData.heroSlides;

export default function HeroSlider({ theme }) {
  const isDark = theme === "dark";
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (isPaused) return;

    timeoutRef.current = setTimeout(() => {
      setDirection(1);
      setIndex((current) => (current + 1) % slides.length);
    }, 4500);

    return () => clearTimeout(timeoutRef.current);
  }, [index, isPaused]);

  const goTo = (slideIndex) => {
    const target = slideIndex % slides.length;
    setDirection(target > index || (index === slides.length - 1 && target === 0) ? 1 : -1);
    setIndex(target);
  };

  const smoothEase = [0.22, 1, 0.36, 1];

  const textGroupVariants = {
    initial: (dir) => ({ opacity: 0, x: dir * 32, scale: 0.98 }),
    animate: {
      opacity: 1,
      x: 0,
      scale: 1,
      transition: { duration: 0.55, ease: smoothEase, staggerChildren: 0.06 },
    },
    exit: (dir) => ({
      opacity: 0,
      x: dir * -24,
      scale: 0.98,
      transition: { duration: 0.3, ease: [0.4, 0, 1, 1] },
    }),
  };

  const textLineVariants = {
    initial: (dir) => ({ opacity: 0, x: dir * 16 }),
    animate: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.5, ease: smoothEase },
    },
  };

  return (
    <section
      id="home"
      className="relative flex min-h-screen w-full items-center overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className={`absolute inset-0 -z-20 transition-all duration-700 ${isDark ? "bg-black" : "bg-[#f7f1f1]"}`}
        aria-hidden="true"
      />

      <div className="absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -right-40 top-12 h-96 w-96 rounded-full bg-gradient-to-r from-red-800/30 to-transparent blur-3xl animate-[float_12s_linear_infinite]" />
        <div className="absolute bottom-0 left-10 h-80 w-80 rounded-full bg-gradient-to-r from-red-600/20 to-transparent blur-3xl" />
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2">
          <div className="z-10">
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div
                key={slides[index].id}
                custom={direction}
                variants={textGroupVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="max-w-xl space-y-6"
              >
                {/* Synced Slide Counter Eyebrow */}
                <motion.div custom={direction} variants={textLineVariants} className="inline-flex items-center gap-2.5">
                  <span className="h-[2px] w-6 rounded-full bg-gradient-to-r from-red-500 to-orange-400" />
                  <span className={`text-xs font-semibold uppercase tracking-[0.22em] ${isDark ? "text-red-300/90" : "text-red-600"}`}>
                    0{index + 1} / 0{slides.length}
                  </span>
                </motion.div>

                {/* Smooth Directional Heading */}
                <motion.h2
                  custom={direction}
                  variants={textLineVariants}
                  className="fancy-heading text-4xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl"
                >
                  {slides[index].title}
                </motion.h2>

                {/* Coordinated Subtitle */}
                <motion.p
                  custom={direction}
                  variants={textLineVariants}
                  className={`max-w-lg text-lg leading-relaxed sm:text-xl ${isDark ? "text-red-100/80" : "text-slate-600"}`}
                >
                  {slides[index].subtitle}
                </motion.p>

                {/* Coordinated CTA Buttons */}
                <motion.div custom={direction} variants={textLineVariants} className="flex flex-wrap gap-4 pt-2">
                  <motion.a
                    href={slides[index].ctaPrimary.href}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    className="btn-primary group"
                  >
                    {slides[index].ctaPrimary.text}
                    <FaArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
                  </motion.a>

                  <motion.a
                    href={slides[index].ctaSecondary.href}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    className="btn-secondary"
                  >
                    {slides[index].ctaSecondary.text}
                  </motion.a>
                </motion.div>

                {/* Minimal Synced Progress Indicators */}
                <div className="flex items-center gap-2 pt-4">
                  {slides.map((slide, slideIndex) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => goTo(slideIndex)}
                      aria-label={`Go to slide ${slideIndex + 1}`}
                      className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-500 ${
                        index === slideIndex
                          ? isDark
                            ? "w-10 bg-white/15"
                            : "w-10 bg-red-200"
                          : isDark
                            ? "w-3 bg-white/15 hover:bg-white/30"
                            : "w-3 bg-red-300/60 hover:bg-red-400"
                      }`}
                    >
                      {index === slideIndex && (
                        <motion.span
                          key={`progress-${slides[index].id}`}
                          initial={{ width: "0%" }}
                          animate={{ width: "100%" }}
                          transition={{ duration: isPaused ? 0.2 : 4.5, ease: "linear" }}
                          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-red-500 to-orange-400"
                        />
                      )}
                    </button>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="relative z-10 flex flex-col items-center justify-center py-6">
            {/* 3D Coverflow Carousel — center focus, symmetric left/right wings, zero overlay */}
            <div
              className="relative flex h-[380px] w-full max-w-xl items-center justify-center sm:h-[440px] lg:h-[480px]"
              style={{ perspective: "1200px" }}
            >
              {slides.map((slide, sIdx) => {
                const offset = (sIdx - index + slides.length) % slides.length;
                const isCenter = offset === 0;
                const isRight = slides.length > 1 && offset === 1;
                const isLeft = slides.length > 2 && offset === slides.length - 1;
                const isHidden = !isCenter && !isRight && !isLeft;

                const animateProps = isCenter
                  ? { x: 0, scale: 1, rotateY: 0, zIndex: 30, opacity: 1 }
                  : isRight
                    ? { x: "42%", scale: 0.8, rotateY: -22, zIndex: 20, opacity: 0.82 }
                    : isLeft
                      ? { x: "-42%", scale: 0.8, rotateY: 22, zIndex: 20, opacity: 0.82 }
                      : { x: 0, scale: 0.65, rotateY: 0, zIndex: 5, opacity: 0 };

                return (
                  <motion.div
                    key={slide.id}
                    onClick={() => !isHidden && goTo(sIdx)}
                    animate={animateProps}
                    whileHover={isCenter ? { scale: 1.02 } : isHidden ? undefined : { scale: 0.85, opacity: 0.95 }}
                    transition={{ type: "spring", stiffness: 210, damping: 24 }}
                    style={{ pointerEvents: isHidden ? "none" : "auto" }}
                    className={`absolute h-[350px] w-[240px] cursor-pointer overflow-hidden rounded-[2rem] border-2 shadow-2xl sm:h-[410px] sm:w-[290px] lg:h-[450px] lg:w-[320px] ${
                      isCenter
                        ? isDark
                          ? "border-white/30 shadow-[0_28px_70px_rgba(0,0,0,0.85)]"
                          : "border-white shadow-[0_28px_70px_rgba(15,23,42,0.2)]"
                        : isDark
                          ? "border-white/15 shadow-[0_18px_45px_rgba(0,0,0,0.65)]"
                          : "border-slate-200 shadow-[0_18px_45px_rgba(15,23,42,0.12)]"
                    }`}
                  >
                    <img
                      src={slide.img}
                      alt={slide.title}
                      loading="eager"
                      className="h-full w-full object-cover object-top"
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <style>{`@keyframes float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-12px) } }`}</style>
    </section>
  );
}
