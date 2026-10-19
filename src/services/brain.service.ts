import { API_BASE_URL, BRAIN_ENDPOINTS, STORAGE_KEYS } from '@/constants';

const getAuthToken = (): string | null => localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);

const apiRequest = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {})
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'An error occurred');
  return data as T;
};

// --- Types ---

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  toolResult?: { toolCallId: string; name: string; result: any; isError: boolean };
  timestamp?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, any>;
  status: 'pending' | 'confirmed' | 'executed' | 'failed';
  result?: any;
  verification?: {
    risk: 'low' | 'medium' | 'high' | 'critical';
    warnings: string[];
    confidence: number;
  };
  category?: string;
}

export interface ConversationSummary {
  _id: string;
  title: string;
  totalTokens: number;
  totalCost: number;
  lastModel: string;
  updatedAt: string;
  createdAt: string;
}

export interface Conversation extends ConversationSummary {
  messages: ChatMessage[];
}

export interface UsageStats {
  date: string;
  turns: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCost: number;
  toolCalls: number;
}

// --- API functions ---

export const streamChat = async (message: string, conversationId?: string | null, model?: string) => {
  const token = getAuthToken();
  const response = await fetch(`${API_BASE_URL}${BRAIN_ENDPOINTS.CHAT}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ message, conversationId: conversationId || null, model: model || 'auto' })
  });

  if (!response.ok) {
    const data = await response.json();
    throw new Error(data.message || 'Failed to send message');
  }

  return response.body!.getReader();
};

export const executeConfirmedToolCall = async (
  toolCallId: string,
  conversationId: string,
  editedArgs?: Record<string, any>
) => {
  return apiRequest<any>(BRAIN_ENDPOINTS.EXECUTE, {
    method: 'POST',
    body: JSON.stringify({ toolCallId, conversationId, editedArgs })
  });
};

export const listConversations = async () => {
  const response = await apiRequest<any>(BRAIN_ENDPOINTS.CONVERSATIONS);
  return response.data as ConversationSummary[];
};

export const getConversationById = async (id: string) => {
  const response = await apiRequest<any>(BRAIN_ENDPOINTS.CONVERSATION(id));
  return response.data as Conversation;
};

export const deleteConversation = async (id: string) => {
  return apiRequest<any>(BRAIN_ENDPOINTS.CONVERSATION(id), { method: 'DELETE' });
};

export const getUsage = async () => {
  const response = await apiRequest<any>(BRAIN_ENDPOINTS.USAGE);
  return response.data as UsageStats;
};
