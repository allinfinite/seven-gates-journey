import { Header, Footer } from '@/components/Chrome';

export const metadata = { title: 'Refund policy' };
export default function Refund() {
  return <><Header/><main className="policy-page"><p className="eyebrow">Seven Gates · Policies</p><h1>Refund policy</h1><p className="policy-notice">Digital download support</p><p>Seven Gates is a digital audio collection. If you have trouble downloading the collection, encounter a defective file, or have a concern about an order, please contact Daniel at <a href="https://www.dnalevity.com/#contact">DNA Levity</a>.</p><p>If a payment or delivery problem arises, contact us so we can resolve it, including a refund where appropriate. Nothing here limits your rights under applicable law.</p><a href="/">Return to Seven Gates</a></main><Footer/></>;
}
