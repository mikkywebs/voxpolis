import { SOCIAL } from '@/lib/site';

// Official brand marks (Simple Icons, 24x24).
const ICON: Record<string, string> = {
  x: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z',
  facebook:
    'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
};

/** "Follow Voxpolis" links. tone: dark (footer) or light (pages). */
export default function SocialLinks({ tone = 'light', label = true }: { tone?: 'light' | 'dark'; label?: boolean }) {
  const btn =
    tone === 'dark'
      ? 'border-gray-700 text-gray-300 hover:text-white hover:border-blue-500'
      : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 hover:border-blue-500';
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {label && <span className={`text-xs font-semibold ${tone === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>Follow Voxpolis</span>}
      {(Object.keys(SOCIAL) as (keyof typeof SOCIAL)[]).map((k) => (
        <a
          key={k}
          href={SOCIAL[k].url}
          target="_blank"
          rel="noopener me"
          aria-label={`Voxpolis on ${SOCIAL[k].name}`}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${btn}`}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
            <path d={ICON[k]} />
          </svg>
          {k === 'x' ? SOCIAL.x.handle : SOCIAL.facebook.name}
        </a>
      ))}
    </div>
  );
}
