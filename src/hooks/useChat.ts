import { useState, useCallback, useRef } from 'react';
import * as brainService from '@/services/brain.service';
import type { ChatMessage, ToolCall } from '@/services/brain.service';

interface ChatState {
  messages: ChatMessage[];
  isStreaming: boolean;
  currentTokens: string;
  pendingToolCalls: ToolCall[];
  conversationId: string | null;
  error: string | null;
  selectedModel: string;
}

export function useChat() {
  const [state, setState] = useState<ChatState>({
    messages: [],
    isStreaming: false,
    currentTokens: '',
    pendingToolCalls: [],
    conversationId: null,
    error: null,
    selectedModel: localStorage.getItem('lifeos_brain_model') || 'gemini'
  });

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || state.isStreaming) return;

    const userMessage: ChatMessage = { role: 'user', content: text, timestamp: new Date().toISOString() };
    setState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isStreaming: true,
      currentTokens: '',
      pendingToolCalls: [],
      error: null
    }));

    try {
      const reader = await brainService.streamChat(text, state.conversationId, state.selectedModel);
      const decoder = new TextDecoder();

      let buffer = '';
      let assistantContent = '';
      let toolCalls: ToolCall[] = [];
      let newConversationId = state.conversationId;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        let currentEvent = '';
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            currentEvent = line.slice(7).trim();
          } else if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            if (dataStr === '{}') continue;

            try {
              const data = JSON.parse(dataStr);

              switch (currentEvent) {
                case 'token':
                  assistantContent += data.text;
                  setState(prev => ({ ...prev, currentTokens: assistantContent }));
                  break;

                case 'tool_call':
                  toolCalls.push(data);
                  setState(prev => ({ ...prev, pendingToolCalls: [...toolCalls] }));
                  break;

                case 'tool_result':
                  const idx = toolCalls.findIndex(tc => tc.id === data.toolCallId);
                  if (idx !== -1) {
                    toolCalls[idx] = {
                      ...toolCalls[idx],
                      status: data.isError ? 'failed' : 'executed',
                      result: data.result
                    };
                  }
                  break;

                case 'done':
                  newConversationId = data.conversationId;
                  if (data.pendingToolCalls?.length > 0) {
                    toolCalls = toolCalls.map(tc => {
                      const pending = data.pendingToolCalls.find((p: any) => p.id === tc.id);
                      return pending ? { ...tc, ...pending } : tc;
                    });
                  }
                  break;

                case 'error':
                  setState(prev => ({ ...prev, error: data.message }));
                  break;
              }
            } catch (e) {
              // Skip malformed JSON
            }
          }
        }
      }

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: assistantContent,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        timestamp: new Date().toISOString()
      };

      setState(prev => ({
        ...prev,
        messages: [...prev.messages, assistantMessage],
        isStreaming: false,
        currentTokens: '',
        pendingToolCalls: toolCalls.filter(tc => tc.status === 'pending'),
        conversationId: newConversationId
      }));

    } catch (error: any) {
      setState(prev => ({
        ...prev,
        isStreaming: false,
        currentTokens: '',
        error: error.message || 'Failed to send message'
      }));
    }
  }, [state.isStreaming, state.conversationId]);

  const confirmToolCall = useCallback(async (toolCallId: string, editedArgs?: Record<string, any>) => {
    if (!state.conversationId) return;

    try {
      const result = await brainService.executeConfirmedToolCall(
        toolCallId,
        state.conversationId,
        editedArgs
      );

      setState(prev => {
        const messages = prev.messages.map(msg => {
          if (!msg.toolCalls) return msg;
          return {
            ...msg,
            toolCalls: msg.toolCalls.map(tc =>
              tc.id === toolCallId
                ? { ...tc, status: 'executed' as const, result: result.data?.result }
                : tc
            )
          };
        });

        return {
          ...prev,
          messages,
          pendingToolCalls: prev.pendingToolCalls.filter(tc => tc.id !== toolCallId)
        };
      });
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
    }
  }, [state.conversationId]);

  const cancelToolCall = useCallback((toolCallId: string) => {
    setState(prev => ({
      ...prev,
      pendingToolCalls: prev.pendingToolCalls.filter(tc => tc.id !== toolCallId),
      messages: prev.messages.map(msg => {
        if (!msg.toolCalls) return msg;
        return {
          ...msg,
          toolCalls: msg.toolCalls.map(tc =>
            tc.id === toolCallId ? { ...tc, status: 'failed' as const } : tc
          )
        };
      })
    }));
  }, []);

  const newConversation = useCallback(() => {
    setState(prev => ({
      messages: [],
      isStreaming: false,
      currentTokens: '',
      pendingToolCalls: [],
      conversationId: null,
      error: null,
      selectedModel: prev.selectedModel
    }));
  }, []);

  const setModel = useCallback((model: string) => {
    localStorage.setItem('lifeos_brain_model', model);
    setState(prev => ({ ...prev, selectedModel: model }));
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    try {
      const conversation = await brainService.getConversationById(id);
      setState(prev => ({
        messages: conversation.messages || [],
        isStreaming: false,
        currentTokens: '',
        pendingToolCalls: [],
        conversationId: id,
        error: null,
        selectedModel: prev.selectedModel
      }));
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
    }
  }, []);

  return {
    state,
    sendMessage,
    confirmToolCall,
    cancelToolCall,
    newConversation,
    loadConversation,
    setModel
  };
}
