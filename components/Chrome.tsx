import Link from 'next/link';

export function Brand() {
  return <Link href="/" className="brand" aria-label="Seven Gates home">
    <svg className="brand-mark" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.15">
      <circle cx="24" cy="24" r="22"/><path d="M12 37V23a12 12 0 0 1 24 0v14M16 37V23a8 8 0 0 1 16 0v14M20 37V23a4 4 0 0 1 8 0v14M11 38h26"/>
      <circle cx="24" cy="8" r="1" fill="currentColor"/>
    </svg>
    <span>SEVEN GATES<small lang="he" dir="rtl">שבעה שערים</small></span>
  </Link>;
}

export function Header() {
  return <header className="site-header">
    <div className="header-inner">
      <Brand/>
      <nav aria-label="Main navigation">
        <a href="/#gates">The gates</a>
        <a href="/#experience">The experience</a>
        <Link href="/contact" className="nav-contact">Contact</Link>
        <a href="/#purchase" className="header-cta">Reserve a copy <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="site-footer">
    <div className="footer-main shell">
      <div className="footer-brand"><Brand/><p>Seven pathways into a more considered life.</p></div>
      <div><span className="eyebrow">Explore</span><a href="/#gates">The seven gates</a><a href="/#experience">The experience</a><a href="/#purchase">The collection</a></div>
      <div><span className="eyebrow">Support &amp; policies</span><a href="/contact">Contact Daniel</a><Link href="/terms">Terms</Link><Link href="/refund">Refund policy</Link><Link href="/privacy">Privacy</Link><Link href="/credits">Music credits</Link></div>
    </div>
    <div className="footer-bottom shell"><p>© {new Date().getFullYear()} Daniel Levy · Seven Gates</p><p>Created with care. Rooted in Jewish tradition.</p></div>
  </footer>;
}
