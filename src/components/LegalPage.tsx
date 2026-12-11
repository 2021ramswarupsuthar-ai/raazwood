export default function LegalPage({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <div className="container-x max-w-3xl py-12">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      {intro && <p className="mt-3 text-lg text-ink/70">{intro}</p>}
      <div className="mt-8 space-y-4 leading-relaxed text-ink/80 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">{children}</div>
    </div>
  );
}

/** Owner-written terms keep their line breaks: one paragraph per line. */
export function Paragraphs({ text }: { text: string }) {
  return <>{text.split('\n').filter((t) => t.trim()).map((t, i) => <p key={i}>{t}</p>)}</>;
}
