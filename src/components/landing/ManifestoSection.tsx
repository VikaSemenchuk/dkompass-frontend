export function ManifestoSection() {
  return (
    <section
      id="start-path"
      className="bg-cream px-4 py-16 sm:px-8 sm:py-24 md:py-32"
    >
      <div className="mx-auto max-w-5xl">
        <p className="mx-auto max-w-md text-center text-xs font-black uppercase leading-snug tracking-wide text-teal-ink sm:text-sm md:text-base">
          DKOMPASS STARTED WITH NEWCOMERS,
          <br />
          A STACK OF FORMS, AND ONE BIG IDEA:
        </p>

        <h2 className="mt-10 flex flex-col sm:mt-14">
          <span className="text-manifesto-line self-start text-5xl sm:text-7xl md:text-8xl lg:text-9xl">
            RELOCATION
          </span>

          <span className="text-manifesto-line mt-1 self-center text-5xl sm:mt-2 sm:text-7xl md:text-8xl lg:text-9xl">
            SHOULD <span className="ml-2 sm:ml-4">FEEL</span>
          </span>

          <span className="text-manifesto-line relative mt-1 self-end text-5xl sm:mt-2 sm:text-7xl md:text-8xl lg:text-9xl">
            <span
              aria-hidden="true"
              className="absolute inset-0 translate-x-0.5 translate-y-0.5 select-none text-teal-ink/20 sm:translate-x-1 sm:translate-y-1"
            >
              LIGHTER
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-0 -translate-x-px -translate-y-px select-none text-teal-ink/15"
            >
              LIGHTER
            </span>
            <span className="relative text-cream drop-shadow-sm">
              LIGHTER
            </span>
          </span>
        </h2>
      </div>
    </section>
  );
}
