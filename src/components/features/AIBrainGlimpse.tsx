import React, { useState, useEffect } from 'react';
import { Brain, Sparkles, Crown, ArrowRight, Zap, CheckCircle2, MessageSquare, Bot } from 'lucide-react';
import { Tab } from '@/types';
import type { UserSubscription } from '@/types';
import { getUserSubscription } from '@/services/userSubscription.service';

interface AIBrainGlimpseProps {
  setActiveTab: (tab: Tab) => void;
  subscription?: UserSubscription | null;
}

const SAMPLE_PROMPTS = [
  { label: '💰 Log an expense', text: 'Spent ₹850 on dinner with friends' },
  { label: '📖 Diary entry', text: 'Write a diary entry about today’s achievements' },
  { label: '✈️ Travel plan', text: 'Create a 3-day itinerary for Pondicherry' },
  { label: '💡 Save idea', text: 'Idea: Build a habit tracker with streak analytics' },
];

export const AIBrainGlimpse: React.FC<AIBrainGlimpseProps> = ({ setActiveTab, subscription: propSubscription }) => {
  const [userSubscription, setUserSubscription] = useState<UserSubscription | null>(propSubscription || null);
  const [inputText, setInputText] = useState('');
  const [activePromptIndex, setActivePromptIndex] = useState(0);

  useEffect(() => {
    if (!propSubscription) {
      getUserSubscription()
        .then(res => setUserSubscription(res.data))
        .catch(() => {});
    } else {
      setUserSubscription(propSubscription);
    }
  }, [propSubscription]);

  // Rotate demo prompts gently
  useEffect(() => {
    const timer = setInterval(() => {
      setActivePromptIndex(prev => (prev + 1) % SAMPLE_PROMPTS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const isLifetime = userSubscription?.plan === 'LIFETIME' && userSubscription?.isActive !== false;

  const handleAction = (prefillText?: string) => {
    if (isLifetime) {
      if (prefillText) {
        localStorage.setItem('lifeos_prefill_chat', prefillText);
      }
      setActiveTab(Tab.Brain);
    } else {
      setActiveTab(Tab.SubscriptionPlans);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-[#0e1424] via-[#12182b] to-[#0c0f1a] p-5 sm:p-6 transition-all hover:border-indigo-500/35 shadow-xl shadow-indigo-950/20">
      {/* Background ambient lighting */}
      <div className="absolute -top-16 -right-16 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header section */}
      <div className="flex flex-col gap-2.5 mb-4 relative z-10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 shadow-lg shadow-indigo-500/25 flex-shrink-0">
              <Brain className="w-5 h-5 text-white" />
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 border border-[#0F131F]"></span>
              </span>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-bold text-white tracking-tight">AI Brain Assistant</h2>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                  v1.0
                </span>
              </div>
              <p className="text-xs text-gray-400">Autonomous intelligent companion</p>
            </div>
          </div>

          {/* Plan status badge */}
          {isLifetime ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 shadow-sm flex-shrink-0">
              <Sparkles className="w-3 h-3" />
              Active
            </span>
          ) : (
            <button
              onClick={() => setActiveTab(Tab.SubscriptionPlans)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gradient-to-r from-amber-500/15 to-orange-500/15 text-amber-300 border border-amber-500/30 hover:border-amber-400/50 transition-all cursor-pointer shadow-sm group flex-shrink-0"
            >
              <Crown className="w-3 h-3 text-amber-400 group-hover:rotate-12 transition-transform" />
              <span>Lifetime</span>
              <ArrowRight className="w-2.5 h-2.5 text-amber-400/70 group-hover:translate-x-0.5 transition-transform" />
            </button>
          )}
        </div>
      </div>

      {/* Simulated Live Interaction Preview */}
      <div className="relative z-10 bg-[#0B0F17]/80 backdrop-blur-md rounded-xl p-3.5 sm:p-4 border border-white/5 space-y-2.5 mb-4">
        {/* User simulated query */}
        <div className="flex items-start gap-2.5">
          <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0 mt-0.5">
            You
          </div>
          <div className="flex-1 bg-white/[0.04] rounded-lg px-3 py-2 text-xs sm:text-sm text-gray-200 border border-white/5">
            {SAMPLE_PROMPTS[activePromptIndex].text}
          </div>
        </div>

        {/* AI simulated action execution */}
        <div className="flex items-start gap-2.5 pl-1 sm:pl-2">
          <div className="w-6 h-6 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
            <Bot className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Action verified & executed
              </span>
              <span className="text-[10px] text-gray-500">Live Tool Calling</span>
            </div>
            <p className="text-xs text-gray-300">
              I've processed that for you! All records have been securely updated in your LifeOS.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Prompt Suggestions */}
      <div className="relative z-10 flex flex-wrap gap-2 items-center mb-4">
        <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1 mr-1">
          <Zap className="w-3 h-3 text-amber-400" /> Try Asking:
        </span>
        {SAMPLE_PROMPTS.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => handleAction(prompt.text)}
            className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
              activePromptIndex === idx
                ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200 shadow-sm'
                : 'bg-white/[0.03] border-white/5 text-gray-400 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            {prompt.label}
          </button>
        ))}
      </div>

      {/* Interactive Input Trigger Bar */}
      <div className="relative z-10 flex flex-col gap-2 pt-1 border-t border-white/5">
        <div
          onClick={() => handleAction(inputText || SAMPLE_PROMPTS[activePromptIndex].text)}
          className="w-full flex items-center gap-2.5 bg-[#0B0F17]/90 border border-white/10 hover:border-indigo-500/40 rounded-xl px-3.5 py-2.5 cursor-pointer transition-colors group"
        >
          <MessageSquare className="w-4 h-4 text-gray-400 group-hover:text-indigo-400 transition-colors flex-shrink-0" />
          <input
            type="text"
            readOnly
            value={inputText}
            placeholder={`Ask AI Brain anything...`}
            className="w-full bg-transparent text-xs text-gray-300 placeholder-gray-500 outline-none cursor-pointer truncate"
          />
        </div>

        <button
          onClick={() => handleAction(inputText || SAMPLE_PROMPTS[activePromptIndex].text)}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 hover:from-indigo-400 hover:via-purple-500 hover:to-indigo-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isLifetime ? 'Open AI Brain' : 'Explore Lifetime AI'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default AIBrainGlimpse;
