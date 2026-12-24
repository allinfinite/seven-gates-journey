'use client';

import { useEffect, useRef, useState } from 'react';

type StoreStatus = 'checking' | 'available' | 'unavailable';
export default function CheckoutButton() {
  const [status, setStatus] = useState<StoreStatus>('checking');
  const [hostedUrl, setHostedUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [error, setError] = useState('');
  const key = useRef<string | null>(null);
  const inProgress = useRef(false);

  useEffect(() => {
    const control = new AbortController();
    (async () => {
      try {
        const response = await fetch('/api/store/status', {
          cache: 'no-store', signal: control.signal, credentials: 'same-origin'
        });
        const data = await response.json();
        if (!control.signal.aborted) {
          setStatus(response.ok && data.available === true && data.priceCents === 7200 && data.currency === 'usd' ? 'available' : 'unavailable');
          setTestMode(data.testMode === true);
          if (typeof data.hostedUrl === 'string') {
            try { const url = new URL(data.hostedUrl); if (url.protocol === 'https:' && url.hostname === 'buy.stripe.com') setHostedUrl(url.href); } catch { /* fail closed */ }
          }
        }
      } catch {
        if (!control.signal.aborted) setStatus('unavailable');
      }
    })();
    return () => control.abort();
  }, []);

  async function beginCheckout() {
    if (status !== 'available' || inProgress.current) return;
    if (hostedUrl) { window.location.assign(hostedUrl); return; }
    inProgress.current = true;
    setBusy(true);
    setError('');
    try {
      if (!key.current) key.current = crypto.randomUUID();
      const response = await fetch('/api/checkout', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ idempotencyKey: key.current })
      });
      const result = await response.json();
      if (!response.ok || typeof result.url !== 'string') {
        throw new Error('Checkout could not start. Please try again or contact support.');
      }
      const destination = new URL(result.url);
      if (destination.protocol !== 'https:' || destination.hostname !== 'checkout.stripe.com') {
        throw new Error('Checkout returned an unexpected destination. Please contact support.');
      }
      window.location.assign(destination.href);
    } catch (event) {
      setError(event instanceof Error ? event.message : 'Checkout could not start. Please try again.');
      setBusy(false);
      inProgress.current = false;
    }
  }

  const available = status === 'available';
  return (
    <div className="checkout-control">
      <button className="button button-gold checkout-button" disabled={!available || busy}
        onClick={beginCheckout} aria-busy={busy || status === 'checking'}>
        {busy ? 'Opening secure checkout…' : status === 'checking' ? 'Checking availability…' : available ? (testMode ? 'Test checkout — no real purchase' : 'Purchase the complete collection') : 'Checkout not yet available'}
        <span aria-hidden="true">{available ? '↗' : '·'}</span>
      </button>
      <p className="checkout-note" aria-live="polite">
        {available ? (testMode ? 'Test mode only — no real payment or purchase.' : hostedUrl ? 'Secure checkout on Stripe · Private download links by email' : 'One-time payment · Applicable taxes shown at secure checkout') :
          status === 'unavailable' ? <>The collection is being prepared for release. No payments are being accepted right now. <a href="https://www.dnalevity.com/#contact">Ask about availability.</a></> :
          'Checking whether checkout is ready.'}
      </p>
      {error && <p className="checkout-error" role="alert">{error}</p>}
    </div>
  );
}
