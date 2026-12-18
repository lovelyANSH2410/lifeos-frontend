import { useEffect, useRef, useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  getGoogleCalendarStatus, startGoogleCalendarConnection, finishGoogleCalendarConnection,
  disconnectGoogleCalendar, type GoogleCalendarStatus
} from '@/services/brain.service';

export default function BrainCalendar() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<GoogleCalendarStatus | 'unavailable' | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const handled = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const returned = params.get('google-calendar');
  const ticket = params.get('ticket');

  useEffect(() => {
    if (returned || busy) return;
    let active = true;
    getGoogleCalendarStatus().then(value => {
      if (active) setStatus(value.status);
    }).catch(() => {
      if (active) setStatus('unavailable');
    });
    return () => { active = false; };
  }, [returned, busy]);

  useEffect(() => {
    if (!returned || handled.current) return;
    handled.current = true;
    setOpen(true);
    const next = new URLSearchParams(params);
    next.delete('google-calendar');
    next.delete('ticket');
    setParams(next, { replace: true });
    if (returned !== 'finish' || !ticket) {
      setError('Google Calendar was not connected. You can try again.');
      return;
    }
    setBusy(true);
    finishGoogleCalendarConnection(ticket).then(value => {
      setStatus(value.status);
      setNotice('Google Calendar is connected.');
    }).catch((failure: Error) => setError(failure.message)).finally(() => setBusy(false));
  }, [params, returned, ticket, setParams]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !panel.current?.contains(document.activeElement)) return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  async function update() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (status === 'connected') {
        const result = await disconnectGoogleCalendar();
        setStatus(result.status);
        setNotice(result.googleRevoked ? 'Google Calendar disconnected.' :
          'Disconnected from LifeOS. To revoke access at Google too, check your Google Account connections.');
      } else {
        const { url } = await startGoogleCalendarConnection();
        const target = new URL(url);
        if (target.origin !== 'https://accounts.google.com') throw new Error('Unexpected Google sign-in address.');
        window.location.assign(target.href);
      }
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const canChangeConnection = status === 'connected' || status === 'disconnected' || status === 'reconnect';
  return <div className="brain-calendar" ref={panel}>
    <button ref={trigger} type="button" className="brain-button brain-icon-button" title="Google Calendar"
      aria-label="Google Calendar" aria-expanded={open} aria-controls={open ? 'brain-calendar-settings' : undefined}
      onClick={() => setOpen(value => !value)}><CalendarDays size={18} aria-hidden="true" /></button>
    {open && <section id="brain-calendar-settings" className="brain-calendar-panel" aria-label="Google Calendar connection">
      <div className="brain-calendar-heading"><h2>Google Calendar</h2>
        <button type="button" className="brain-button brain-icon-button" aria-label="Close Google Calendar"
          onClick={() => { setOpen(false); trigger.current?.focus(); }}><X size={16} aria-hidden="true" /></button>
      </div>
      <p>Brain can check free and busy dates on your primary calendar. It cannot see event names or make changes.</p>
      {error && <p role="alert" className="brain-action-error">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {busy && <p role="status">Updating connection…</p>}
      {!busy && status === null && <p role="status">Checking connection…</p>}
      {!busy && status === 'unavailable' && <p role="status">Couldn’t check the connection. Refresh and try again.</p>}
      {!busy && status === 'unconfigured' && <p role="status"><strong>Setup required.</strong> LifeOS needs a Google OAuth client before you can connect your calendar.</p>}
      {!busy && canChangeConnection && <button type="button" className="brain-button" onClick={() => void update()}>
        {status === 'connected' ? 'Disconnect' : status === 'reconnect' ? 'Reconnect' : 'Connect Google Calendar'}
      </button>}
    </section>}
  </div>;
}
