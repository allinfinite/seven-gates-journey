import { Header, Footer } from '@/components/Chrome';

export const metadata = { title: 'Privacy' };
export default function Privacy() {
  return <><Header/><main className="policy-page"><p className="eyebrow">Seven Gates · Policies</p><h1>Privacy</h1><p className="policy-notice">Draft privacy notice. Final details will be published before sales open.</p><h2>Browsing</h2><p>The site describes the Seven Gates audio collection. This storefront does not ask you to create an account or subscribe simply to browse the collection.</p><h2>Purchases</h2><p>When purchasing is enabled, payments will be handled through Stripe's hosted checkout. Order details are used to confirm a purchase, provide download access, respond to support questions and meet applicable obligations. We do not request your complete card number or security code in this storefront.</p><h2>Contact</h2><p>For privacy inquiries, contact <a href="mailto:me@dnalevity.com">me@dnalevity.com</a>.</p><a href="/">Return to Seven Gates</a></main><Footer/></>;
}
