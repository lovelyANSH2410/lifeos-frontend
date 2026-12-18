import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertCircle, AlertTriangle, ArrowUp, ArrowUpRight, AudioLines, Check, ChevronDown,
  History, LoaderCircle, PenLine, Plus, Sparkles, X
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useAuth } from '@/contexts/AuthContext';
import { listConversations } from '@/services/brain.service';
import { useChat } from '@/hooks/useChat';
import type { ChatMessage, ConversationSummary, ToolCall } from '@/services/brain.service';
import BrainCalendar from './BrainCalendar';
import BrainLive from './BrainLive';
import '@/styles/brain.css';

const MODELS = [
  { key: 'gemini', label: 'Gemini Flash', short: 'Gemini' },
  { key: 'openai', label: 'GPT-4.1 Mini', short: 'GPT' },
];

const markdownComponents: Components = {
  table: ({ node, ...props }) => <div className="brain-table-scroll"><table {...props} /></div>,
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />
};

function MessageText({ content }: { content: string }) {
  return <div className="brain-markdown">
    <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents} skipHtml disallowedElements={['img']}>
      {content}
    </Markdown>
  </div>;
}

function BrainMark({ className = '' }: { className?: string }) {
  return <span className={`brain-mark ${className}`} aria-hidden="true"><Sparkles strokeWidth={1.65} /></span>;
}

