import { POLICY } from '@/config/store';

/** Shown only when the owner sets a real offer or delivery note (NEXT_PUBLIC_OFFER_BANNER). */
export default function AnnouncementBar() {
  if (!POLICY.offerBanner) return null;
  return <p className="bg-walnut px-4 py-2 text-center text-[13px] font-medium text-brand-light">{POLICY.offerBanner}</p>;
}
