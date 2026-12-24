import { productJsonLd } from "@/lib/seo";
import ContactForm from '@/components/ContactForm';
import { Header, Footer } from '@/components/Chrome';

const gates = [
  { name: 'Chesed', hebrew: 'חֶסֶד', meaning: 'Lovingkindness', description: 'Open to generosity, receiving and offering care without losing yourself.', accent: '#89b6dd', glyph: 'sun' },
  { name: 'Gevurah', hebrew: 'גְּבוּרָה', meaning: 'Strength & discernment', description: 'Explore healthy boundaries, courage, discipline and the dignity of restraint.', accent: '#d68b79', glyph: 'diamond' },
  { name: 'Tiferet', hebrew: 'תִּפְאֶרֶת', meaning: 'Beauty & compassion', description: 'Make space for tenderness and strength, allowing them to find harmony.', accent: '#d1bd85', glyph: 'flower' },
  { name: 'Netzach', hebrew: 'נֶצַח', meaning: 'Endurance & devotion', description: 'Return to your intentions through the small, steady acts that sustain them.', accent: '#92ba88', glyph: 'mountain' },
  { name: 'Hod', hebrew: 'הוֹד', meaning: 'Gratitude & humility', description: 'Recognize what has been given and make acknowledgment a way of living.', accent: '#d6ad8c', glyph: 'star' },
  { name: 'Yesod', hebrew: 'יְסוֹד', meaning: 'Connection & foundation', description: 'Reflect on trust, integrity and the relationships that hold us together.', accent: '#ada8d4', glyph: 'links' },
  { name: 'Malchut', hebrew: 'מַלְכוּת', meaning: 'Presence & embodiment', description: 'Bring the qualities of the journey into your choices and everyday actions.', accent: '#bd9bcf', glyph: 'arch' },
] as const;

function GateGlyph({ kind }: {kind: typeof gates[number]['glyph']}) {
  return <svg viewBox="0 0 64 64" className="gate-glyph" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
    {kind === 'sun' && <><circle cx="32" cy="32" r="13"/><circle cx="32" cy="32" r="5"/>{Array.from({length:8},(_,i)=><path key={i} d="M32 8V14" transform={`rotate(${i*45} 32 32)`}/>)}</>}
    {kind === 'diamond' && <><path d="M32 8 56 32 32 56 8 32Z"/><path d="M32 17 47 32 32 47 17 32ZM32 8V17M56 32H47M32 56V47M8 32H17"/></>}
    {kind === 'flower' && <><circle cx="32" cy="32" r="21"/>{Array.from({length:6},(_,i)=><ellipse key={i} cx="32" cy="23" rx="9" ry="15" transform={`rotate(${i*60} 32 32)`}/>)}<circle cx="32" cy="32" r="3"/></>}
    {kind === 'mountain' && <><path d="M6 47 24 15 35 33 43 21 58 47Z"/><path d="M18 26l6 9 6-9M40 26l3 6 4-6M10 52h44"/></>}
    {kind === 'star' && <><circle cx="32" cy="32" r="22"/><path d="M32 8 39 24 56 32 39 40 32 56 25 40 8 32 25 24Z"/><circle cx="32" cy="32" r="5"/></>}
    {kind === 'links' && <><circle cx="24" cy="32" r="17"/><circle cx="40" cy="32" r="17"/><path d="M32 10v44"/></>}
    {kind === 'arch' && <><path d="M11 54V30a21 21 0 0 1 42 0v24M18 54V30a14 14 0 0 1 28 0v24M25 54V30a7 7 0 0 1 14 0v24M8 55h48"/><circle cx="32" cy="30" r="2"/></>}
  </svg>;
}
const faq = [
  ['What does the collection include?', 'The planned collection brings together seven 90-minute audio journeys in the order Chesed, Gevurah, Tiferet, Netzach, Hod, Yesod and Malchut. Together they offer ten and a half hours of listening. At release, the complete digital collection will be available as a one-time purchase, not a subscription.'],
  ['Do I need a background in Kabbalah or Hebrew?', 'No. The English guidance introduces each quality, and the sung Hebrew prayers are accompanied by context or interpretation. The journey is inspired by Jewish tradition, and you are welcome to listen contemplatively without participating in the prayers.'],
  ['How do I listen?', 'Find a comfortable, quiet place. Choose a gate that speaks to what you are exploring, or listen to all seven in order. You can pause and return whenever you wish. Please do not listen during driving or activities requiring your full attention.'],
  ['Is this a religious service or therapy?', 'No. The collection is a devotional and contemplative creative work. Listening does not fulfill formal prayer obligations and is not medical treatment, a promise of healing, or a substitute for professional care.'],
  ['How does the free reservation work?', 'Reserve a copy with your name and email. We will let you know when the revised collection is ready. No payment or commitment is required now. At release, you may choose to purchase the collection for $72 USD plus applicable taxes and receive private download links by email.'],
  ['What if I have a download problem or a question?', 'Use the contact form for questions about your order, download links or the collection. Read the terms and refund policy before purchasing.'],
] as const;

