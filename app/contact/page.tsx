import { publicMetadata } from "@/lib/seo";
import Link from 'next/link';
import { Header, Footer } from '@/components/Chrome';
import ContactForm from '@/components/ContactForm';

export const metadata = publicMetadata("/contact", "Contact", "Contact Daniel Levy about the Seven Gates Kabbalah audio collection, download support or questions about your order.");

export default function Contact() {
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header/>
    <main id="main" className="contact-page">
      <div className="shell contact-grid">
        <div className="contact-intro">
          <p className="eyebrow"><span className="eyebrow-line"/> Seven Gates · Contact</p>
          <h1>Let’s be<br/><em>in touch.</em></h1>
          <p className="lead">Every journey begins with a question.</p>
          <p>Whether you’re curious about the collection, need help with your download, or would like to share a reflection, I’d love to hear from you.</p>
          <div className="contact-signature"><span className="contact-star" aria-hidden="true">✧</span><div><strong>Daniel Levy</strong><small>Creator of Seven Gates</small></div></div>
          <div className="contact-guidance"><h2>Looking for something?</h2><Link href="/#faq">Frequently asked questions <span aria-hidden="true">↗</span></Link><Link href="/#purchase">The complete collection <span aria-hidden="true">↗</span></Link><Link href="/credits">Music &amp; source credits <span aria-hidden="true">↗</span></Link></div>
        </div>
        <div className="contact-card">
          <p className="eyebrow">A note to Daniel</p>
          <h2>Send a message.</h2>
          <p>Fill out the form below and we’ll reply by email.</p>
          <ContactForm/>
        </div>
      </div>
    </main>
    <Footer/>
  </>;
}
