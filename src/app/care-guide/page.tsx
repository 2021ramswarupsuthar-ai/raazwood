import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { NATURAL_WOOD_NOTE } from '@/config/store';

export const metadata: Metadata = { title: 'Care guide for sheesham furniture', description: 'How to clean, protect and polish solid sheesham wood furniture.', alternates: { canonical: '/care-guide' } };

export default function CareGuide() {
  return (
    <LegalPage title="Care guide" intro="Solid wood lasts for years with a few simple habits.">
      <h2>Every week</h2>
      <ul><li>Dust with a soft, dry cloth along the grain.</li><li>Wipe spills straight away.</li><li>Use coasters and mats under hot or wet things.</li></ul>
      <h2>Where to place it</h2>
      <ul><li>Away from direct sunlight, heaters and damp walls.</li><li>Lift furniture to move it: dragging loosens joints and marks floors.</li></ul>
      <h2>Polishing</h2>
      <p>Polish a few times a year with a product that suits the finish. Test on a hidden spot first. Avoid abrasive pads and strong chemicals.</p>
      <h2>About natural wood</h2>
      <p>{NATURAL_WOOD_NOTE}</p>
    </LegalPage>
  );
}
