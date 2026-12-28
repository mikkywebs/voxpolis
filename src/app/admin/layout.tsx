import type { Metadata } from 'next';
import { AdAlertsProvider } from '@/components/admin/AdAlerts';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdAlertsProvider>{children}</AdAlertsProvider>;
}
