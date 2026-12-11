/** Private customer photos, served only to a signed-in admin by /admin/attachment/[id]. */
export default function AttachmentGrid({ ids }: { ids: string[] }) {
  if (ids.length === 0) return <p className="mt-3 text-ink/70">No photos.</p>;
  return (
    <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {ids.map((id, n) => (
        <li key={id}>
          <a href={`/admin/attachment/${id}`} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- private, uncached admin image */}
            <img src={`/admin/attachment/${id}`} alt={`Customer photo ${n + 1}`} className="aspect-square w-full rounded-lg object-cover ring-1 ring-line" />
          </a>
        </li>
      ))}
    </ul>
  );
}
