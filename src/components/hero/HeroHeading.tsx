/** The only place the decorative serif is used. Sits above the product or banner, never on top of it. */
export default function HeroHeading({ headline, subline }: { headline: string; subline: string }) {
  return (
    <div className="container-x pt-10 text-center sm:pt-14">
      <h1 className="font-hero mx-auto max-w-3xl text-[2.6rem] font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl">{headline}</h1>
      {subline && <p className="mx-auto mt-4 max-w-xl text-base text-ink/65">{subline}</p>}
    </div>
  );
}
