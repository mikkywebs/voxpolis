import { permanentRedirect } from 'next/navigation';

// The old /news list is replaced by the homepage and the Nigeria / Africa / World pages.
export default function NewsIndexPage() {
  permanentRedirect('/');
}