export default function Home() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd()).replace(/</g, "\\u003c") }} />
    <a className="skip-link" href="#main">Skip to content</a>
    <Header/>
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-art" aria-hidden="true"/><div className="hero-scrim" aria-hidden="true"/>
        <div className="hero-content shell">
          <div className="hero-text">
            <p className="eyebrow hero-eyebrow"><span className="eyebrow-line"/> The contemplative collection · In development</p>
            <p className="hero-hebrew" lang="he" dir="rtl">שבעה שערים</p>
            <h1 id="hero-title">Seven gates.<br/><em>One journey inward.</em></h1>
            <p className="hero-description">An immersive guided journey through the seven emotional qualities of Kabbalah, carried by Jewish prayer, orchestral music and spacious contemplation.</p>
            <div className="hero-actions"><a className="button button-gold" href="#purchase">Reserve your copy <span aria-hidden="true">↗</span></a><a className="text-link" href="#gates">Explore the seven gates <span aria-hidden="true">↓</span></a></div>
          </div>
          <div className="hero-index" aria-hidden="true"><span>01 — 07</span><div className="index-line"/><span>דרך הלב</span></div>
          <div className="hero-stats" aria-label="Collection details"><div><strong>7</strong><span>Complete journeys</span></div><div><strong>90<span className="metric-unit"> min</span></strong><span>Each journey</span></div><div><strong>10½<span className="metric-unit"> hrs</span></strong><span>Total listening</span></div><div><strong>$72</strong><span>At release + tax</span></div></div>
        </div>
      </section>
      <section className="intro shell" id="experience">
        <div className="intro-heading"><p className="eyebrow"><span className="eyebrow-line"/> The intention</p><h2>Let the qualities<br/>become <em>practice.</em></h2></div>
        <div className="intro-copy"><p className="lead">Kabbalah offers a rich symbolic language for the qualities through which we meet the world: kindness, discipline, compassion, perseverance, gratitude, connection and presence.</p><p>Seven Gates brings these qualities into a series of immersive listening experiences. Each journey unfolds through brief guided reflections, traditional Jewish musical inspiration, Hebrew prayers and extended orchestral passages. The intention is not to chase a particular feeling, but to leave room for sincere reflection and meaningful action.</p><p className="subtle-note"><span aria-hidden="true">✧</span> Rooted in Jewish contemplative tradition. Open to curious listeners.</p></div>
      </section>
      <section id="gates" className="gates-section">
        <div className="shell">
          <div className="section-heading centered"><p className="eyebrow centered-eyebrow">The seven lower sefirot · <span lang="he" dir="rtl">שבע ספירות</span></p><h2>Seven qualities.<br/><em>Seven distinct experiences.</em></h2><p>Begin with the first gate and move in sequence, or choose the one that meets you where you are.</p></div>
          <div className="atlas" role="img" aria-label="A symbolic visual atlas of seven luminous gates, each a stage of contemplation"><div className="atlas-line"/><div className="atlas-label"><span>THE SEVEN GATES</span><span lang="he" dir="rtl">שבעה שערים</span></div></div>
          <ol className="gate-list">
            {gates.map((gate,index) => <li key={gate.name} className="gate-card" style={{'--gate-accent':gate.accent} as React.CSSProperties}>
              <div className="gate-card-top"><span className="gate-number">{String(index+1).padStart(2,'0')}</span><span aria-hidden="true" className="gate-medallion" style={{'--medallion-position': `${(index/6)*100}%` } as React.CSSProperties}><GateGlyph kind={gate.glyph}/></span><span className="gate-runtime">90 MIN</span></div>
              <div className="gate-card-name"><h3>{gate.name}</h3><p lang="he" dir="rtl">{gate.hebrew}</p></div>
              <p className="gate-meaning">{gate.meaning}</p><p className="gate-description">{gate.description}</p>
            </li>)}
          </ol>
        </div>
      </section>
      <section className="sound-section">
        <div className="shell sound-grid">
          <div className="sound-art" aria-hidden="true"><div className="sound-orbit"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth=".8"><circle cx="50" cy="50" r="48"/><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="28"/><path d="M50 10V90M10 50H90M22 22 78 78M22 78 78 22"/><circle cx="50" cy="50" r="8" fill="currentColor" opacity=".3"/></svg></div><span>THE SPACE BETWEEN NOTES</span></div>
          <div className="sound-copy"><p className="eyebrow"><span className="eyebrow-line"/> The sound</p><h2>Music that makes<br/>room to <em>listen.</em></h2><p>Jewish prayer and wordless devotional melodies, known as niggunim, meet intimate orchestral textures, spacious pacing and a consistent English guide. The music and the voice take turns, leaving unhurried space for listening and personal reflection.</p>
          <div className="feature-list"><div><span aria-hidden="true">01</span><div><h3>Prayer &amp; traditional melodies</h3><p>Hebrew devotional texts and melodic inspiration from Jewish traditions, interpreted in contemporary arrangements.</p></div></div><div><span aria-hidden="true">02</span><div><h3>Guidance without constant narration</h3><p>Short contemplative invitations alternate with generous musical passages.</p></div></div><div><span aria-hidden="true">03</span><div><h3>A complete digital journey</h3><p>Seven standalone, downloadable audio journeys with chapter markers. Keep your files and listen at your own pace.</p></div></div></div></div>
        </div>
      </section>
      <section className="creator-section shell">
        <div className="section-heading"><p className="eyebrow"><span className="eyebrow-line"/> The creator</p><h2>Created by<br/><em>Daniel Levy.</em></h2></div>
        <div><p className="lead">Seven Gates is a creative exploration of Jewish contemplative practice, traditional music and the cultivation of character.</p><p>Daniel shaped the sequence, musical direction and guided reflections into a unified collection, using AI-assisted narration and music production alongside score-based musical study, careful editing and listening review.</p><p>The seven gates are a thematic interpretation of the sefirot, not a claim to teach an authoritative Kabbalistic practice or replace personal religious guidance.</p><a className="text-link" href="/contact">Connect with Daniel <span aria-hidden="true">↗</span></a></div>
      </section>
      <section className="listening-section">
        <div className="shell"><div className="section-heading centered"><p className="eyebrow">Your listening practice</p><h2>Set aside a little <em>space.</em></h2></div>
          <div className="listening-grid"><article><span className="step-number">01.</span><h3>Arrive</h3><p>Find a welcoming, quiet place. Give yourself the freedom to pause or stop whenever you need.</p></article><article><span className="step-number">02.</span><h3>Choose a gate</h3><p>Listen to a full 90-minute journey, follow a chapter, or begin again with a different quality.</p></article><article><span className="step-number">03.</span><h3>Carry it forward</h3><p>After listening, allow time for your own words, journaling or one small action inspired by the quality.</p></article></div>
        </div>
      </section>
      <section className="purchase-section" id="purchase">
        <div className="shell purchase-card">
          <div className="purchase-info"><p className="eyebrow"><span className="eyebrow-line"/> The complete collection</p><h2>All seven gates.<br/><em>Yours to explore.</em></h2><p>We’re refining the seven journeys to deepen their connection to Jewish sources, prayer and contemplative practice. Reserve a copy now, and we’ll let you know when the revised collection is ready.</p><ul className="purchase-includes"><li>Seven distinct 90-minute journeys</li><li>10½ hours of music and guided contemplation</li><li>High-quality MP3 audio with chapter markers</li><li>One payment, no recurring subscription</li></ul></div>
          <div className="purchase-offer"><div className="offer-label">FREE PRE-ORDER RESERVATION</div><div className="price">$72<span> USD</span></div><p>One-time purchase at release · Plus applicable taxes</p><p className="reservation-intro">No charge today. Be notified when Seven Gates is ready.</p><ContactForm reservation/><p className="offer-terms">Questions? <a href="/contact">Contact Daniel.</a></p></div>
        </div>
      </section>
      <section id="faq" className="faq-section shell">
        <div className="section-heading"><p className="eyebrow"><span className="eyebrow-line"/> Questions</p><h2>A few things<br/><em>to know.</em></h2></div>
        <div className="faq-list">{faq.map(([question,answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}{question === 'What if I have a download problem or a question?' && <> <a className="faq-contact" href="/contact">Contact us.</a></>}</p></details>)}</div>
      </section>
      <section className="closing"><div className="shell"><p className="closing-hebrew" dir="rtl" lang="he">שבעה שערים</p><h2>May the journey continue<br/><em>long after the music ends.</em></h2><a href="#purchase" className="text-link">Explore the complete collection <span aria-hidden="true">↑</span></a></div></section>
    </main>
    <Footer/>
  </>;
}
