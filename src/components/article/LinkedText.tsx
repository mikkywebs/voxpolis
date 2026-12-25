import { Fragment } from 'react';

// [text](https://…) or a bare https:// / www. address
const LINK = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)|((?:https?:\/\/|www\.)[^\s<>"]+)/g;
const OURS = /^https?:\/\/(www\.)?voxpolis\.app(\/|$)/i;

/** Story text with web addresses turned into links. Our own links open in the same tab; others in a new tab. */
export default function LinkedText({ text }: { text: string }) {
  if (!text || !/https?:\/\/|www\./i.test(text)) return <>{text}</>;
  const out: (string | JSX.Element)[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  LINK.lastIndex = 0;
  while ((m = LINK.exec(text))) {
    let raw = m[2] || m[3];
    let label = m[1];
    let end = m.index + m[0].length;
    if (!m[1]) {
      // a bare address: leave trailing punctuation outside the link ("see www.x.com.")
      const trail = raw.match(/[.,;:!?)\]'"’”]+$/)?.[0] || '';
      raw = raw.slice(0, raw.length - trail.length);
      end -= trail.length;
      label = raw.replace(/^https?:\/\//, '').replace(/\/$/, '');
    }
    const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    out.push(text.slice(last, m.index));
    const ours = OURS.test(href);
    out.push(
      <a
        key={m.index}
        href={ours ? href.replace(OURS, '/') : href}
        {...(ours ? {} : { target: '_blank', rel: 'noopener' })}
        className="text-blue-700 dark:text-blue-400 underline underline-offset-2 decoration-1 hover:decoration-2 break-words"
      >
        {label}
      </a>
    );
    last = end;
  }
  out.push(text.slice(last));
  return (
    <>
      {out.map((x, i) => (
        <Fragment key={i}>{x}</Fragment>
      ))}
    </>
  );
}
