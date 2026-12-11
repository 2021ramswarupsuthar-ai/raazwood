import Image from 'next/image';
import Link from 'next/link';
import HeroHeading from './HeroHeading';

/** Fallback when no showcase products or banners are set up: headline, one button, one large piece. */
export default function StaticHero({ headline, subline, ctaLabel, ctaHref }: { headline: string; subline: string; ctaLabel: string; ctaHref: string }) {
  return (
    <section aria-label="Raazwood" className="hero-surface pb-10">
      <HeroHeading headline={headline} subline={subline} />
      <div className="container-x mt-6 flex justify-center">
        <Link href={ctaHref} className="btn btn-primary">{ctaLabel}</Link>
      </div>
      <div className="relative mx-auto mt-4 aspect-[4/3] w-full max-w-3xl">
        <Image src="/renders/bed.webp" alt="Solid wood bed (illustrative 3D render)" fill priority sizes="(min-width: 800px) 768px, 100vw" className="object-contain" />
      </div>
    </section>
  );
}
