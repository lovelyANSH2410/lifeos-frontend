import React, { useState, useRef, useEffect } from 'react';
import { Send, Plus, MessageSquare, Loader2, AlertCircle, Check, X, Edit3, ChevronDown, ChevronUp, AlertTriangle, Zap } from 'lucide-react';
import { useChat } from '@/hooks/useChat';
import type { ChatMessage, ToolCall } from '@/services/brain.service';

const MODELS = [
  { key: 'gemini', label: 'Gemini Flash', short: 'Gemini' },
  { key: 'openai', label: 'GPT-4.1 Mini', short: 'GPT' },
];

const BrainView: React.FC = () => {
  const { state, sendMessage, confirmToolCall, cancelToolCall, newConversation, setModel } = useChat();
  const [input, setInput] = useState('');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scroll the messages container itself (NOT scrollIntoView, which can
    // bubble up and scroll the overflow-hidden parent behind the navbar).
    const el = messagesContainerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [state.messages, state.currentTokens]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Close model dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsModelDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSend = () => {
    if (!input.trim() || state.isStreaming) return;
    sendMessage(input.trim());
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-white">AI Brain</h1>
          <p className="text-sm text-gray-400">Ask anything about your LifeOS data</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Model Selector */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all text-sm"
            >
              <Zap className="w-4 h-4" />
              {MODELS.find(m => m.key === state.selectedModel)?.short || 'Gemini'}
              <ChevronDown className="w-3 h-3" />
            </button>
            {isModelDropdownOpen && (
              <div className="absolute right-0 top-full mt-1 w-44 bg-[#0F131F] border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden">
                {MODELS.map(m => (
                  <button
                    key={m.key}
                    onClick={() => { setModel(m.key); setIsModelDropdownOpen(false); }}
                    className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm transition-colors ${
                      state.selectedModel === m.key
                        ? 'bg-indigo-500/20 text-indigo-400'
                        : 'text-gray-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                    {state.selectedModel === m.key && (
                      <Check className="w-3.5 h-3.5 ml-auto" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={newConversation}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all text-sm"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>
      </div>

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto custom-scrollbar space-y-4 mb-4 pr-2 min-h-0">
        {state.messages.length === 0 && !state.isStreaming && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mb-4">
              <MessageSquare className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">What can I help with?</h3>
            <p className="text-sm text-gray-400 max-w-md">
              Try: &quot;Log: had a great day at the beach&quot; or &quot;What did I write in my diary this week?&quot;
            </p>
          </div>
        )}

        {state.messages.map((msg, i) => (
          <MessageBubble key={i} message={msg} onConfirm={confirmToolCall} onCancel={cancelToolCall} />
        ))}

        {state.isStreaming && state.currentTokens && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
              <span className="text-white text-xs font-bold">AI</span>
            </div>
            <div className="bg-[#0F131F] border border-white/10 rounded-2xl rounded-tl-md p-4 max-w-[80%]">
              <p className="text-gray-200 text-sm whitespace-pre-wrap">{state.currentTokens}</p>
              <span className="inline-block w-2 h-4 bg-indigo-400 animate-pulse ml-1" />
            </div>
          </div>
        )}

        {state.isStreaming && !state.currentTokens && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
              <Loader2 className="w-4 h-4 text-white animate-spin" />
            </div>
            <div className="bg-[#0F131F] border border-white/10 rounded-2xl rounded-tl-md p-4">
              <p className="text-gray-400 text-sm">Thinking...</p>
            </div>
          </div>
        )}

        {state.error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {state.error}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-3 items-end flex-shrink-0">
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything... (Enter to send, Shift+Enter for new line)"
          rows={1}
          className="flex-1 bg-[#0F131F] border border-white/10 rounded-xl py-3 px-4 text-sm text-white placeholder:text-gray-600 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all outline-none resize-none max-h-32"
          style={{ minHeight: '44px' }}
          disabled={state.isStreaming}
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || state.isStreaming}
          className="p-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

// --- Message Bubble ---

const MessageBubble: React.FC<{
  message: ChatMessage;
  onConfirm: (id: string, editedArgs?: Record<string, any>) => void;
  onCancel: (id: string) => void;
}> = ({ message, onConfirm, onCancel }) => {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="bg-gradient-to-r from-indigo-500/20 to-purple-600/20 border border-indigo-500/30 rounded-2xl rounded-tr-md p-4 max-w-[80%]">
          <p className="text-gray-200 text-sm whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    );
  }

  if (message.role === 'assistant') {
    return (
      <div className="flex gap-3">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
          <span className="text-white text-xs font-bold">AI</span>
        </div>
        <div className="flex-1 space-y-2 max-w-[80%]">
          {message.content && (
            <div className="bg-[#0F131F] border border-white/10 rounded-2xl rounded-tl-md p-4">
              <p className="text-gray-200 text-sm whitespace-pre-wrap">{message.content}</p>
            </div>
          )}
          {message.toolCalls?.map(tc => (
            <ToolCallCard key={tc.id} toolCall={tc} onConfirm={onConfirm} onCancel={onCancel} />
          ))}
        </div>
      </div>
    );
  }

  return null;
};

// --- Tool Call Card ---

const ToolCallCard: React.FC<{
  toolCall: ToolCall;
  onConfirm: (id: string, editedArgs?: Record<string, any>) => void;
  onCancel: (id: string) => void;
}> = ({ toolCall, onConfirm, onCancel }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedArgs, setEditedArgs] = useState(JSON.stringify(toolCall.arguments, null, 2));
  const [isExpanded, setIsExpanded] = useState(false);

  // Pending state — confirmation card
  if (toolCall.status === 'pending') {
    const riskColor: Record<string, string> = {
      low: 'border-yellow-500/30 bg-yellow-500/5',
      medium: 'border-orange-500/30 bg-orange-500/5',
      high: 'border-rose-500/30 bg-rose-500/5',
      critical: 'border-rose-600/30 bg-rose-600/5'
    };

    return (
      <div className={`border rounded-xl p-4 ${riskColor[toolCall.verification?.risk || 'low']}`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-indigo-500/20 flex items-center justify-center">
              <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <span className="text-sm font-medium text-white">{formatToolName(toolCall.name)}</span>
          </div>
          {toolCall.verification?.risk && toolCall.verification.risk !== 'low' && (
            <span className={`text-xs px-2 py-0.5 rounded-full ${
              toolCall.verification.risk === 'high' || toolCall.verification.risk === 'critical'
                ? 'bg-rose-500/20 text-rose-400'
                : 'bg-orange-500/20 text-orange-400'
            }`}>
              {toolCall.verification.risk}
            </span>
          )}
        </div>

        {toolCall.verification?.warnings && toolCall.verification.warnings.length > 0 && (
          <div className="mb-3 space-y-1">
            {toolCall.verification.warnings.map((warning, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-orange-400">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>{warning}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mb-3">
          {toolCall.name === 'diary.create' && <DiaryPreview args={toolCall.arguments} />}
          {toolCall.name === 'diary.archive' && (
            <p className="text-sm text-gray-400">
              Archive entry: <span className="text-white">{toolCall.arguments.entryId}</span>
            </p>
          )}
        </div>

        {isEditing && (
          <div className="mb-3">
            <textarea
              value={editedArgs}
              onChange={e => setEditedArgs(e.target.value)}
              className="w-full bg-[#0B0F17] border border-white/10 rounded-lg p-3 text-xs text-gray-300 font-mono resize-y min-h-[100px] focus:ring-1 focus:ring-indigo-500/50 outline-none"
            />
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={() => onConfirm(toolCall.id, isEditing ? JSON.parse(editedArgs) : undefined)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-xs font-medium hover:shadow-lg transition-all"
          >
            <Check className="w-3.5 h-3.5" />
            Confirm
          </button>
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-gray-400 hover:text-white text-xs transition-all"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {isEditing ? 'Cancel Edit' : 'Edit'}
          </button>
          <button
            onClick={() => onCancel(toolCall.id)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-gray-400 hover:text-rose-400 text-xs transition-all"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // Executed state
  if (toolCall.status === 'executed') {
    return (
      <div className="border border-emerald-500/20 bg-emerald-500/5 rounded-xl p-3">
        <button onClick={() => setIsExpanded(!isExpanded)} className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span className="text-xs text-emerald-400 font-medium">{formatToolName(toolCall.name)} — Done</span>
          </div>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-gray-500" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500" />}
        </button>
        {isExpanded && toolCall.result && (
          <div className="mt-2 pt-2 border-t border-white/5">
            <pre className="text-xs text-gray-400 overflow-x-auto">{JSON.stringify(toolCall.result, null, 2)}</pre>
          </div>
        )}
      </div>
    );
  }

  // Failed state
  if (toolCall.status === 'failed') {
    return (
      <div className="border border-rose-500/20 bg-rose-500/5 rounded-xl p-3">
        <div className="flex items-center gap-2">
          <X className="w-4 h-4 text-rose-400" />
          <span className="text-xs text-rose-400 font-medium">{formatToolName(toolCall.name)} — Failed</span>
        </div>
        {toolCall.result?.error && <p className="text-xs text-gray-400 mt-1">{toolCall.result.error}</p>}
      </div>
    );
  }

  return null;
};

// --- Helpers ---

const DiaryPreview: React.FC<{ args: Record<string, any> }> = ({ args }) => (
  <div className="bg-[#0B0F17]/50 rounded-lg p-3 space-y-1.5">
    {args.title && <p className="text-sm text-white font-medium">{args.title}</p>}
    <p className="text-xs text-gray-300 line-clamp-3">{args.content}</p>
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

function formatToolName(name: string): string {
  const labels: Record<string, string> = {
    'diary.create': 'Create Diary Entry',
    'diary.list': 'Search Diary',
    'diary.get': 'Get Diary Entry',
    'diary.archive': 'Archive Diary Entry'
  };
  return labels[name] || name;
}

function moodEmoji(mood: string): string {
  const emojis: Record<string, string> = {
    calm: '\u{1F60C}', happy: '\u{1F60A}', energetic: '\u26A1', sad: '\u{1F622}',
    nostalgic: '\u{1F305}', stressed: '\u{1F630}', grateful: '\u{1F64F}', neutral: '\u{1F610}'
  };
  return emojis[mood] || '\u{1F610}';
}

export default BrainView;
