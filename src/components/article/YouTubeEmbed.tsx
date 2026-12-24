'use client';

import { useState } from 'react';
import type { YouTubeLink } from '@/lib/youtube';

/**
 * YouTube player inside the story. Shows the video's picture with a play button first and loads
 * YouTube only when the reader presses play (keeps the page fast; privacy-enhanced youtube-nocookie.com).
 */
export default function YouTubeEmbed({ video, title }: { video: YouTubeLink; title: string }) {
  const [play, setPlay] = useState(false);
  const box = video.short ? 'max-w-[340px] aspect-[9/16]' : 'w-full aspect-video';
  const src = `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  return (
    <figure className="not-prose font-sans my-2">
      <div className={`relative mx-auto overflow-hidden rounded-xl bg-black ${box}`}>
        {play ? (
          <iframe
            src={src}
            title={title}
            className="absolute inset-0 w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="group absolute inset-0 w-full h-full" aria-label={`Play video: ${title}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${video.id}/${video.short ? 'oar2' : 'hqdefault'}.jpg`}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.src.includes('hqdefault')) img.src = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
              }}
              alt=""
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:opacity-100 transition"
            />
            <span className="absolute inset-0 grid place-items-center">
              <span className="w-16 h-11 rounded-2xl bg-red-600 group-hover:bg-red-500 grid place-items-center shadow-lg transition">
                <svg viewBox="0 0 24 24" className="w-6 h-6 text-white ml-0.5" fill="currentColor" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-center text-xs text-gray-500">
        <a href={`https://www.youtube.com/${video.short ? 'shorts/' : 'watch?v='}${video.id}`} target="_blank" rel="noopener" className="hover:underline">
          Watch on YouTube
        </a>
      </figcaption>
    </figure>
  );
}
