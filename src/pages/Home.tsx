import { Hero } from '../components/landing/Hero';
import { ManifestoSection } from '../components/landing/ManifestoSection';
import { PhoneShowcaseSection } from '../components/landing/PhoneShowcaseSection';

export function Home() {
  return (
    <div className="min-h-screen text-emerald-ink antialiased">
      <Hero />
      <PhoneShowcaseSection />
      <ManifestoSection />
    </div>
  );
}

export default Home;