const BrainView: React.FC = () => {
  const { state, sendMessage, confirmToolCall, cancelToolCall, newConversation, setModel, loadConversation, appendLiveMessage, applyLiveAction, closeLiveActions } = useChat();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<ConversationSummary[] | null>(null);
  const [historyError, setHistoryError] = useState('');
  const [input, setInput] = useState('');
  const [modelOpen, setModelOpen] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const transcript = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const historyTrigger = useRef<HTMLButtonElement>(null);
  const stickToBottom = useRef(true);
  const empty = !state.messages.length && !state.isStreaming && !liveOpen;
  const selected = MODELS.find(model => model.key === state.selectedModel) ?? MODELS[0];

  useEffect(() => {
    const prefill = localStorage.getItem('lifeos_prefill_chat');
    if (prefill) {
      setInput(prefill);
      localStorage.removeItem('lifeos_prefill_chat');
    }
  }, []);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 158)}px`;
  }, [input]);

  useLayoutEffect(() => {
    const el = transcript.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [state.messages, state.currentTokens, state.isStreaming, state.error, input, historyOpen, liveOpen]);

  useEffect(() => {
    if (!historyOpen) return;
    let active = true;
    setHistory(null);
    setHistoryError('');
    listConversations().then(chats => {
      if (active) setHistory(chats);
    }).catch((error: Error) => {
      if (active) setHistoryError(error.message);
    });
    return () => { active = false; };
  }, [historyOpen, state.conversationId, state.isStreaming]);

  useEffect(() => {
    if (!modelOpen && !historyOpen) return;
    const outside = (event: PointerEvent) => {
      if (!modelRef.current?.contains(event.target as Node)) setModelOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (modelOpen) {
        setModelOpen(false);
        modelTrigger.current?.focus();
      } else {
        setHistoryOpen(false);
        historyTrigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [modelOpen, historyOpen]);

  function send() {
    const text = input.trim();
    if (!text || state.isStreaming) return;
    stickToBottom.current = true;
    void sendMessage(text);
    setInput('');
  }

  function closeLive() {
    closeLiveActions();
    setLiveOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function startChat() {
    newConversation();
    setInput('');
    stickToBottom.current = true;
    if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
  }

  return (
    <section className="brain-shell" aria-label="AI Brain chat">
      <header className="brain-toolbar">
        <div className="brain-identity"><BrainMark /><h1>AI Brain</h1></div>
        <div className="brain-toolbar-actions">
          <BrainCalendar />
          <div className="brain-model" ref={modelRef}>
            <button type="button" className="brain-button brain-model-trigger" ref={modelTrigger}
              onClick={() => setModelOpen(open => !open)} aria-expanded={modelOpen}
              aria-controls={modelOpen ? 'brain-model-options' : undefined} aria-label={`Model: ${selected.label}`}>
              <span className="brain-model-label">{selected.label}</span>
              <span className="brain-model-short" aria-hidden="true">{selected.short}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {modelOpen && <div className="brain-model-options" id="brain-model-options" aria-label="Select a model">
              {MODELS.map(model => <button key={model.key} type="button" aria-pressed={model.key === selected.key}
                onClick={() => { setModel(model.key); setModelOpen(false); modelTrigger.current?.focus(); }}>
                {model.label}
                {model.key === selected.key && <Check size={16} aria-hidden="true" />}
              </button>)}
            </div>}
          </div>
          <button ref={historyTrigger} type="button" className="brain-button brain-icon-button" disabled={liveOpen} title="Chat history"
            aria-label="Chat history" aria-expanded={historyOpen} aria-controls={historyOpen ? 'brain-history' : undefined}
            onClick={() => setHistoryOpen(open => !open)}>
            <History size={18} aria-hidden="true" />
          </button>
          <button type="button" className="brain-button brain-new-chat" onClick={startChat} disabled={state.isStreaming || liveOpen} aria-label="New chat">
            <Plus size={18} aria-hidden="true" /><span>New chat</span>
          </button>
        </div>
      </header>

      <div className="brain-workspace" data-history={historyOpen}>
        {historyOpen && <aside className="brain-history" id="brain-history" aria-label="Chat history">
          <div className="brain-history-header">
            <h2>Chat history</h2>
            <button type="button" className="brain-button brain-icon-button" aria-label="Close history"
              onClick={() => { setHistoryOpen(false); historyTrigger.current?.focus(); }}>
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          {historyError && <p role="alert" className="brain-history-message">{historyError}</p>}
          {!historyError && history === null && <p role="status" className="brain-history-message">Loading conversations…</p>}
          {history?.length === 0 && <p className="brain-history-message">No conversations yet.</p>}
          {history && history.length > 0 && <ul>
            {history.map(chat => <li key={chat._id}>
              <button type="button" aria-current={chat._id === state.conversationId ? 'true' : undefined}
                title={chat.title} disabled={state.isStreaming || liveOpen}
                onClick={() => { stickToBottom.current = true; setHistoryOpen(false); void loadConversation(chat._id); }}>
                {chat.title || 'Untitled chat'}
              </button>
            </li>)}
          </ul>}
        </aside>}

        <div className="brain-chat" data-empty={empty}>
          <div className="brain-transcript" ref={transcript} onScroll={() => {
            const el = transcript.current;
            if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
          }} aria-label="Conversation">
            <div className="brain-thread">
              {empty && <div className="brain-welcome">
                <BrainMark className="brain-welcome-mark" />
                <h2>How can I help?</h2>
                <p>Ask a question, talk through an idea, or work with your LifeOS data.</p>
              </div>}
              {state.messages.map((message, index) => (
                <MessageBubble key={message._id ?? index} message={message} onConfirm={confirmToolCall} onCancel={cancelToolCall} />
              ))}
              {state.isStreaming && <div className="brain-message brain-message-assistant">
                <BrainMark />
                {state.currentTokens
                  ? <MessageText content={state.currentTokens} />
                  : <div role="status" className="brain-thinking"><LoaderCircle size={16} aria-hidden="true" /> Thinking…</div>}
              </div>}
              {state.error && <div className="brain-error" role="alert"><AlertCircle size={17} aria-hidden="true" />{state.error}</div>}
            </div>
          </div>

          <div className="brain-composer-area">
            {liveOpen ? <BrainLive conversationId={state.conversationId} onClose={closeLive}
              onAction={applyLiveAction} onCallEnded={closeLiveActions}
              onMessage={(id, message) => {
                stickToBottom.current = true;
                appendLiveMessage(id, message);
              }} /> : <form className="brain-composer" onSubmit={event => { event.preventDefault(); send(); }}>
              <textarea ref={inputRef} aria-label="Message AI Brain" placeholder="Message AI Brain"
                value={input} rows={1} onChange={event => setInput(event.target.value)}
                onKeyDown={event => {
                  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  send();
                }} />
              <button type="button" className="brain-button brain-live-trigger" disabled={state.isStreaming}
                onClick={() => { setHistoryOpen(false); setLiveOpen(true); }} title="Go Live" aria-label="Go Live">
                <AudioLines size={18} aria-hidden="true" /><span>Go Live</span>
              </button>
              <button type="submit" className="brain-send" aria-label="Send message" disabled={!input.trim() || state.isStreaming}>
                <ArrowUp size={20} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </form>}
          </div>
        </div>
      </div>
    </section>
  );
};

type ActionHandlers = {
  onConfirm: (id: string, editedArgs?: Record<string, any>, confirmation?: string) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
};

function MessageBubble({ message, onConfirm, onCancel }: { message: ChatMessage } & ActionHandlers) {
  if (message.role === 'system' && message.source === 'live') {
    return <article className="brain-message brain-message-assistant" aria-label="Live recap">
      <BrainMark />
      <div className="brain-live-recap">
        <h3>Live recap</h3>
        <p>{message.content}</p>
        {!!message.toolCalls?.length && <div className="brain-actions">
          {message.toolCalls.map(tool => <ToolCallCard key={tool.id} toolCall={tool} onConfirm={onConfirm} onCancel={onCancel} />)}
        </div>}
      </div>
    </article>;
  }
  if (message.role === 'user') {
    return <div className="brain-message brain-message-user"><p>{message.content}</p></div>;
  }
  if (message.role !== 'assistant') return null;
  return <article className="brain-message brain-message-assistant" aria-label="AI Brain response">
    <BrainMark />
    <div className="brain-assistant-content">
      {message.content && <MessageText content={message.content} />}
      {message.toolCalls?.length ? <div className="brain-actions">
        {message.toolCalls.map(tool => <ToolCallCard key={tool.id} toolCall={tool} onConfirm={onConfirm} onCancel={onCancel} />)}
      </div> : null}
    </div>
  </article>;
}

function ToolCallCard({ toolCall, onConfirm, onCancel }: { toolCall: ToolCall } & ActionHandlers) {
  const [editing, setEditing] = useState(false);
  const [editedArgs, setEditedArgs] = useState(toolCall.arguments);
  const [archiveText, setArchiveText] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const { user } = useAuth();
  const currency = user?.currency || 'INR';
  const recordTool = toolCall.name.startsWith('records.');
  const moduleLabel = typeof toolCall.arguments.module === 'string' ? formatFieldName(toolCall.arguments.module) : '';
  const name = formatToolName(toolCall.name) + (recordTool && moduleLabel ? ' · ' + moduleLabel : '');
  const archive = toolCall.name === 'diary.archive';
  const confirmationPhrase = toolCall.confirmationPhrase ?? (archive ? 'ARCHIVE' : '');
  const money = toolCall.name === 'money.create';
  const canEdit = toolCall.name === 'diary.create' || money;
  const args = editing ? editedArgs : toolCall.arguments;

  useEffect(() => {
    if (toolCall.status !== 'pending') return;
    const remaining = toolCall.expiresAt ? Date.parse(toolCall.expiresAt) - Date.now() : 0;
    setExpired(remaining <= 0);
    if (remaining <= 0) return;
    const timeout = window.setTimeout(() => setExpired(true), remaining);
    return () => window.clearTimeout(timeout);
  }, [toolCall.status, toolCall.expiresAt]);

  async function update(confirm: boolean) {
    setWorking(true);
    setError('');
    try {
      if (confirm) {
        const edited = editing ? { ...editedArgs } : undefined;
        if (edited?.amount !== undefined) edited.amount = Number(edited.amount);
        await onConfirm(toolCall.id, edited, archiveText);
      } else {
        await onCancel(toolCall.id);
      }
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setWorking(false);
    }
  }

  if (toolCall.status === 'pending' && !expired) {
    return <section className="brain-action brain-proposal" aria-label={name}>
      <div className="brain-action-header">
        <div className="brain-action-title"><PenLine size={16} aria-hidden="true" /><h3>{name}</h3></div>
        <span className="brain-action-status">Needs confirmation</span>
      </div>
      {toolCall.verification?.warnings.map(warning => <p key={warning} className="brain-action-warning">
        <AlertTriangle size={15} aria-hidden="true" />{warning}
      </p>)}
      {toolCall.name === 'diary.create' && !editing && <DiaryPreview args={args} />}
      {money && !editing && <div className="brain-action-preview">
        <strong>{new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(args.amount))}</strong>
        <p>{[args.type, args.category, args.date, toolCall.targetLabel].filter(Boolean).join(' · ')}</p>
        {args.note && <p>{args.note}</p>}
      </div>}
      {toolCall.name === 'money.link_trip' && <p className="brain-action-preview">{toolCall.targetLabel}</p>}
      {archive && <p className="brain-action-preview">Archive “{toolCall.targetLabel}”?</p>}
      {(recordTool || toolCall.name === 'account.update_profile') && <div className="brain-action-preview">
        {toolCall.targetLabel && <strong>{toolCall.targetLabel}</strong>}
        <RecordFields fields={recordTool ? parseRecordValues(toolCall.arguments.values) : toolCall.arguments} />
      </div>}
      {editing && <div className="brain-action-fields"><ActionFields money={money} args={editedArgs} setArgs={setEditedArgs} /></div>}
      {confirmationPhrase && <label className="brain-archive-field">
        Type {confirmationPhrase} to confirm
        <input value={archiveText} autoComplete="off" onChange={event => setArchiveText(event.target.value)} />
      </label>}
      {error && <p role="alert" className="brain-action-error">{error}</p>}
      <div className="brain-action-buttons">
        <button className="brain-button brain-confirm" type="button" disabled={working || Boolean(confirmationPhrase && archiveText !== confirmationPhrase)}
          onClick={() => void update(true)}>Confirm</button>
        {canEdit && <button className="brain-button" type="button" disabled={working}
          onClick={() => { setEditedArgs(toolCall.arguments); setEditing(!editing); }}>{editing ? 'Discard edits' : 'Edit'}</button>}
        <button className="brain-button" type="button" disabled={working} onClick={() => void update(false)}>Cancel</button>
      </div>
    </section>;
  }

  if (toolCall.status === 'executed') {
    const detail = getResultSummary(toolCall);
    return <details className="brain-action brain-result">
      <summary className="brain-result-header">
        <span className="brain-action-title"><Check size={16} aria-hidden="true" /><span>{name}</span></span>
        {detail && <span className="brain-result-count">{detail}</span>}
        <ChevronDown className="brain-result-chevron" size={15} aria-hidden="true" />
      </summary>
      {toolCall.result && <ToolResultView toolName={toolCall.name} result={toolCall.result} />}
    </details>;
  }
  if (toolCall.status === 'failed') {
    return <div className="brain-error"><AlertCircle size={16} aria-hidden="true" />
      <div><strong>{name} failed</strong>{toolCall.result?.error && <p>{toolCall.result.error}</p>}</div>
    </div>;
  }
  const label = expired || toolCall.status === 'expired' ? 'Expired'
    : toolCall.status === 'cancelled' ? 'Cancelled' : 'Check the source before retrying';
  return <p className="brain-action-note">{name} · {label}</p>;
}

function parseRecordValues(values: unknown): Record<string, unknown> {
  if (typeof values !== 'string') return {};
  try {
    const fields = JSON.parse(values);
    return fields && typeof fields === 'object' && !Array.isArray(fields) ? fields : {};
  } catch {
    return {};
  }
}

function RecordFields({ fields }: { fields: Record<string, unknown> }) {
  return <>{Object.entries(fields).filter(([field, value]) => !field.startsWith('_') && value != null).map(([field, value]) =>
    <p key={field} className="text-xs"><strong>{formatFieldName(field)}</strong>{' '}{typeof value === 'object' ? JSON.stringify(value) : String(value)}</p>
  )}</>;
}

const ToolResultView: React.FC<{ toolName: string; result: any }> = ({ toolName, result }) => {
  const data = toolName === 'calendar.availability' ? [] : result?.data ?? [];
  const trip = result?.trip;
  const trips = result?.trips ?? (trip ? [trip] : []);
  const records = Array.isArray(data) ? data : [data];
  const module = toolName.split('.')[0];
  if (module === 'records' || module === 'account' || module === 'dashboard' || toolName === 'money.overview') {
    return <div className="brain-result-body">
      {result?.summary && <p className="text-xs">{result.summary}</p>}
      {result?.appSection === 'vault_credentials' &&
        <Link className="brain-source-link" to="/dashboard?section=vault">Open Vault credentials</Link>}
      {result?.appSection === 'vault_documents' &&
        <Link className="brain-source-link" to="/dashboard?section=vault&documents=1">Open Vault documents</Link>}
      {toolName !== 'records.describe' && records.map((record, index) => (
        <div key={record._id || index} className="brain-source-record"><RecordFields fields={record} /></div>
      ))}
    </div>;
  }
  const filters = Object.entries(result?.filters || {}).filter(([key]) => key !== 'limit');
  return <div className="brain-result-body">
    {result?.summary && <p className="text-xs">{result.summary}</p>}
    {!!filters.length && <p className="brain-action-note">{filters.map(([key, value]) => `${formatFieldName(key)}: ${value}`).join(' · ')}</p>}
    {trips.map((item: any) => <p key={item._id} className="text-xs"><SourceLink module="trips" record={item} /></p>)}
    {records.map((record, index) => (
      <div key={record._id || index} className="brain-source-record">
        {toolName !== 'diary.archive' && record._id && <SourceLink module={module} record={record} />}
        {module === 'diary' ? <DiaryResultCard entry={record} /> : (
          <p className="text-xs text-gray-400">
            {new Intl.NumberFormat('en-IN', { style: 'currency', currency: result.currency || 'INR' }).format(record.amount)}
            {' · '}{record.category}{' · '}{formatDate(record.date)}{record.note && <> · {record.note}</>}
          </p>
        )}
      </div>
    ))}
  </div>;
};

function SourceLink({ module, record }: { module: string; record: any }) {
  const query = new URLSearchParams({ source: module, record: record._id });
  const label = module === 'trips' ? `${record.title} · ${formatDate(record.startDate)}`
    : record.title || (module === 'diary' ? 'Open journal entry' : 'Open transaction');
  return <Link to={`/dashboard?${query}`} target="_blank" rel="noopener noreferrer"
    className="brain-source-link">{label}<ArrowUpRight size={13} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></Link>;
}

function ActionFields({ money, args, setArgs }: {
  money: boolean;
  args: Record<string, any>;
  setArgs: (args: Record<string, any>) => void;
}) {
  const fields = money ? ['amount', 'date', 'type', 'category', 'note'] : ['title', 'content', 'entryDate', 'mood', 'isPinned'];
  const options: Record<string, string[]> = {
    type: ['expense', 'income'],
    category: ['food', 'travel', 'shopping', 'entertainment', 'health', 'misc'],
    mood: ['neutral', 'calm', 'happy', 'energetic', 'sad', 'nostalgic', 'stressed', 'grateful']
  };
  const change = (key: string, value: string | boolean) => setArgs({ ...args, [key]: value });
  const inputClass = 'brain-action-input';
  return <>{fields.map(key => (
    <label key={key} data-wide={key === 'content' || key === 'note'}>
      {formatFieldName(key)}
      {options[key] ? <select className={inputClass} value={args[key] ?? options[key][0]}
        onChange={event => change(key, event.target.value)}>{options[key].map(value => <option key={value}>{value}</option>)}</select>
        : key === 'content' ? <textarea className={inputClass} rows={3} maxLength={5000} value={args[key] ?? ''}
          onChange={event => change(key, event.target.value)} />
        : key === 'isPinned' ? <input type="checkbox" className="ml-2" checked={args[key] ?? false}
          onChange={event => change(key, event.target.checked)} />
        : <input className={inputClass} type={key === 'amount' ? 'number' : key.toLowerCase().endsWith('date') ? 'date' : 'text'}
          step={key === 'amount' ? '0.01' : undefined} maxLength={key === 'title' ? 120 : 500} value={args[key] ?? ''}
          onChange={event => change(key, event.target.value)} />}
    </label>
  ))}</>;
}

const DiaryResultCard: React.FC<{ entry: any }> = ({ entry }) => (
  <div className="brain-record-preview">
    <div className="flex items-center justify-between">
      {entry.title && <p className="brain-record-title">{entry.title}</p>}
      {entry.mood && (
        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400">
          {moodEmoji(entry.mood)} {entry.mood}
        </span>
      )}
    </div>
    {entry.content && (
      <p className="brain-record-content">{entry.content}</p>
    )}
    <div className="flex items-center gap-3 pt-1">
      {entry.entryDate && (
        <span className="text-xs text-gray-500">{formatDate(entry.entryDate)}</span>
      )}
      {entry.isPinned && (
        <span className="text-xs text-amber-400">📌 Pinned</span>
      )}
      {entry.images?.length > 0 && (
        <span className="text-xs text-gray-500">🖼 {entry.images.length} image{entry.images.length > 1 ? 's' : ''}</span>
      )}
    </div>
  </div>
);

// --- Helpers ---

const DiaryPreview: React.FC<{ args: Record<string, any> }> = ({ args }) => (
  <div className="brain-action-preview brain-record-preview">
    {args.title && <p className="brain-record-title">{args.title}</p>}
    <p className="brain-record-content">{args.content}</p>
    <div className="flex items-center gap-3 pt-1">
      {args.mood && args.mood !== 'neutral' && (
        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-400">
          {moodEmoji(args.mood)} {args.mood}
        </span>
      )}
      {args.entryDate && <span className="text-xs text-gray-500">{args.entryDate}</span>}
    </div>
  </div>
);

function getResultSummary(toolCall: ToolCall): string | null {
  const data = toolCall.result?.data ?? toolCall.result;
  if (Array.isArray(data)) return `${data.length} result${data.length !== 1 ? 's' : ''}`;
  return null;
}

function formatToolName(name: string): string {
  const labels: Record<string, string> = {
    'diary.create': 'Create Diary Entry',
    'diary.list': 'Search Diary',
    'diary.get': 'Get Diary Entry',
    'diary.archive': 'Archive Diary Entry',
    'money.create': 'Log Transaction',
    'money.list': 'Transactions',
    'money.link_trip': 'Link Expense to Trip',
    'money.trip_spending': 'Trip Spending',
    'math.calculate': 'Calculation',
    'trips.search': 'Search Trips',
    'records.describe': 'Look up record fields',
    'records.read': 'Find records',
    'records.create': 'Create record',
    'records.update': 'Update record',
    'records.delete': 'Remove record',
    'dashboard.today': 'Today overview',
    'money.overview': 'Monthly money overview',
    'account.profile': 'Profile',
    'account.update_profile': 'Update profile',
    'account.plan': 'LifeOS plan',
    'calendar.availability': 'Google Calendar Availability'
  };
  return labels[name] || name;
}

function formatFieldName(key: string): string {
  return key.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).trim();
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

function moodEmoji(mood: string): string {
  const emojis: Record<string, string> = {
    calm: '\u{1F60C}', happy: '\u{1F60A}', energetic: '\u26A1', sad: '\u{1F622}',
    nostalgic: '\u{1F305}', stressed: '\u{1F630}', grateful: '\u{1F64F}', neutral: '\u{1F610}'
  };
  return emojis[mood] || '\u{1F610}';
}

export default BrainView;
