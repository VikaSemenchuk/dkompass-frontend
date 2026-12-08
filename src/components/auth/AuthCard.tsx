import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../LanguageSwitcher';

interface AuthCardProps {
  title: string;
  children: ReactNode;
}

export function AuthCard({ title, children }: AuthCardProps) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-mint px-4 py-10 text-forest">
      <div className="absolute right-4 top-4">
        <LanguageSwitcher />
      </div>

      <Link
        to="/"
        className="font-display-brutal mb-6 text-2xl uppercase tracking-tight"
      >
        dkompass
      </Link>

      <main className="card-brutal-drawer w-full max-w-md p-6 sm:p-8">
        <h1 className="font-display-brutal mb-6 text-2xl uppercase leading-tight">
          {title}
        </h1>
        {children}
      </main>
    </div>
  );
}
