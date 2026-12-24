'use client';

import { useEffect, useRef } from 'react';
import { SOCIAL } from '@/lib/site';

const ordinal = (n: number) => {
  const v = n % 100;
  return `${n.toLocaleString('en-GB')}${v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
};

/** Light confetti on a full-screen canvas (no library). Skipped for readers who prefer reduced motion. */
function useConfetti(canvas: React.RefObject<HTMLCanvasElement>) {
  useEffect(() => {
    const c = canvas.current;
    if (!c || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = (c.width = window.innerWidth * dpr);
    const H = (c.height = window.innerHeight * dpr);
    const colours = ['#16a34a', '#2563eb', '#f59e0b', '#dc2626', '#9333ea', '#25D366', '#ffffff'];
    const N = window.innerWidth < 640 ? 110 : 180;
    const bits = Array.from({ length: N }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const angle = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9;
      const speed = (9 + Math.random() * 9) * dpr;
      return {
        x: fromLeft ? 0 : W,
        y: H * 0.75,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: (6 + Math.random() * 6) * dpr,
        h: (3 + Math.random() * 4) * dpr,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        colour: colours[i % colours.length],
      };
    });
    let frame = 0;
    let raf = 0;
    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, W, H);
      for (const b of bits) {
        b.vy += 0.25 * dpr; // gravity
        b.vx *= 0.99;
        b.x += b.vx;
        b.y += b.vy;
        b.r += b.vr;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.globalAlpha = Math.max(0, 1 - frame / 200);
        ctx.fillStyle = b.colour;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      }
      if (frame < 200) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [canvas]);
}

/** "You helped this story reach N readers" thank-you, with the WhatsApp channel first and our other accounts below. */
export default function MilestoneCelebration({ count, onClose }: { count: number; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useConfetti(canvas);

  useEffect(() => {
    closeBtn.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const others = [
    { k: 'facebook', label: 'Facebook', url: SOCIAL.facebook.url },
    { k: 'x', label: `X ${SOCIAL.x.handle}`, url: SOCIAL.x.url },
    { k: 'youtube', label: `YouTube ${SOCIAL.youtube.handle}`, url: SOCIAL.youtube.url },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-3 sm:p-6 font-sans" role="dialog" aria-modal="true" aria-labelledby="milestone-title">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 w-full h-full" aria-hidden="true" />
      <div className="relative w-full max-w-sm rounded-3xl bg-white dark:bg-neutral-900 shadow-2xl p-6 text-center">
        <button
          ref={closeBtn}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 w-8 h-8 rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-neutral-800 text-xl leading-none"
        >
          ×
        </button>
        <div className="text-4xl" aria-hidden="true">
          🎉
        </div>
        <h2 id="milestone-title" className="mt-2 text-2xl font-black text-gray-900 dark:text-white">
          You&apos;re our {ordinal(count)} reader!
        </h2>
        <p className="mt-2 text-[15px] text-gray-600 dark:text-gray-300">
          You just helped this story reach <strong>{count.toLocaleString('en-GB')} readers</strong>. Thank you for reading Voxpolis.
        </p>

        <a
          href={SOCIAL.whatsapp.url}
          target="_blank"
          rel="noopener"
          className="mt-5 flex items-center justify-center gap-2 w-full rounded-2xl bg-[#25D366] hover:bg-[#1ebe5b] text-white font-black py-3 text-[15px]"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
          </svg>
          Join our WhatsApp channel
        </a>
        <p className="mt-2 text-xs text-gray-500">Get the day&apos;s big political stories on your phone. Free.</p>

        <div className="mt-5 pt-4 border-t border-gray-100 dark:border-neutral-800">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Also follow us</p>
          <div className="flex flex-col gap-2">
            {others.map((o) => (
              <a
                key={o.k}
                href={o.url}
                target="_blank"
                rel="noopener"
                className="rounded-xl border border-gray-200 dark:border-neutral-700 py-2 text-sm font-bold text-gray-800 dark:text-gray-100 hover:border-blue-500"
              >
                {o.label}
              </a>
            ))}
          </div>
        </div>

        <button type="button" onClick={onClose} className="mt-4 text-sm font-semibold text-gray-500 hover:underline">
          Back to the story
        </button>
      </div>
    </div>
  );
}
