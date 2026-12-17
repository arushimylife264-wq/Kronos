export type ApiProvider = 'openrouter' | 'gemini' | 'groq';

export type StageMode = 'split' | 'full' | 'pill';

export type AiStatus = 'idle' | 'listening' | 'thinking' | 'coding' | 'speaking';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export type SettingsTab = 'ai' | 'memory' | 'actions' | 'account';

export type CognitiveRoute = 'coding' | 'reasoning' | 'creative';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'text';
  content: string; // base64 data URL for image, UTF-8 text for text/code files
}

export interface WebSource {
  title: string;
  url: string;
  snippet: string;
  source: 'Wikipedia' | 'DuckDuckGo';
}

export interface AppActionCard {
  id: string;
  app: 'youtube' | 'whatsapp' | 'instagram' | 'spotify';
  label: string;
  description: string;
  url: string;
  query: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  attachments?: Attachment[];
  sources?: WebSource[];
  appActions?: AppActionCard[];
  route?: CognitiveRoute;
  modelUsed?: string;
  isStreaming?: boolean;
  isError?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface MemoryItem {
  id: string;
  text: string;
  createdAt: number;
}

export interface DeviceToggles {
  youtube: boolean;
  whatsapp: boolean;
  instagram: boolean;
  spotify: boolean;
}

export interface ApiConfig {
  provider: ApiProvider;
  model: string;
  apiKey: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

export interface PreviewPayload {
  code: string;
  language: string;
  title?: string;
}
