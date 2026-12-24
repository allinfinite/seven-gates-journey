import { Header, Footer } from '@/components/Chrome';

export const metadata = { title: 'Refund policy' };
export default function Refund() {
  return <><Header/><main className="policy-page"><p className="eyebrow">Seven Gates · Policies</p><h1>Refund policy</h1><p className="policy-notice">Draft policy. Final refund terms will be published before checkout opens.</p><p>Seven Gates is a digital audio collection. If you have trouble downloading the collection, encounter a defective file, or have a concern about an order, please contact Daniel at <a href="mailto:me@dnalevity.com">me@dnalevity.com</a>.</p><p>No payment is required to browse the site. Please review the finalized policy before making a purchase. Nothing in the planned policy is intended to limit rights that apply under law.</p><a href="/">Return to Seven Gates</a></main><Footer/></>;
}
