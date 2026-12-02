import { useState } from 'react'

type Language = 'DE' | 'EN' | 'UKR' | 'RU'

const LANGUAGES: Language[] = ['DE', 'EN', 'UKR', 'RU']

function LanguageSelector({
  lang,
  onSelect,
  className,
}: {
  lang: Language
  onSelect: (language: Language) => void
  className: string
}) {
  return (
    <div
      role="group"
      aria-label="Select language"
      className={`btn-brutal-pill bg-mint px-4 py-2 text-[11px] ${className}`}
    >
      {LANGUAGES.map((language, index) => (
        <span key={language} className="inline-flex items-center">
          {index > 0 && <span className="mx-1">/</span>}
          <button
            type="button"
            onClick={() => onSelect(language)}
            aria-pressed={lang === language}
            className={`cursor-pointer ${
              lang === language
                ? 'underline decoration-2'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            {language}
          </button>
        </span>
      ))}
    </div>
  )
}

export function Hero() {
  const [lang, setLang] = useState<Language>('EN')
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-mint text-forest">
      <header className="relative z-20 mx-auto w-full max-w-[1400px] px-4 pt-4 sm:px-8 sm:pt-5">
        <nav
          className="flex items-center justify-between gap-3"
          aria-label="Primary Navigation"
        >
          <div className="hidden items-center gap-2.5 md:flex">
            <a
              href="#categories"
              className="btn-brutal-pill bg-peach px-5 py-2 text-[11px]"
            >
              Categories
            </a>
            <a
              href="#how-it-works"
              className="btn-brutal-pill bg-peach px-5 py-2 text-[11px]"
            >
              How It Works
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="Toggle menu"
            className="btn-brutal-pill cursor-pointer bg-peach px-4 py-2 text-[11px] md:hidden"
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>

          <a
            href="#"
            aria-label="dkompass home"
            className="group flex h-11 w-8 items-center justify-center rounded-full border-[1.5px] border-forest bg-forest text-mint shadow-[0_3px_0_rgba(5,64,50,0.28)] transition-transform hover:scale-105"
          >
            <svg
              className="h-6 w-5"
              viewBox="0 0 24 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="3"
                width="18"
                height="26"
                rx="9"
                stroke="#78EC99"
                strokeWidth="2"
              />
              <circle cx="9.5" cy="12" r="1.5" fill="#78EC99" />
              <circle cx="14.5" cy="12" r="1.5" fill="#78EC99" />
              <path
                d="M9 17.5C10.2 19 13.8 19 15 17.5"
                stroke="#78EC99"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M12 22V26"
                stroke="#78EC99"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </a>

          <div className="flex items-center gap-2.5">
            <LanguageSelector
              lang={lang}
              onSelect={setLang}
              className="hidden sm:inline-flex"
            />
            <a
              href="#start-path"
              className="btn-brutal-pill bg-sky-pill px-4 py-2 text-[11px] sm:px-5"
            >
              Start Path
            </a>
          </div>
        </nav>

        {menuOpen && (
          <div className="card-brutal-drawer animate-brutal-pop mt-3 flex flex-wrap items-center justify-center gap-2.5 p-3 md:hidden">
            <a
              href="#categories"
              className="btn-brutal-pill bg-peach px-4 py-2 text-[11px]"
            >
              Categories
            </a>
            <a
              href="#how-it-works"
              className="btn-brutal-pill bg-peach px-4 py-2 text-[11px]"
            >
              How It Works
            </a>
            <LanguageSelector
              lang={lang}
              onSelect={setLang}
              className="sm:hidden"
            />
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-6 pt-8 text-center sm:px-6">
        <p className="font-script-brutal mb-3 -rotate-3 text-2xl font-bold tracking-wide text-forest sm:text-3xl">
          meet dkompass
        </p>

        <h1 className="font-display-brutal text-[clamp(2rem,6.3vw,5.6rem)] uppercase leading-[0.94] tracking-[-0.02em] text-forest">
          <span className="block sm:whitespace-nowrap">YOUR POCKET GUIDE</span>
          <span className="block sm:whitespace-nowrap">TO SURVIVING</span>
          <span className="block sm:whitespace-nowrap">GERMANY, ONE</span>
          <span className="block sm:whitespace-nowrap">STEP AT A TIME.</span>
        </h1>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:mt-10">
          <a
            href="#roadmap"
            className="btn-brutal-pill gap-2.5 bg-acid-yellow px-7 py-3.5 text-xs sm:text-sm"
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <polygon
                points="15.5 8.5 13.2 13.2 8.5 15.5 10.8 10.8 15.5 8.5"
                fill="currentColor"
              />
            </svg>
            OPEN ROADMAP
          </a>

          <div className="relative inline-block">
            <a
              href="#steps"
              className="btn-brutal-pill gap-2 bg-surface px-7 py-3.5 text-xs sm:text-sm"
            >
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"
                />
              </svg>
              EXPLORE STEPS
            </a>
          </div>
        </div>
      </main>
    </div>
  )
}
