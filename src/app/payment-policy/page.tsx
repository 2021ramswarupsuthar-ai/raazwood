import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Payment policy', description: 'Paying for Raazwood furniture by UPI: confirmation, invoices and failed payments.', alternates: { canonical: '/payment-policy' } };

export default function PaymentPolicy() {
  return (
    <LegalPage title="Payments" intro="We accept UPI. Cards, net banking and cash on delivery are not offered.">
      <h2>When an order is confirmed</h2>
      <p>An order is confirmed only after the payment is received and verified on our side. For direct UPI transfers, that is after we match your UPI reference with our bank statement.</p>
      <h2>Failed or pending payments</h2>
      <p>If money left your account but the order shows pending, wait a few minutes, then message us with your order reference. Unpaid orders are released after a short time so others can buy the piece.</p>
      <h2>Prices and invoices</h2>
      <p>Prices include GST. A GST tax invoice is available on your order page once payment is confirmed.</p>
      <h2>Safety</h2>
      <p>We never ask for your UPI PIN or card details by phone, message or email.</p>
    </LegalPage>
  );
}
