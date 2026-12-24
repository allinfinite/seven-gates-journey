import { publicMetadata } from "@/lib/seo";
import { Header, Footer } from '@/components/Chrome';

export const metadata = publicMetadata("/refund", "Refund policy", "Read about digital download support, defective files, payment problems and refund assistance for the Seven Gates collection.");
export default function Refund() {
  return <><a className="skip-link" href="#main">Skip to content</a><Header/><main id="main" className="policy-page"><p className="eyebrow">Seven Gates · Policies</p><h1>Refund policy</h1><p className="policy-notice">Digital download support</p><p>Seven Gates is a digital audio collection. If you have trouble downloading the collection, encounter a defective file, or have a concern about an order, please contact Daniel through <a href="/contact">the Seven Gates contact page</a>.</p><p>If a payment or delivery problem arises, contact us so we can resolve it, including a refund where appropriate. Nothing here limits your rights under applicable law.</p><a href="/">Return to Seven Gates</a></main><Footer/></>;
}
