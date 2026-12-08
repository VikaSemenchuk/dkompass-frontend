import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface AuthCardProps {
  title: string;
  children: ReactNode;
}

export function AuthCard({ title, children }: AuthCardProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-mint px-4 py-10 text-forest">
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
