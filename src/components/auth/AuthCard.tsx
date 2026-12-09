import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { BrandMark } from '../service-navigator/MapChrome';

interface AuthCardProps {
  title: string;
  children: ReactNode;
}

export function AuthCard({ title, children }: AuthCardProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background-soft text-foreground">
      <header className="border-b border-teal-ink/10">
        <div className="flex h-14 items-center justify-between gap-2 px-4 sm:px-6 md:h-16 lg:px-8">
          <Link
            to="/"
            className="group flex min-h-11 items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:gap-3"
          >
            <BrandMark className="transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
            <span className="text-[15px] font-bold leading-none tracking-[-0.02em] text-emerald-ink sm:text-base">
              dkompass
            </span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <main className="w-full max-w-md rounded-3xl border border-teal-ink/10 bg-surface p-6 shadow-[0_8px_24px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] sm:p-8">
          <h1 className="mb-6 text-2xl font-bold leading-tight tracking-[-0.02em] text-emerald-ink">
            {title}
          </h1>
          {children}
        </main>
      </div>
    </div>
  );
}
