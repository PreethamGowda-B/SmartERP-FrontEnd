import type { Metadata } from 'next';
import { CustomerAuthProvider } from '@/contexts/CustomerAuthContext';
import { CustomerNotificationProvider } from '@/contexts/CustomerNotificationContext';
import { CustomerMobileNav } from '@/components/customer-mobile-nav';
import './customer-portal.css';

export const metadata: Metadata = {
  title: 'Prozync Client Portal',
  description: 'Follow service requests, communicate with your service team, and access customer documents.',
};

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <CustomerAuthProvider>
      <CustomerNotificationProvider>
        <div data-portal="customer" className="erp-workspace customer-portal min-h-screen pb-16 lg:pb-0">
          {children}
          <CustomerMobileNav />
        </div>
      </CustomerNotificationProvider>
    </CustomerAuthProvider>
  );
}
