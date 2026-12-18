import { AudioLines, Mic, MicOff, PhoneOff, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { openLiveCall } from '@/services/brain-live-audio';
import { getLiveAvailability, type ChatMessage, type LiveAvailability, type ToolCall } from '@/services/brain.service';

type CallPhase = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ending' | 'ended';
const statuses: Record<CallPhase, string> = {
  idle: 'Ready', connecting: 'Connecting', listening: 'Listening', thinking: 'Thinking',
  speaking: 'Speaking', ending: 'Ending', ended: 'Call ended'
};

export default function BrainLive({ conversationId, onClose, onMessage, onAction, onCallEnded }: {
  conversationId: string | null;
  onClose: () => void;
  onMessage: (id: string, message: ChatMessage) => void;
  onAction: (action: ToolCall) => void;
  onCallEnded: () => void;
}) {
  const [availability, setAvailability] = useState<LiveAvailability>();
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState('');
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const active = phase !== 'idle' && phase !== 'ended';
  const showCountdown = deadline !== null && active && phase !== 'ending';
  const timeLeft = `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')}`;
  const call = useRef<ReturnType<typeof openLiveCall> | undefined>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    heading.current?.focus();
    getLiveAvailability(controller.signal).then(setAvailability).catch(() => {
      if (!controller.signal.aborted) setNotice('LifeOS could not check Live setup. Reopen Live to try again.');
    });
    const background = () => {
      if (document.hidden && call.current) {
        setPhase('ending');
        call.current.end();
      }
    };
    document.addEventListener('visibilitychange', background);
    return () => {
      mounted.current = false;
      controller.abort();
      call.current?.dispose();
      document.removeEventListener('visibilitychange', background);
    };
  }, []);

  useEffect(() => {
    if (!showCountdown || deadline === null) return;
    const updateCountdown = () => setRemainingSeconds(Math.max(0, Math.ceil((deadline - performance.now()) / 1000)));
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 250);
    return () => window.clearInterval(timer);
  }, [deadline, showCountdown]);

  function start() {
    if (call.current || availability !== 'ready') return;
    setNotice('');
    setMuted(false);
    setDeadline(null);
    setPhase('connecting');
    call.current = openLiveCall(conversationId, {
      onEvent(event) {
        switch (event.type) {
          case 'ready':
            if (Number.isFinite(event.remainingMs)) {
              const remainingMs = Math.max(0, event.remainingMs);
              setDeadline(performance.now() + remainingMs);
              setRemainingSeconds(Math.ceil(remainingMs / 1000));
            }
            setPhase('listening');
            break;
          case 'listening': setPhase('listening'); break;
          case 'thinking': setPhase('thinking'); break;
          case 'ending': setPhase('ending'); if (event.message) setNotice(event.message); break;
          case 'notice': if (event.message) setNotice(event.message); break;
          case 'review':
          case 'recap': onMessage(event.conversationId, event.message); break;
          case 'action': onAction(event.action); break;
        }
      },
      onSpeaking: () => setPhase('speaking'),
      onClose(message) {
        // A browser capability error can arrive before openLiveCall returns.
        queueMicrotask(() => {
          call.current = undefined;
          if (!mounted.current) return;
          setPhase('ended');
          onCallEnded();
          if (message) setNotice(message);
        });
      }
    });
  }

  function end() {
    setPhase('ending');
    call.current?.end();
  }

  return <section className="brain-live-panel" id="brain-live" aria-labelledby="brain-live-heading">
    <div className="brain-live-header">
      <div className="brain-live-title">
        <AudioLines size={20} aria-hidden="true" />
        <h2 ref={heading} tabIndex={-1} id="brain-live-heading">Go Live</h2>
      </div>
      {active ? <span className="brain-live-status" data-phase={phase} role="status">
        <i aria-hidden="true" />{muted && phase === 'listening' ? 'Mic muted' : statuses[phase]}
      </span> : <button type="button" className="brain-button brain-icon-button" aria-label="Back to Chat" onClick={onClose}>
        <X size={18} />
      </button>}
    </div>

    {availability === 'ready' && (active
      ? <p>English voice{showCountdown && <> · <span className="brain-live-timer" role="timer"
          aria-label="Time remaining">{timeLeft} left</span></>} · Confirm changes in chat</p>
      : <p>When you start a call, Fish Audio can receive your mic audio, recent chat context, saved preferences, and the records needed to answer. Review any change in chat before it can be saved.</p>)}
    {!availability && !notice && <p role="status">Checking Live setup…</p>}
    {(availability === 'disabled' || availability === 'setup_required') &&
      <p role="status"><strong>Setup required.</strong> Enable Brain Live and add the Fish Audio key on the LifeOS backend, then restart it.</p>}
    {notice && <p className="brain-live-notice" role="status">{notice}</p>}

    <div className="brain-live-controls">
      {active ? <>
        <button type="button" className="brain-button" aria-pressed={muted} disabled={phase === 'connecting' || phase === 'ending'}
          onClick={() => { call.current?.setMuted(!muted); setMuted(!muted); }}>
          {muted ? <MicOff size={16} /> : <Mic size={16} />}{muted ? 'Unmute' : 'Mute'}
        </button>
        {phase === 'speaking' && <button type="button" className="brain-button"
          onClick={() => { call.current?.interrupt(); setPhase('listening'); }}><Square size={14} />Interrupt</button>}
        <button type="button" className="brain-button brain-live-primary" disabled={phase === 'ending'} onClick={end}>
          <PhoneOff size={16} />End call
        </button>
      </> : <>
        <button type="button" className="brain-button" onClick={onClose}>Back to Chat</button>
        {availability === 'ready' && <button type="button" className="brain-button brain-live-primary" onClick={start}>
          <Mic size={16} />{phase === 'ended' ? 'Start another call' : 'Start call'}
        </button>}
      </>}
    </div>
  </section>;
}
