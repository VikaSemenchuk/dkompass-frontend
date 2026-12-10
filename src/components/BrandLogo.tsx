// The dkompass logo (mascot + word mark) for the page headers.
// It already contains the name, so no separate "dkompass" text is needed.
export function BrandLogo() {
  return (
    <img
      src="/dkompass.svg"
      alt="dkompass"
      className="h-8 w-auto transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none sm:h-9"
    />
  );
}
