import { useState, useCallback, useRef } from 'react';
import * as brainService from '@/services/brain.service';
import type { ChatMessage, ToolCall } from '@/services/brain.service';

interface ChatState {
  messages: ChatMessage[];
  isStreaming: boolean;
  currentTokens: string;
  conversationId: string | null;
  error: string | null;
  selectedModel: string;
}

const emptyChat = { messages: [], isStreaming: false, currentTokens: '', conversationId: null, error: null };

export function useChat() {
  const [state, setState] = useState<ChatState>({
    ...emptyChat,
    selectedModel: localStorage.getItem('lifeos_brain_model') === 'openai' ? 'openai' : 'gemini'
  });
  const streaming = useRef(false);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || streaming.current) return;
    streaming.current = true;
    const userMessage: ChatMessage = { role: 'user', content: text };
    setState(prev => ({
      ...prev, messages: [...prev.messages, userMessage], isStreaming: true, currentTokens: '', error: null
    }));

    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      reader = await brainService.streamChat(text, state.conversationId, state.selectedModel);
      const decoder = new TextDecoder();
      let buffer = '';
      let completed = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';
        for (const frame of frames) {
          const event = frame.match(/^event: (.+)$/m)?.[1];
          const payload = frame.match(/^data: (.+)$/m)?.[1];
          if (!payload) continue;
          const data = JSON.parse(payload);
          if (event === 'error') throw new Error(data.message);
          if (event === 'token') {
            setState(prev => ({ ...prev, currentTokens: prev.currentTokens + data.text }));
          }
          if (event === 'reset') setState(prev => ({ ...prev, currentTokens: '' }));
          if (event === 'done') {
            completed = true;
            const assistant: ChatMessage = { role: 'assistant', content: data.content, toolCalls: data.toolCalls };
            setState(prev => ({
              ...prev, messages: [...prev.messages, assistant], currentTokens: '', conversationId: data.conversationId
            }));
          }
        }
      }
      if (!completed) throw new Error('The connection ended before AI Brain finished. Try sending your message again.');
    } catch (error) {
      setState(prev => ({ ...prev, error: (error as Error).message }));
    } finally {
      await reader?.cancel().catch(() => {});
      streaming.current = false;
      setState(prev => ({ ...prev, isStreaming: false, currentTokens: '' }));
    }
  }, [state.conversationId, state.selectedModel]);

  const applyAction = useCallback((conversationId: string | undefined, action: ToolCall) => {
    setState(prev => conversationId && prev.conversationId !== conversationId ? prev : {
      ...prev,
      messages: prev.messages.map(message => ({
        ...message,
        toolCalls: message.toolCalls?.map(tool => tool.id === action.id ? action : tool)
      }))
    });
  }, []);

  const confirmToolCall = useCallback(async (id: string, args?: Record<string, any>, confirmation?: string) => {
    if (!state.conversationId) return;
    const { data } = await brainService.executeConfirmedToolCall(id, state.conversationId, args, confirmation);
    applyAction(state.conversationId, data);
  }, [state.conversationId, applyAction]);

  const cancelToolCall = useCallback(async (id: string) => {
    if (!state.conversationId) return;
    const { data } = await brainService.cancelProposedToolCall(id, state.conversationId);
    applyAction(state.conversationId, data);
  }, [state.conversationId, applyAction]);

  const newConversation = useCallback(() => {
    if (!streaming.current) setState(prev => ({ ...prev, ...emptyChat }));
  }, []);

  const setModel = useCallback((model: string) => {
    localStorage.setItem('lifeos_brain_model', model);
    setState(prev => ({ ...prev, selectedModel: model }));
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    if (streaming.current) return;
    streaming.current = true;
    try {
      const conversation = await brainService.getConversationById(id);
      setState(prev => ({
        ...prev, ...emptyChat, messages: conversation.messages || [], conversationId: id
      }));
    } catch (error) {
      setState(prev => ({ ...prev, error: (error as Error).message }));
    } finally {
      streaming.current = false;
    }
  }, []);

  const appendLiveMessage = useCallback((conversationId: string, message: ChatMessage) => {
    setState(prev => {
      if ((prev.conversationId && prev.conversationId !== conversationId)
        || (message._id && prev.messages.some(item => item._id === message._id))) return prev;
      return { ...prev, conversationId, messages: [...prev.messages, message] };
    });
  }, []);

  const applyLiveAction = useCallback((action: ToolCall) => applyAction(undefined, action), [applyAction]);
  const closeLiveActions = useCallback(() => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.map(message => message.source === 'live' ? {
        ...message, toolCalls: message.toolCalls?.map(tool => tool.status === 'pending'
          ? { ...tool, status: 'cancelled' } : tool)
      } : message)
    }));
  }, []);

  return { state, sendMessage, confirmToolCall, cancelToolCall, newConversation, setModel,
    loadConversation, appendLiveMessage, applyLiveAction, closeLiveActions };
}
