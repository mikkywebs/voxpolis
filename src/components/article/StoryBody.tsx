import { Fragment } from 'react';
import AdSlot from '@/components/article/AdSlot';
import { ArticleData } from '@/lib/news';

/**
 * Flexible story body (editorial v3): the shape follows the news.
 * Opening paragraphs, then story-specific sections; the analysis section is clearly signposted.
 */
// Story text: larger, comfortable line height, near-black for contrast (Source Serif 4).
const P = 'text-[19px] sm:text-[21px] leading-[1.75] text-gray-900 dark:text-gray-100 tracking-[0.003em]';

function paras(text?: string) {
  return (text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

function slugId(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
}

type ReadAlsoItem = { title: string; href: string };

/** How many "Read also" links a story gets: 1 under 600 words, 2 up to 1,199, 3 from 1,200. */
export function readAlsoCount(a: ArticleData): number {
  const text = [a.lead || '', ...(a.sections || []).flatMap((s) => s.paragraphs || [])].join(' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  return words >= 1200 ? 3 : words >= 600 ? 2 : 1;
}

function ReadAlsoBox({ item }: { item: ReadAlsoItem }) {
  return (
    <aside aria-label="Read also" className="not-prose font-sans border-l-4 border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 rounded-r-lg px-4 py-3">
      <a href={item.href} className="group block text-[16px] sm:text-[18px] leading-snug">
        <span className="font-black uppercase tracking-wider text-blue-700 dark:text-blue-400 text-xs sm:text-[13px] mr-2">Read also:</span>
        <span className="font-bold text-gray-900 dark:text-white group-hover:underline underline-offset-2">{item.title}</span>
      </a>
    </aside>
  );
}

export default function StoryBody({ a, adsAllowed, readAlso = [] }: { a: ArticleData; adsAllowed: boolean; readAlso?: ReadAlsoItem[] }) {
  const lead = paras(a.lead);
  const sections = (a.sections || []).filter((s) => s.paragraphs?.length);
  const keyPoints = (a.key_points || []).filter(Boolean);
  const midAfter = Math.max(0, Math.floor(sections.length / 2) - 1); // ad between sections, not inside them

  // "Read also" links, spread evenly through the story. Allowed spots: after any paragraph except
  // the first one, the very last one, and the one just before the mid-article ad. At least 2 paragraphs apart.
  const spots: string[] = [];
  lead.forEach((_, i) => i > 0 && spots.push(`l${i}`));
  sections.forEach((sec, i) => sec.paragraphs.forEach((_, j) => !(i === midAfter && j === sec.paragraphs.length - 1 && sections.length > 1) && spots.push(`s${i}-${j}`)));
  const lastSpot = sections.length ? `s${sections.length - 1}-${sections[sections.length - 1].paragraphs.length - 1}` : `l${lead.length - 1}`;
  const usable = spots.filter((k) => k !== lastSpot);
  const raAt = new Map<string, ReadAlsoItem>();
  const want = Math.min(readAlso.length, Math.max(0, Math.floor((usable.length + 2) / 3))); // room for gaps
  let lastIdx = -10;
  for (let k = 1; k <= want; k++) {
    let idx = Math.round((k * usable.length) / (want + 1)) - 1;
    idx = Math.max(idx, lastIdx + 3, 0);
    if (idx >= usable.length) break;
    raAt.set(usable[idx], readAlso[raAt.size]);
    lastIdx = idx;
  }
  // Very short stories: still one link, after the middle paragraph (or at the end if there is only one).
  if (!raAt.size && readAlso.length) raAt.set(spots[Math.floor(spots.length / 2)] || lastSpot, readAlso[0]);

  // Unique anchor for each subheading (two identical headings get -2, -3…)
  const used = new Map<string, number>();
  const ids = sections.map((s) => {
    const base = slugId(s.heading) || 'section';
    const n = (used.get(base) || 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
  // "In this story" contents: shown when the story has at least 2 parts to jump to
  const toc = [
    ...sections.map((s, i) => ({ id: ids[i], label: s.heading, analysis: s.kind === 'analysis' })),
    ...(a.what_to_watch ? [{ id: 'what-to-watch', label: 'What to watch', analysis: false }] : []),
  ];

  return (
    <div className="space-y-8 font-serif [font-family:var(--font-reading),Georgia,serif] [text-rendering:optimizeLegibility]">
      {keyPoints.length > 0 && (
        <section aria-labelledby="at-a-glance" className="rounded-xl bg-slate-100/80 dark:bg-slate-900 p-5 sm:p-6 font-sans">
          <h2 id="at-a-glance" className="text-xs font-bold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-300 mb-3">At a glance</h2>
          <ul className="space-y-2 list-disc pl-5 text-[17px] sm:text-[18px] leading-relaxed text-gray-800 dark:text-gray-200">
            {keyPoints.map((k, i) => (
              <li key={i}>{k}</li>
            ))}
          </ul>
        </section>
      )}

      {lead.length > 0 && (
        <div className="space-y-6">
          {lead.map((p, i) => (
            <Fragment key={i}>
              <p className={i === 0 ? `${P} sm:text-[22px] font-semibold text-gray-950 dark:text-white` : P}>{p}</p>
              {raAt.has(`l${i}`) && <ReadAlsoBox item={raAt.get(`l${i}`)!} />}
            </Fragment>
          ))}
        </div>
      )}

      {toc.length >= 2 && (
        <nav aria-label="In this story" className="font-sans rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/60 p-4 sm:p-5">
          <details open className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold uppercase tracking-[0.15em] text-gray-600 dark:text-gray-300 [&::-webkit-details-marker]:hidden">
              In this story
              <span aria-hidden="true" className="text-base leading-none transition-transform group-open:rotate-180">⌄</span>
            </summary>
            <ol className={`mt-3 grid gap-x-6 gap-y-1.5 ${toc.length >= 4 ? 'sm:grid-cols-2' : ''}`}>
              {toc.map((t, i) => (
                <li key={t.id} className="flex gap-2 text-[16px] sm:text-[17px] leading-snug">
                  <span className="w-5 shrink-0 text-right font-bold tabular-nums text-blue-600 dark:text-blue-400">{i + 1}.</span>
                  <a href={`#${t.id}`} className="text-gray-800 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-300 hover:underline underline-offset-2">
                    {t.label}
                    {t.analysis && <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500">Analysis</span>}
                  </a>
                </li>
              ))}
            </ol>
          </details>
        </nav>
      )}

      <AdSlot slotLocation="below_dek" isAllowed={adsAllowed} />

      {sections.map((s, i) => {
        const isAnalysis = s.kind === 'analysis';
        return (
          <div key={i} className="space-y-4">
            <section
              id={ids[i]}
              aria-labelledby={`h-${i}`}
              className={`scroll-mt-24 ${isAnalysis ? 'space-y-4 border-t border-gray-200 dark:border-gray-800 pt-6' : 'space-y-4'}`}
            >
              {isAnalysis && (
                <span className="inline-block font-sans text-[11px] font-bold uppercase tracking-[0.15em] text-white bg-slate-900 dark:bg-white dark:text-slate-900 px-2 py-1 rounded">
                  Analysis
                </span>
              )}
              <h2 id={`h-${i}`} className="font-sans text-[24px] sm:text-[28px] leading-tight font-extrabold tracking-tight text-gray-900 dark:text-white pt-2">
                {s.heading}
              </h2>
              <div className="space-y-6">
                {s.paragraphs.map((p, j) => (
                  <Fragment key={j}>
                    <p className={P}>{p}</p>
                    {raAt.has(`s${i}-${j}`) && <ReadAlsoBox item={raAt.get(`s${i}-${j}`)!} />}
                  </Fragment>
                ))}
              </div>
            </section>
            {i === midAfter && sections.length > 1 && <AdSlot slotLocation="mid_article" isAllowed={adsAllowed} />}
          </div>
        );
      })}

      {a.what_to_watch && (
        <p id="what-to-watch" className={`${P} scroll-mt-24`}>
          <strong className="font-sans text-[17px] sm:text-[18px] text-gray-900 dark:text-white">What to watch: </strong>
          {a.what_to_watch}
        </p>
      )}
    </div>
  );
}
