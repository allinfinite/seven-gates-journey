'use client';

import Script from 'next/script';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

type Turnstile = {
  render: (element: HTMLElement, options: {
    sitekey: string; action: string; theme: 'dark'; size: 'flexible' | 'compact';
    callback: (token: string) => void; 'error-callback': () => void;
    'expired-callback': () => void; 'timeout-callback': () => void;
    'unsupported-callback': () => void; 'response-field': boolean;
  }) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window { turnstile?: Turnstile }
}

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

export default function ContactForm({ reservation = false }: { reservation?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const sending = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState(false);

  const reset = useCallback(() => {
    setToken('');
    if (widget.current !== null) window.turnstile?.reset(widget.current);
  }, []);

  useEffect(() => {
    if (!siteKey || !ready || !container.current || !window.turnstile) return;
    const service = window.turnstile;
    try {
      widget.current = service.render(container.current, {
        sitekey: siteKey,
        action: 'contact',
        theme: 'dark',
        size: container.current.clientWidth < 300 ? 'compact' : 'flexible',
        'response-field': false,
        callback: (value) => { setToken(value); setCaptchaError(''); },
        'error-callback': () => { setToken(''); setCaptchaError('Verification could not load. Please retry.'); },
        'expired-callback': () => { setToken(''); setCaptchaError('Verification expired. Please retry.'); },
        'timeout-callback': () => { setToken(''); setCaptchaError('Verification timed out. Please retry.'); },
        'unsupported-callback': () => { setToken(''); setCaptchaError('Verification is not supported by this browser. Please try another browser.'); },
      });
    } catch {
      setCaptchaError('Verification could not start. Please reload this page.');
    }
    return () => {
      if (widget.current !== null) service.remove(widget.current);
      widget.current = null;
    };
  }, [ready]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!siteKey || !token || sending.current) return;
    const values = new FormData(event.currentTarget);
    const payload = Object.fromEntries(['name','email','subject','message','website'].map(key => [key, String(values.get(key) || '').trim()]));
    sending.current = true;
    setBusy(true);
    setNotice('');
    setSent(false);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...payload, turnstileToken: token }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) {
        const message = response.status === 429 ? 'Too many attempts. Please try again later.'
          : response.status === 503 ? 'The contact form is temporarily unavailable. Please try again later.'
          : response.status === 403 ? 'Verification failed. Please complete verification again.'
          : 'Your message could not be sent. Please check your details and try again.';
        throw new Error(message);
      }
      form.current?.reset();
      setSent(true);
      setNotice(reservation ? 'You’re on the list! We’ll email you when the revised collection is ready. No payment has been taken.' : 'Thank you. Your message has been sent.');
    } catch (error) {
      setNotice(error instanceof Error && error.message !== 'Failed to fetch' ? error.message : 'Your message could not be sent. Please try again.');
    } finally {
      reset();
      setBusy(false);
      sending.current = false;
    }
  }

  return <form ref={form} className={reservation ? "contact-form reservation-form" : "contact-form"} onSubmit={submit}>
    <fieldset disabled={busy || !siteKey}>
      <div className="contact-fields">
        <label>Your name <input name="name" autoComplete="name" required maxLength={100}/></label>
        <label>Email address <input name="email" autoComplete="email" type="email" required maxLength={254}/></label>
      </div>
      {reservation ? <>
        <input name="subject" type="hidden" value="Free reservation — Seven Gates" />
        <input name="message" type="hidden" value="I would like to reserve a copy of Seven Gates and receive an email when the revised collection is available to purchase. No payment or purchase commitment." />
      </> : <>
        <label>Subject <input name="subject" required maxLength={150} placeholder="What’s on your mind?"/></label>
        <label>Message <textarea name="message" required rows={5} maxLength={4000} placeholder="Share your question or reflection…"/></label>
      </>}
      <div className="contact-honeypot" aria-hidden="true"><label>Leave this field empty <input name="website" tabIndex={-1} autoComplete="off"/></label></div>
      {!reservation && <p className="contact-small">Please do not include payment credentials or sensitive personal information.</p>}
    </fieldset>
    {siteKey ? <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setReady(true)} onError={() => setCaptchaError('Verification could not load. Please reload this page.')}/>
      <div className="contact-verification" ref={container}/>
      {captchaError && <p className="contact-error" role="alert">{captchaError} {widget.current !== null && <button type="button" className="verification-retry" onClick={reset}>Retry verification</button>}</p>}
      {!ready && !captchaError && <p className="contact-small" role="status">Loading secure verification…</p>}
    </> : <p className="contact-error" role="status">The contact form is temporarily unavailable. Please return later.</p>}
    <button className="button button-gold contact-submit" disabled={!siteKey || !token || busy} aria-busy={busy} type="submit">{busy ? (reservation ? 'Saving your reservation…' : 'Sending your message…') : reservation ? 'Reserve my copy for free' : 'Send message'} <span aria-hidden="true">↗</span></button>
    {notice && <p className={sent ? 'contact-success' : 'contact-error'} role={sent ? 'status' : 'alert'}>{notice}</p>}
    <p className="contact-small">{reservation ? "By reserving, you agree to receive an email when the collection is released. No payment now, no obligation to buy." : "By submitting this form, you agree that we may use your details to respond to your inquiry."} <a href="/privacy">Privacy policy.</a></p>
  </form>;
}
