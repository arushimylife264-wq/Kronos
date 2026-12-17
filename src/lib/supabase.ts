import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type {
  AuthUser,
  ChatSession,
  DeviceToggles,
  MemoryItem,
  StageMode
} from '../types/kronos';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://evuaoiczekmmfosomzrg.supabase.co';

export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

let clientInstance: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('your_supabase'));
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return clientInstance;
}

export interface CloudSyncPayload {
  sessions: ChatSession[];
  memories: MemoryItem[];
  deviceToggles: DeviceToggles;
  voiceEnabled: boolean;
  webSearchEnabled: boolean;
  stageMode: StageMode;
  apiConfig?: {
    provider: string;
    model: string;
    apiKey: string;
  };
  providerKeys?: Record<string, string>;
  updatedAt: number;
}

/**
 * Zero-Leak Cloud Sanitizer:
 * Strictly strips every LLM API key before any payload leaves the browser.
 */
export function sanitizeStateForCloud(
  state: CloudSyncPayload
): Omit<CloudSyncPayload, 'providerKeys'> {
  const safeSessions = state.sessions.slice(0, 40).map((session) => ({
    ...session,
    messages: session.messages.slice(-80).map((msg) => ({
      ...msg,
      isStreaming: false,
      // Omit large base64 image blobs from cloud JSONB to keep sync fast
      attachments: msg.attachments?.map((att) =>
        att.kind === 'image'
          ? { ...att, content: '' }
          : { ...att, content: att.content.slice(0, 8000) }
      )
    }))
  }));

  return {
    sessions: safeSessions,
    memories: state.memories,
    deviceToggles: state.deviceToggles,
    voiceEnabled: state.voiceEnabled,
    webSearchEnabled: state.webSearchEnabled,
    stageMode: state.stageMode,
    apiConfig: state.apiConfig
      ? {
          provider: state.apiConfig.provider,
          model: state.apiConfig.model,
          apiKey: '' // Zero-Leak guarantee
        }
      : undefined,
    updatedAt: Date.now()
  };
}

export function mapSupabaseUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email || '',
    name:
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email?.split('@')[0] ||
      'KRONOS Operator',
    avatarUrl: user.user_metadata?.avatar_url as string | undefined
  };
}

export async function signInWithGoogle(): Promise<{ error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      error: 'Add VITE_SUPABASE_ANON_KEY to your .env file to enable Google Sign-In.'
    };
  }
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin
    }
  });
  return { error: error ? error.message : null };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: AuthUser | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      user: null,
      error: 'Add VITE_SUPABASE_ANON_KEY to your .env file to enable Cloud Auth.'
    };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  return {
    user: mapSupabaseUser(data.user ?? null),
    error: error ? error.message : null
  };
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<{ user: AuthUser | null; error: string | null; needsConfirmation: boolean }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      user: null,
      error: 'Add VITE_SUPABASE_ANON_KEY to your .env file to enable Cloud Auth.',
      needsConfirmation: false
    };
  }
  const { data, error } = await client.auth.signUp({ email, password });
  return {
    user: mapSupabaseUser(data.user ?? null),
    error: error ? error.message : null,
    needsConfirmation: Boolean(!error && data.user && !data.session)
  };
}

export async function signOutUser(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function pushStateToCloud(
  userId: string,
  payload: CloudSyncPayload
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  const sanitized = sanitizeStateForCloud(payload);

  const { error } = await client.from('hexagon_memory').upsert(
    {
      user_id: userId,
      memory_data: sanitized,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function pullStateFromCloud(
  userId: string
): Promise<{ data: CloudSyncPayload | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: 'Supabase not configured' };

  const { data, error } = await client
    .from('hexagon_memory')
    .select('memory_data')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }
  if (!data?.memory_data) {
    return { data: null };
  }
  return { data: data.memory_data as CloudSyncPayload };
}
