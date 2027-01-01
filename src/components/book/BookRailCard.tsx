'use client';

import { useEffect, useState } from 'react';
import BookPromo from './BookPromo';

/** Side-column card on the homepage and section pages; appears only once the book is on sale. */
export default function BookRailCard() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    fetch('/api/book/status')
      .then((r) => r.json())
      .then((d) => setOpen(!!d.open))
      .catch(() => {});
  }, []);
  return open ? <BookPromo variant="rail" /> : null;
}
