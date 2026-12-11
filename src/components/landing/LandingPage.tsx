import {
  AnimatePresence,
  animate,
  motion,
  type PanInfo,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Compass,
  FileText,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Layers,
  LogIn,
  Menu,
  Newspaper,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo';
import { LanguageSwitcher } from '../LanguageSwitcher';

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface FactItem {
  key: 'situations' | 'categories' | 'services' | 'languages';
  value: number;
  icon: typeof Compass;
  badgeClass: string;
}

const FACT_ITEMS: readonly FactItem[] = [
  {
    key: 'situations',
    value: 5,
    icon: Compass,
    badgeClass: 'bg-mint-soft text-teal-ink',
  },
  {
    key: 'categories',
    value: 28,
    icon: Layers,
    badgeClass: 'bg-sky-pill/65 text-emerald-ink',
  },
  {
    key: 'services',
    value: 471,
    icon: FileText,
    badgeClass: 'bg-amber-soft/80 text-emerald-ink',
  },
  {
    key: 'languages',
    value: 4,
    icon: Globe,
    badgeClass: 'bg-peach/55 text-emerald-ink',
  },
];

interface ExampleItem {
  key: 'wohnsitz' | 'grundsicherung' | 'rundfunk';
  badgeClass: string;
  cardBgClass: string;
  peekBgClass: string;
  mainService: string;
  relatedServices: readonly string[];
  noteKey?: 'landing.examples.wohnsitz.note' | 'landing.examples.rundfunk.note';
}

const EXAMPLE_ITEMS: readonly ExampleItem[] = [
  {
    key: 'wohnsitz',
    badgeClass: 'bg-surface/90 text-teal-ink border-teal-ink/20',
    cardBgClass: 'bg-mint-soft',
    peekBgClass: 'bg-mint-soft',
    mainService: 'Wohnsitz anmelden',
    relatedServices: ['Wohnsitz ändern', 'Wohnsitz Abmeldung'],
    noteKey: 'landing.examples.wohnsitz.note',
  },
  {
    key: 'grundsicherung',
    badgeClass: 'bg-surface/90 text-emerald-ink border-teal-ink/20',
    cardBgClass: 'bg-amber-soft/75',
    peekBgClass: 'bg-amber-soft/85',
    mainService: 'Grundsicherungsgeld beantragen',
    relatedServices: [],
  },
  {
    key: 'rundfunk',
    badgeClass: 'bg-surface/90 text-emerald-ink border-teal-ink/20',
    cardBgClass: 'bg-sky-pill/60',
    peekBgClass: 'bg-sky-pill/75',
    mainService: 'Rundfunkbeitrag im privaten Bereich Anmeldung',
    relatedServices: [
      'Rundfunkbeitrag – Befreiung beantragen',
      'Rundfunkbeitrag abmelden',
    ],
    noteKey: 'landing.examples.rundfunk.note',
  },
];

interface WhyCardItem {
  key: 'graph' | 'ai' | 'favorites' | 'language';
  icon: typeof GitBranch;
  iconBgClass: string;
  previewBgClass: string;
}

const WHY_CARDS: readonly WhyCardItem[] = [
  {
    key: 'graph',
    icon: GitBranch,
    iconBgClass: 'bg-mint-soft text-teal-ink',
    previewBgClass: 'bg-mint-soft/45',
  },
  {
    key: 'ai',
    icon: Sparkles,
    iconBgClass: 'bg-sky-pill/65 text-emerald-ink',
    previewBgClass: 'bg-sky-pill/25',
  },
  {
    key: 'favorites',
    icon: Bookmark,
    iconBgClass: 'bg-amber-soft/80 text-emerald-ink',
    previewBgClass: 'bg-butter/45',
  },
  {
    key: 'language',
    icon: Globe,
    iconBgClass: 'bg-peach/55 text-emerald-ink',
    previewBgClass: 'bg-peach/25',
  },
];

function AnimatedCounter({ target }: { target: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.4 });
  const shouldReduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!isInView || shouldReduceMotion) return;

    const controls = animate(0, target, {
      duration: 1.1,
      ease: EASE_OUT,
      onUpdate: (latest) => setDisplayValue(Math.round(latest)),
    });

    return () => controls.stop();
  }, [isInView, shouldReduceMotion, target]);

  const shownValue = shouldReduceMotion ? target : displayValue;

  return (
    <span ref={ref} className="tabular-nums">
      {shownValue}
    </span>
  );
}

