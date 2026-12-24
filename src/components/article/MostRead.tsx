import Link from 'next/link';
import { articlePath } from '@/lib/paths';

/** "Most read" list (same look as the homepage side column). */
export default function MostRead({ items }: { items: { slug: string; country_code: string; title: string }[] }) {
  if (items.length < 3) return null;
  return (
    <section aria-labelledby="most-read-story" className="rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 font-sans">
      <h2 id="most-read-story" className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">
        Most read
      </h2>
      <ol className="space-y-3">
        {items.map((a, i) => (
          <li key={a.slug} className="flex gap-3">
            <span className="text-lg font-black text-blue-600 dark:text-blue-400 tabular-nums leading-none w-4 shrink-0">{i + 1}</span>
            <Link href={articlePath(a)} className="text-[13px] font-bold leading-snug text-gray-900 dark:text-gray-100 hover:text-blue-700 hover:underline line-clamp-3">
              {a.title}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