function HeroKompiStage() {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springX = useSpring(rawX, { stiffness: 180, damping: 18, mass: 0.6 });
  const springY = useSpring(rawY, { stiffness: 180, damping: 18, mass: 0.6 });

  const kompiX = useTransform(springX, [-1, 1], [-12, 12]);
  const kompiY = useTransform(springY, [-1, 1], [-10, 10]);
  const rotateX = useTransform(springY, [-1, 1], [6, -6]);
  const rotateY = useTransform(springX, [-1, 1], [-8, 8]);
  const tiltZ = useTransform(springX, [-1, 1], [-3, 3]);

  const chipBackX = useTransform(springX, [-1, 1], [10, -10]);
  const chipBackY = useTransform(springY, [-1, 1], [8, -8]);
  const chipFrontX = useTransform(springX, [-1, 1], [-8, 8]);
  const chipFrontY = useTransform(springY, [-1, 1], [-6, 6]);

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (shouldReduceMotion || event.pointerType === 'touch') return;
    const element = stageRef.current;
    if (!element) return;

    const rect = element.getBoundingClientRect();
    const normalizedX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const normalizedY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;

    rawX.set(Math.max(-1, Math.min(1, normalizedX)));
    rawY.set(Math.max(-1, Math.min(1, normalizedY)));
  }

  function handlePointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <motion.div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.94, y: 16 }}
      animate={shouldReduceMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.15, ease: EASE_OUT }}
      className="relative flex h-80 w-full max-w-[24rem] items-center justify-center sm:h-[25rem] sm:max-w-[29rem] lg:h-[29rem] lg:max-w-[32rem] xl:h-[32rem] xl:max-w-[35rem]"
    >
      {/* Organic pastel backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-64 w-64 rounded-full border border-teal-ink/10 bg-mint-soft/85 sm:h-80 sm:w-80 lg:h-[22rem] lg:w-[22rem] xl:h-[25rem] xl:w-[25rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-6 right-6 h-36 w-36 rounded-full bg-sky-pill/45 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-6 h-32 w-32 rounded-full bg-butter/60 blur-2xl"
      />

      {/* Floating chip: Top-left */}
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { x: chipBackX, y: chipBackY }}
        className="shadow-ink-sm pointer-events-none absolute top-4 left-0 z-20 inline-flex -rotate-3 items-center gap-1.5 rounded-full border border-teal-ink/20 bg-surface px-3.5 py-1.5 text-xs font-bold text-emerald-ink select-none sm:top-6 sm:left-2 sm:text-sm"
      >
        <GitBranch size={14} className="text-teal-ink" />
        <span>{t('landing.hero.chips.graph')}</span>
      </motion.div>

      {/* Floating chip: Top-right */}
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { x: chipFrontX, y: chipBackY }}
        className="shadow-ink-sm pointer-events-none absolute top-14 right-0 z-20 inline-flex rotate-3 items-center gap-1.5 rounded-full border border-teal-ink/20 bg-acid-yellow/90 px-3.5 py-1.5 text-xs font-bold text-emerald-ink select-none sm:top-16 sm:right-1 sm:text-sm"
      >
        <FileText size={14} className="text-teal-ink" />
        <span>{t('landing.hero.chips.services')}</span>
      </motion.div>

      {/* Floating chip: Bottom-left */}
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { x: chipFrontX, y: chipFrontY }}
        className="shadow-ink-sm pointer-events-none absolute bottom-5 left-2 z-20 inline-flex rotate-2 items-center gap-1.5 rounded-full border border-teal-ink/20 bg-sky-pill/85 px-3.5 py-1.5 text-xs font-bold text-emerald-ink select-none sm:bottom-6 sm:left-4 sm:text-sm"
      >
        <Globe size={14} className="text-teal-ink" />
        <span>{t('landing.hero.chips.languages')}</span>
      </motion.div>

      {/* Interactive Kompi mascot */}
      <div className="relative z-10 perspective-[900px]">
        {/* Layer 1: magnetic cursor tilt */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : {
                  x: kompiX,
                  y: kompiY,
                  rotateX,
                  rotateY,
                  rotate: tiltZ,
                }
          }
        >
          {/* Layer 2: seamless idle sway & breathing */}
          <motion.div
            initial={shouldReduceMotion ? undefined : { y: 0, scale: 1, rotate: -1.8 }}
            animate={shouldReduceMotion ? undefined : { y: -8, scale: 0.965, rotate: 1.8 }}
            transition={
              shouldReduceMotion
                ? undefined
                : {
                    duration: 2.2,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }
            }
          >
            {/* Layer 3: interactive hover & tap spring */}
            <motion.img
              src="/kompi-search.webp"
              alt={t('settings.kompi.alt')}
              draggable={false}
              transition={
                shouldReduceMotion
                  ? undefined
                  : { type: 'spring', stiffness: 280, damping: 20 }
              }
              whileHover={shouldReduceMotion ? undefined : { scale: 1.06, rotate: -3 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96, rotate: 2 }}
              className="w-64 cursor-pointer object-contain drop-shadow-[0_18px_28px_color-mix(in_srgb,var(--emerald-ink)_16%,transparent)] select-none sm:w-80 lg:w-[23rem] xl:w-[27rem]"
            />
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function ExampleSlideBody({
  example,
  isSizer = false,
}: {
  example: ExampleItem;
  isSizer?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="lg:col-span-5">
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${example.badgeClass}`}
        >
          {t(`landing.examples.${example.key}.badge`)}
        </span>

        {isSizer ? (
          <p className="mt-4 text-xl font-extrabold tracking-tight text-emerald-ink sm:text-2xl">
            {t(`landing.examples.${example.key}.title`)}
          </p>
        ) : (
          <h3 className="mt-4 text-xl font-extrabold tracking-tight text-emerald-ink sm:text-2xl">
            {t(`landing.examples.${example.key}.title`)}
          </h3>
        )}

        <p className="mt-3 text-sm leading-relaxed text-foreground/85 sm:text-base">
          {t(`landing.examples.${example.key}.description`)}
        </p>

        <div className="mt-5 space-y-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-ink">
              {t('landing.examples.mainServiceLabel')}
            </p>
            <div className="mt-1.5 inline-flex max-w-full items-center rounded-xl border border-teal-ink/20 bg-surface px-3 py-1.5 text-xs font-bold text-emerald-ink shadow-sm sm:text-sm">
              <span className="leading-snug">{example.mainService}</span>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-foreground/70">
              {t('landing.examples.relatedServicesLabel')}
            </p>
            {example.relatedServices.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-2">
                {example.relatedServices.map((serviceName) => (
                  <span
                    key={serviceName}
                    className="inline-flex max-w-full items-center rounded-xl border border-teal-ink/15 bg-surface/85 px-3 py-1.5 text-xs font-semibold text-emerald-ink"
                  >
                    {serviceName}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 rounded-xl border border-dashed border-teal-ink/25 bg-surface/85 px-3 py-2 text-xs font-medium text-foreground/80">
                {t('landing.examples.grundsicherung.relatedPlaceholder')}
              </p>
            )}
          </div>

          {example.noteKey && (
            <p className="text-xs leading-relaxed text-foreground/70">
              {t(example.noteKey)}
            </p>
          )}
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-teal-ink/15 bg-surface p-3 shadow-sm sm:p-4">
          <div className="flex aspect-[16/10] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-teal-ink/25 bg-background-soft p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-teal-ink/15 bg-surface text-teal-ink">
              <GitBranch size={22} aria-hidden="true" />
            </div>
            <p className="mt-3 max-w-md text-xs font-bold text-emerald-ink sm:text-sm">
              {t(`landing.examples.${example.key}.placeholderTitle`)}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

interface MobileScreenItem {
  key: 'map' | 'details' | 'profile';
  icon: typeof Compass;
  badgeClass: string;
  zIndexClass: string;
}

const MOBILE_SCREENS: readonly MobileScreenItem[] = [
  {
    key: 'map',
    icon: Compass,
    badgeClass: 'bg-mint-soft text-teal-ink',
    zIndexClass: 'z-30',
  },
  {
    key: 'details',
    icon: FileText,
    badgeClass: 'bg-sky-pill/65 text-emerald-ink',
    zIndexClass: 'z-20',
  },
  {
    key: 'profile',
    icon: Layers,
    badgeClass: 'bg-amber-soft/80 text-emerald-ink',
    zIndexClass: 'z-10',
  },
];

function MobilePhonesShowcase() {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 88%', 'center center'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    mass: 0.35,
  });

  const leftX = useTransform(smoothProgress, [0, 1], ['-6%', '-105%']);
  const leftY = useTransform(smoothProgress, [0, 1], [0, -10]);
  const leftRotate = useTransform(smoothProgress, [0, 1], [-3, -3.5]);

  const centerX = useTransform(smoothProgress, [0, 1], ['14%', '0%']);
  const centerY = useTransform(smoothProgress, [0, 1], [18, 14]);
  const centerRotate = useTransform(smoothProgress, [0, 1], [0.5, 0]);
  const centerScale = useTransform(smoothProgress, [0, 1], [0.95, 0.96]);

  const rightX = useTransform(smoothProgress, [0, 1], ['30%', '105%']);
  const rightY = useTransform(smoothProgress, [0, 1], [34, 26]);
  const rightRotate = useTransform(smoothProgress, [0, 1], [3, 3.5]);
  const rightScale = useTransform(smoothProgress, [0, 1], [0.88, 0.92]);

  const motionStyles = [
    shouldReduceMotion
      ? { x: '-105%', y: -10, rotate: -3.5, scale: 1.04 }
      : { x: leftX, y: leftY, rotate: leftRotate, scale: 1.04 },
    shouldReduceMotion
      ? { x: '0%', y: 14, rotate: 0, scale: 0.96 }
      : { x: centerX, y: centerY, rotate: centerRotate, scale: centerScale },
    shouldReduceMotion
      ? { x: '105%', y: 26, rotate: 3.5, scale: 0.92 }
      : { x: rightX, y: rightY, rotate: rightRotate, scale: rightScale },
  ];

  return (
    <section
      ref={sectionRef}
      aria-label={t('landing.mobileShowcase.ariaLabel')}
      className="relative overflow-x-clip bg-background-soft px-3 pt-2 pb-14 sm:px-6 sm:pt-4 sm:pb-20 lg:px-8"
    >
      <div className="relative mx-auto max-w-6xl">
        {/* Soft mint rounded backdrop starting below the top of the phones */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-14 bottom-0 rounded-[2rem] border border-teal-ink/10 bg-mint-soft/75 sm:top-24 sm:rounded-[2.75rem]"
        />

        {/* Phone fan-out stage */}
        <div className="relative flex min-h-[290px] items-center justify-center pt-4 pb-10 sm:min-h-[430px] sm:pb-14 md:min-h-[520px] lg:min-h-[600px] xl:min-h-[640px]">
          {MOBILE_SCREENS.map((screen, index) => {
            const Icon = screen.icon;
            return (
              <motion.div
                key={screen.key}
                style={motionStyles[index]}
                className={`absolute aspect-[9/19] w-[110px] sm:w-44 md:w-56 lg:w-64 xl:w-[276px] ${screen.zIndexClass}`}
              >
                <div
                  className="shadow-ink flex h-full w-full flex-col overflow-hidden rounded-[1.5rem] border-2 border-emerald-ink bg-surface p-1.5 sm:rounded-[2.2rem] sm:p-2 lg:rounded-[2.5rem]"
                  style={{ ['--ink-shadow' as string]: 'var(--emerald-ink)' }}
                >
                  {/* Top status bar + Dynamic Island */}
                  <div className="flex items-center justify-between px-2 pt-0.5 pb-1 sm:px-3 sm:pt-1 sm:pb-1.5">
                    <span className="hidden text-[10px] font-bold text-emerald-ink sm:inline">
                      9:41
                    </span>
                    <span
                      aria-hidden="true"
                      className="mx-auto h-2.5 w-10 rounded-full bg-emerald-ink sm:mx-0 sm:h-3.5 sm:w-14"
                    />
                    <span className="hidden items-center gap-1 sm:flex" aria-hidden="true">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-ink/65" />
                      <span className="h-1.5 w-3 rounded-full bg-emerald-ink" />
                    </span>
                  </div>

                  {/* Screen placeholder body */}
                  <div className="flex flex-1 flex-col items-center justify-center rounded-[1.1rem] border border-dashed border-teal-ink/25 bg-background-soft p-2 text-center sm:rounded-[1.6rem] sm:p-4">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-xl sm:h-11 sm:w-11 sm:rounded-2xl ${screen.badgeClass}`}
                    >
                      <Icon size={18} aria-hidden="true" />
                    </span>

                    <span className="mt-2 hidden rounded-full border border-teal-ink/15 bg-surface px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-teal-ink uppercase sm:inline-flex">
                      {t('landing.mobileShowcase.placeholderTag')}
                    </span>

                    <p className="mt-2 text-[10px] leading-tight font-extrabold text-emerald-ink sm:text-xs md:text-sm">
                      {t(`landing.mobileShowcase.screens.${screen.key}.title`)}
                    </p>

                    <p className="mt-1 hidden text-[11px] leading-snug text-foreground/70 md:block">
                      {t(`landing.mobileShowcase.screens.${screen.key}.note`)}
                    </p>
                  </div>

                  {/* Bottom home indicator */}
                  <div
                    aria-hidden="true"
                    className="mx-auto mt-1.5 h-1 w-1/3 rounded-full bg-emerald-ink/20"
                  />
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeExampleIndex, setActiveExampleIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);

  const totalExamples = EXAMPLE_ITEMS.length;
  const prevIndex = (activeExampleIndex - 1 + totalExamples) % totalExamples;
  const nextIndex = (activeExampleIndex + 1) % totalExamples;
  const activeExample = EXAMPLE_ITEMS[activeExampleIndex];
  const prevExample = EXAMPLE_ITEMS[prevIndex];
  const nextExample = EXAMPLE_ITEMS[nextIndex];

  function goPrev() {
    setSlideDirection(-1);
    setActiveExampleIndex((prev) => (prev - 1 + totalExamples) % totalExamples);
  }

  function goNext() {
    setSlideDirection(1);
    setActiveExampleIndex((prev) => (prev + 1) % totalExamples);
  }

  function goTo(index: number) {
    if (index === activeExampleIndex) return;
    setSlideDirection(index > activeExampleIndex ? 1 : -1);
    setActiveExampleIndex(index);
  }

  function handleDragEnd(
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) {
    if (info.offset.x < -50 || info.velocity.x < -300) {
      goNext();
    } else if (info.offset.x > 50 || info.velocity.x > 300) {
      goPrev();
    }
  }

  function handleCarouselKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  }

  const revealMotion = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.2 },
        transition: { duration: 0.5, ease: EASE_OUT },
      };

  const heroMotion = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 16 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay, ease: EASE_OUT },
        };

  return (
    <div className="min-h-screen overflow-x-clip bg-background-soft text-emerald-ink antialiased">
      {/* ───────────── Block 1: Header ───────────── */}
      <header className="sticky top-0 z-40 border-b border-teal-ink/10 bg-background-soft/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:h-16 lg:px-8">
          <Link
            to="/"
            onClick={() => {
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' });
            }}
            aria-label={t('landing.nav.homeAria')}
            className="group flex min-h-11 shrink-0 items-center rounded-full focus-ink"
          >
            <BrandLogo />
          </Link>

          <nav
            aria-label={t('landing.nav.primaryAria')}
            className="hidden items-center gap-6 lg:flex"
          >
            <a
              href="#why-dkompass"
              className="rounded-full px-3 py-1.5 text-sm font-semibold text-foreground/80 transition-colors hover:bg-mint-soft/60 hover:text-emerald-ink focus-ink"
            >
              {t('landing.nav.about')}
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <LanguageSwitcher />

            <Link
              to="/login"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-3.5 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:bg-background-soft focus-ink"
            >
              <LogIn size={14} aria-hidden="true" className="shrink-0 text-teal-ink" />
              <span>{t('landing.nav.login')}</span>
            </Link>

            <Link
              to="/register"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-3.5 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:bg-background-soft focus-ink"
            >
              <UserPlus size={14} aria-hidden="true" className="shrink-0 text-teal-ink" />
              <span>{t('landing.nav.register')}</span>
            </Link>

            <Link
              to="/map"
              className="press-ink-sm inline-flex min-h-9 items-center gap-1.5 rounded-full border border-teal-ink bg-teal-ink px-4 text-xs font-semibold text-surface hover:bg-emerald-ink focus-ink"
            >
              <span>{t('landing.nav.startFree')}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={
                mobileMenuOpen ? t('landing.nav.closeMenu') : t('landing.nav.openMenu')
              }
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-surface text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors hover:bg-mint-soft/40 focus-ink"
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="overflow-hidden border-t border-teal-ink/10 bg-surface lg:hidden"
            >
              <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-4 sm:px-6">
                <a
                  href="#why-dkompass"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-10 items-center rounded-2xl px-3.5 text-sm font-semibold text-emerald-ink transition-colors hover:bg-background-soft focus-ink"
                >
                  {t('landing.nav.about')}
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-background-soft px-4 text-xs font-semibold text-emerald-ink transition-colors hover:bg-mint-soft/40 focus-ink"
                  >
                    <LogIn size={14} aria-hidden="true" className="text-teal-ink" />
                    <span>{t('landing.nav.login')}</span>
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-background-soft px-4 text-xs font-semibold text-emerald-ink transition-colors hover:bg-mint-soft/40 focus-ink"
                  >
                    <UserPlus size={14} aria-hidden="true" className="text-teal-ink" />
                    <span>{t('landing.nav.register')}</span>
                  </Link>
                </div>

                <Link
                  to="/map"
                  onClick={() => setMobileMenuOpen(false)}
                  className="press-ink-sm inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-teal-ink bg-teal-ink px-5 text-sm font-semibold text-surface hover:bg-emerald-ink focus-ink"
                >
                  <span>{t('landing.nav.startFree')}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* ───────────── Block 2: Hero ───────────── */}
        <section className="relative overflow-hidden bg-background-soft pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-20 lg:pb-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-[120%] rounded-full bg-mint-soft/80 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-12 right-0 h-72 w-72 translate-x-1/4 rounded-full bg-sky-pill/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-peach/25 blur-3xl"
          />

          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="text-center lg:col-span-6 lg:text-left">
              <motion.div
                {...heroMotion(0)}
                className="mb-4 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
              >
                <span className="font-script-brutal -rotate-2 text-2xl font-bold text-teal-ink sm:text-3xl">
                  {t('landing.hero.eyebrow')}
                </span>
                <span className="shadow-ink-sm inline-flex items-center gap-1.5 rounded-full border border-teal-ink/20 bg-acid-yellow/80 px-3.5 py-1 text-xs font-bold text-emerald-ink">
                  <Compass size={14} aria-hidden="true" className="text-teal-ink" />
                  {t('landing.hero.badge')}
                </span>
              </motion.div>

              <motion.h1
                {...heroMotion(0.08)}
                className="text-3xl font-extrabold tracking-tight text-emerald-ink sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]"
              >
                {t('landing.hero.title')}
              </motion.h1>

              <motion.p
                {...heroMotion(0.16)}
                className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-foreground/80 sm:text-lg lg:mx-0"
              >
                {t('landing.hero.description')}
              </motion.p>

              <motion.div
                {...heroMotion(0.24)}
                className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:gap-4 lg:justify-start"
              >
                <Link
                  to="/map"
                  className="press-ink-sm inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-teal-ink bg-teal-ink px-7 text-sm font-semibold text-surface hover:bg-emerald-ink focus-ink sm:w-auto"
                >
                  <span>{t('landing.hero.primaryCta')}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>

                <a
                  href="#product-showcase"
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-teal-ink/15 bg-surface px-7 text-sm font-semibold text-emerald-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--emerald-ink)_5%,transparent)] transition-colors duration-150 hover:bg-mint-soft/50 focus-ink sm:w-auto"
                >
                  <span>{t('landing.hero.secondaryCta')}</span>
                </a>
              </motion.div>
            </div>

            <div className="flex justify-center lg:col-span-6">
              <HeroKompiStage />
            </div>
          </div>
        </section>

        {/* ───────────── Block 2.5: Mobile Phones Fan-Out Showcase ───────────── */}
        <MobilePhonesShowcase />

        {/* ───────────── Block 3: Product Showcase & Kompi ───────────── */}
        <section
          id="product-showcase"
          className="relative px-4 pt-4 pb-16 sm:px-6 sm:pb-24 lg:px-8"
        >
          <motion.div {...revealMotion} className="mx-auto max-w-5xl">
            <div className="mb-8 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-ink/15 bg-mint-soft/75 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-teal-ink">
                {t('landing.showcase.eyebrow')}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-emerald-ink sm:text-3xl">
                {t('landing.showcase.title')}
              </h2>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-foreground/75 sm:text-base">
                {t('landing.showcase.subtitle')}
              </p>
            </div>

            <div className="relative">
              <div className="overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_20px_50px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)]">
                {/* Subtle browser/app frame bar */}
                <div className="flex items-center justify-between border-b border-teal-ink/10 bg-background-soft px-4 py-3 sm:px-6">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-peach" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-pill" />
                    <span className="h-2.5 w-2.5 rounded-full bg-background" />
                  </div>
                  <span className="text-xs font-semibold text-foreground/65">
                    {t('landing.showcase.windowLabel')}
                  </span>
                  <span className="w-10" aria-hidden="true" />
                </div>

                {/* Screenshot placeholder slot */}
                <div className="p-3 sm:p-5">
                  <div className="flex aspect-[16/10] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-teal-ink/25 bg-mint-soft/35 p-6 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-ink/15 bg-surface text-teal-ink shadow-sm">
                      <ImageIcon size={26} aria-hidden="true" />
                    </div>
                    <p className="mt-4 max-w-md text-sm font-bold text-emerald-ink sm:text-base">
                      {t('landing.showcase.appPlaceholderTitle')}
                    </p>
                    <p className="mt-1.5 max-w-md text-xs text-foreground/70 sm:text-sm">
                      {t('landing.showcase.appPlaceholderNote')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Kompi placeholder slot: stacks cleanly below on mobile/tablet, overlaps bottom-right on desktop */}
              <motion.div
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { y: [0, -6, 0] }
                }
                transition={
                  shouldReduceMotion
                    ? undefined
                    : { duration: 4, repeat: Infinity, ease: 'easeInOut' }
                }
                className="mt-4 lg:absolute lg:-right-6 lg:-bottom-6 lg:mt-0 lg:w-64"
              >
                <div className="shadow-ink-sm rounded-3xl border-2 border-dashed border-teal-ink/30 bg-butter/85 p-4 backdrop-blur-sm">
                  <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-ink/20 bg-surface px-3 py-1 text-xs font-bold text-emerald-ink">
                      <Sparkles size={13} aria-hidden="true" className="text-teal-ink" />
                      {t('landing.showcase.kompiBadge')}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-emerald-ink sm:text-sm">
                        {t('landing.showcase.kompiPlaceholderTitle')}
                      </p>
                      <p className="mt-1 text-xs leading-snug text-foreground/75">
                        {t('landing.showcase.kompiPlaceholderNote')}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* ───────────── Block 4: Facts & Numbers ───────────── */}
        <section
          id="facts"
          className="border-y border-teal-ink/10 bg-cream px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <motion.div {...revealMotion} className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-extrabold tracking-tight text-emerald-ink sm:text-4xl">
                {t('landing.facts.title')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-foreground/75 sm:text-base">
                {t('landing.facts.description')}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {FACT_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.key}
                    className="flex flex-col items-center rounded-3xl border border-teal-ink/15 bg-surface p-5 text-center shadow-[0_4px_18px_color-mix(in_srgb,var(--emerald-ink)_5%,transparent)] transition-transform duration-200 hover:-translate-y-0.5 sm:p-7"
                  >
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${item.badgeClass}`}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <div className="mt-4 text-4xl font-extrabold tracking-tight text-emerald-ink sm:text-5xl">
                      <AnimatedCounter target={item.value} />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-foreground/80">
                      {t(`landing.facts.items.${item.key}`)}
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </section>

        {/* ───────────── Block 5: Service Graph Examples (Peek Carousel) ───────────── */}
        <section
          id="examples"
          className="bg-background-soft py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <motion.div {...revealMotion} className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center rounded-full border border-teal-ink/15 bg-sky-pill/45 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-ink">
                {t('landing.examples.eyebrow')}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-emerald-ink sm:text-4xl">
                {t('landing.examples.title')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-foreground/75 sm:text-base">
                {t('landing.examples.description')}
              </p>
            </motion.div>
          </div>

          <div
            role="region"
            aria-roledescription="carousel"
            aria-label={t('landing.examples.title')}
            tabIndex={0}
            onKeyDown={handleCarouselKeyDown}
            className="mt-10 focus-ink sm:mt-14"
          >
            {/* Card stage: arrows stay vertically centered to the card height */}
            <div className="relative overflow-x-clip py-4">
              {/* Left peeking tilted card */}
              <button
                type="button"
                onClick={goPrev}
                aria-label={t('landing.examples.prevSlide')}
                className={`absolute top-6 bottom-6 -left-28 z-0 hidden w-40 -rotate-3 cursor-pointer rounded-[2rem] border border-teal-ink/20 p-5 text-left opacity-85 shadow-[0_8px_24px_color-mix(in_srgb,var(--emerald-ink)_6%,transparent)] transition-all duration-300 hover:-translate-y-1 hover:opacity-100 focus-ink md:block lg:-left-20 lg:w-44 xl:-left-14 xl:w-48 ${prevExample.peekBgClass}`}
              >
                <span className="sr-only">{t('landing.examples.prevSlide')}</span>
              </button>

              {/* Right peeking tilted card */}
              <button
                type="button"
                onClick={goNext}
                aria-label={t('landing.examples.nextSlide')}
                className={`absolute top-6 -right-28 bottom-6 z-0 hidden w-40 rotate-3 cursor-pointer rounded-[2rem] border border-teal-ink/20 p-5 text-right opacity-85 shadow-[0_8px_24px_color-mix(in_srgb,var(--emerald-ink)_6%,transparent)] transition-all duration-300 hover:-translate-y-1 hover:opacity-100 focus-ink md:block lg:-right-20 lg:w-44 xl:-right-14 xl:w-48 ${nextExample.peekBgClass}`}
              >
                <span className="sr-only">{t('landing.examples.nextSlide')}</span>
              </button>

              {/* Desktop circular navigation arrows */}
              <button
                type="button"
                onClick={goPrev}
                aria-label={t('landing.examples.prevSlide')}
                className="press-ink-sm absolute top-1/2 left-3 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-teal-ink/25 bg-surface text-emerald-ink hover:bg-acid-yellow/85 focus-ink md:inline-flex lg:left-6 lg:h-12 lg:w-12"
              >
                <ArrowLeft size={18} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={goNext}
                aria-label={t('landing.examples.nextSlide')}
                className="press-ink-sm absolute top-1/2 right-3 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-teal-ink/25 bg-surface text-emerald-ink hover:bg-acid-yellow/85 focus-ink md:inline-flex lg:right-6 lg:h-12 lg:w-12"
              >
                <ArrowRight size={18} aria-hidden="true" />
              </button>

              {/* Center active slide with CSS Grid height lock across all 3 slides */}
              <div className="relative z-10 mx-auto max-w-[76rem] px-4 sm:px-6 md:px-14 lg:px-16 xl:px-20">
                <div className="grid">
                  {EXAMPLE_ITEMS.map((item) => (
                    <div
                      key={item.key}
                      aria-hidden="true"
                      className="pointer-events-none invisible col-start-1 row-start-1 grid items-center gap-6 rounded-[2rem] border border-teal-ink/20 p-5 select-none sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10"
                    >
                      <ExampleSlideBody example={item} isSizer />
                    </div>
                  ))}

                  <AnimatePresence mode="wait" custom={slideDirection}>
                    <motion.article
                      key={activeExample.key}
                      custom={slideDirection}
                      initial={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, x: slideDirection * 48 }
                      }
                      animate={
                        shouldReduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }
                      }
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, x: slideDirection * -48 }
                      }
                      transition={{
                        duration: shouldReduceMotion ? 0.15 : 0.3,
                        ease: EASE_OUT,
                      }}
                      drag={shouldReduceMotion ? false : 'x'}
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.18}
                      onDragEnd={handleDragEnd}
                      style={{ touchAction: 'pan-y' }}
                      className={`col-start-1 row-start-1 grid h-full items-center gap-6 rounded-[2rem] border border-teal-ink/20 p-5 shadow-[0_18px_46px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)] sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10 ${activeExample.cardBgClass}`}
                    >
                      <ExampleSlideBody example={activeExample} />
                    </motion.article>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Bottom pagination & mobile arrow controls */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 px-4">
              <button
                type="button"
                onClick={goPrev}
                aria-label={t('landing.examples.prevSlide')}
                className="press-ink-sm inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-teal-ink/25 bg-surface text-emerald-ink hover:bg-acid-yellow/85 focus-ink md:hidden"
              >
                <ArrowLeft size={16} aria-hidden="true" />
              </button>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {EXAMPLE_ITEMS.map((item, index) => {
                  const isActive = index === activeExampleIndex;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => goTo(index)}
                      aria-current={isActive ? 'true' : undefined}
                      aria-label={t('landing.examples.goToSlide', {
                        number: index + 1,
                        title: t(`landing.examples.${item.key}.title`),
                      })}
                      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-all duration-200 focus-ink ${
                        isActive
                          ? 'border-teal-ink bg-teal-ink px-4 text-surface shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)]'
                          : 'border-teal-ink/20 bg-surface text-emerald-ink hover:bg-mint-soft/50'
                      }`}
                    >
                      <span className="tabular-nums">0{index + 1}</span>
                      <span className="hidden sm:inline">
                        · {t(`landing.examples.${item.key}.badge`)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={goNext}
                aria-label={t('landing.examples.nextSlide')}
                className="press-ink-sm inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-teal-ink/25 bg-surface text-emerald-ink hover:bg-acid-yellow/85 focus-ink md:hidden"
              >
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* ───────────── Block 6: Why DKompass (2x2 Grid) ───────────── */}
        <section
          id="why-dkompass"
          className="border-t border-teal-ink/10 bg-cream px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
        >
          <div className="mx-auto max-w-6xl">
            <motion.div {...revealMotion} className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center rounded-full border border-teal-ink/15 bg-mint-soft/75 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-teal-ink">
                {t('landing.why.eyebrow')}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-emerald-ink sm:text-4xl">
                {t('landing.why.title')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-foreground/75 sm:text-base">
                {t('landing.why.description')}
              </p>
            </motion.div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
              {WHY_CARDS.map((card) => {
                const Icon = card.icon;
                const rawBullets = t(`landing.why.cards.${card.key}.bullets`, {
                  returnObjects: true,
                });
                const bullets = Array.isArray(rawBullets)
                  ? (rawBullets as string[])
                  : [];

                return (
                  <motion.article
                    key={card.key}
                    {...revealMotion}
                    className="flex flex-col rounded-3xl border border-teal-ink/15 bg-surface p-6 shadow-[0_6px_24px_color-mix(in_srgb,var(--emerald-ink)_5%,transparent)] transition-transform duration-200 hover:-translate-y-0.5 sm:p-8"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span
                        className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${card.iconBgClass}`}
                      >
                        <Icon size={22} aria-hidden="true" />
                      </span>
                      <span className="rounded-full border border-teal-ink/10 bg-background-soft px-3 py-1 text-[11px] font-semibold text-foreground/70">
                        DKompass
                      </span>
                    </div>

                    {/* Visual / illustration placeholder strip */}
                    <div
                      className={`mt-5 flex h-28 items-center justify-center rounded-2xl border border-dashed border-teal-ink/20 px-4 text-center ${card.previewBgClass}`}
                    >
                      <span className="text-xs font-semibold text-foreground/70">
                        {t('landing.why.visualSlotLabel')}
                      </span>
                    </div>

                    <h3 className="mt-6 text-xl font-extrabold tracking-tight text-emerald-ink">
                      {t(`landing.why.cards.${card.key}.title`)}
                    </h3>
                    <p className="mt-1.5 text-sm font-bold text-teal-ink">
                      {t(`landing.why.cards.${card.key}.tagline`)}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-foreground/80">
                      {t(`landing.why.cards.${card.key}.description`)}
                    </p>

                    <ul className="mt-5 space-y-2 border-t border-teal-ink/10 pt-4">
                      {bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2.5 text-sm text-emerald-ink"
                        >
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint-soft text-teal-ink">
                            <Check size={12} aria-hidden="true" />
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ───────────── Block 7: Final CTA ───────────── */}
        <section
          id="get-started"
          className="bg-background-soft px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <motion.div
            {...revealMotion}
            className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-teal-ink px-6 py-14 text-center text-surface shadow-[0_20px_50px_color-mix(in_srgb,var(--emerald-ink)_18%,transparent)] sm:px-12 sm:py-20"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -left-16 h-64 w-64 rounded-full bg-background/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -bottom-20 h-64 w-64 rounded-full bg-sky-pill/15 blur-3xl"
            />

            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-3xl font-extrabold tracking-tight text-surface sm:text-4xl lg:text-5xl">
                {t('landing.cta.title')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-surface/85 sm:text-lg">
                {t('landing.cta.description')}
              </p>
              <div className="mt-8 flex justify-center">
                <Link
                  to="/map"
                  className="press-ink-sm inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-emerald-ink bg-background px-8 text-sm font-bold text-emerald-ink hover:bg-acid-yellow focus-ink"
                  style={{ ['--ink-shadow' as string]: 'var(--emerald-ink)' }}
                >
                  <span>{t('landing.cta.button')}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ───────────── Block 8: News ───────────── */}
        <section
          id="news"
          className="border-t border-teal-ink/10 bg-cream px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
        >
          <div className="mx-auto max-w-6xl">
            <motion.div {...revealMotion} className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-ink/15 bg-amber-soft/75 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-ink">
                <Newspaper size={13} aria-hidden="true" className="text-teal-ink" />
                {t('landing.news.eyebrow')}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-emerald-ink sm:text-4xl">
                {t('landing.news.title')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-foreground/75 sm:text-base">
                {t('landing.news.description')}
              </p>
            </motion.div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              {(['card1', 'card2'] as const).map((cardKey, index) => (
                <motion.article
                  key={cardKey}
                  {...revealMotion}
                  className="flex flex-col overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_6px_22px_color-mix(in_srgb,var(--emerald-ink)_5%,transparent)]"
                >
                  <div className="flex aspect-[16/9] w-full flex-col items-center justify-center border-b border-teal-ink/10 bg-mint-soft/35 p-6 text-center">
                    <ImageIcon size={24} aria-hidden="true" className="text-teal-ink" />
                    <span className="mt-2 text-xs font-bold text-emerald-ink">
                      {t('landing.news.coverPlaceholder')}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <h3 className="text-lg font-extrabold text-emerald-ink sm:text-xl">
                        {t(`landing.news.${cardKey}.title`)}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-foreground/75">
                        {t(`landing.news.${cardKey}.description`)}
                      </p>
                    </div>

                    <div className="mt-5">
                      <a
                        href={`#news-${index + 1}`}
                        onClick={(event) => event.preventDefault()}
                        className="inline-flex items-center gap-1.5 rounded-full text-sm font-bold text-teal-ink transition-colors hover:text-emerald-ink focus-ink"
                      >
                        <span>{t('landing.news.readMore')}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ───────────── Block 9: Footer ───────────── */}
      <footer className="border-t border-teal-ink/10 bg-surface px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Link
              to="/"
              onClick={() =>
                window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })
              }
              aria-label={t('landing.nav.homeAria')}
              className="group inline-flex items-center rounded-full focus-ink"
            >
              <BrandLogo />
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-foreground/70 sm:text-sm">
              {t('landing.footer.tagline')}
            </p>
          </div>

          <div className="flex flex-col gap-3 md:items-end">
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-4 text-sm font-semibold text-emerald-ink"
            >
              <a
                href="#why-dkompass"
                className="rounded-full py-1 transition-colors hover:text-teal-ink focus-ink"
              >
                {t('landing.footer.about')}
              </a>
              <a
                href="#datenschutz"
                onClick={(event) => event.preventDefault()}
                className="rounded-full py-1 transition-colors hover:text-teal-ink focus-ink"
              >
                {t('landing.footer.datenschutz')}
              </a>
              <a
                href="#impressum"
                onClick={(event) => event.preventDefault()}
                className="rounded-full py-1 transition-colors hover:text-teal-ink focus-ink"
              >
                {t('landing.footer.impressum')}
              </a>
            </nav>
            <p className="text-xs text-foreground/55">
              {t('landing.footer.placeholderNote')}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
