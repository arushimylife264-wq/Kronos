import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { KronosStage } from './components/KronosStage';
import { ChatWindow } from './components/ChatWindow';
import { InputDock } from './components/InputDock';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { PreviewModal } from './components/PreviewModal';
import { useKronosStore } from './store/useKronosStore';
import {
  detectCognitiveRoute,
  fetchLiveWebGrounding,
  streamKronosResponse
} from './lib/ai';
import { detectAppBridgeActions } from './lib/appBridge';
import {
  speakKronos,
  startVoiceInput,
  stopKronosSpeech,
  type VoiceInputHandle
} from './lib/voice';
import {
  getSupabaseClient,
  mapSupabaseUser,
  pullStateFromCloud,
  pushStateToCloud
} from './lib/supabase';
import type { Attachment, ChatMessage, StageMode } from './types/kronos';

export const App: React.FC = () => {
  const {
    sessions,
    activeSessionId,
    memories,
    apiConfig,
    providerKeys,
    voiceEnabled,
    webSearchEnabled,
    deviceToggles,
    setStageMode,
    setAiStatus,
    setVoiceEnergy,
    setKeyboardOpen,
    appendMessage,
    updateMessage,
    authUser,
    setAuthUser,
    setCloudSyncStatus,
    setLastSyncedAt,
    hydrateFromCloud,
    getCloudSnapshot
  } = useKronosStore();

  const [isStreaming, setIsStreaming] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const voiceHandleRef = useRef<VoiceInputHandle | null>(null);
  const stageBeforeKeyboardRef = useRef<StageMode | null>(null);
  const syncDebounceRef = useRef<number | null>(null);

  // 1. Mobile Keyboard visualViewport handling:
  // Auto-switch KronosStage to 'pill' while keyboard is open, restore when closed.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const baselineHeight = window.innerHeight;
    const handleResize = () => {
      const heightDiff = baselineHeight - vv.height;
      const keyboardVisible = heightDiff > 140;
      setKeyboardOpen(keyboardVisible);

      const currentStage = useKronosStore.getState().stageMode;
      if (keyboardVisible) {
        if (stageBeforeKeyboardRef.current === null && currentStage !== 'pill') {
          stageBeforeKeyboardRef.current = currentStage;
          setStageMode('pill');
        }
      } else if (stageBeforeKeyboardRef.current !== null) {
        setStageMode(stageBeforeKeyboardRef.current);
        stageBeforeKeyboardRef.current = null;
      }
    };

    vv.addEventListener('resize', handleResize);
    return () => vv.removeEventListener('resize', handleResize);
  }, [setKeyboardOpen, setStageMode]);

  // 2. Optional Supabase Auth listener (never forces login on startup)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    let mounted = true;

    const initAuth = async () => {
      const { data } = await client.auth.getSession();
      if (!mounted) return;
      const mapped = mapSupabaseUser(data.session?.user ?? null);
      setAuthUser(mapped);
      if (mapped) {
        setCloudSyncStatus('syncing');
        const cloud = await pullStateFromCloud(mapped.id);
        if (mounted && cloud.data) {
          hydrateFromCloud(cloud.data);
        } else if (mounted) {
          setCloudSyncStatus('synced');
        }
      }
    };

    initAuth();

    const { data: sub } = client.auth.onAuthStateChange(async (_event, session) => {
      const mapped = mapSupabaseUser(session?.user ?? null);
      setAuthUser(mapped);
      if (mapped) {
        setCloudSyncStatus('syncing');
        const cloud = await pullStateFromCloud(mapped.id);
        if (cloud.data) {
          hydrateFromCloud(cloud.data);
        } else {
          setCloudSyncStatus('synced');
        }
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [setAuthUser, setCloudSyncStatus, hydrateFromCloud]);

  // 3. Debounced Cloud Sync when authenticated (API keys strictly stripped)
  const scheduleCloudSync = useCallback(() => {
    const user = useKronosStore.getState().authUser;
    if (!user) return;

    if (syncDebounceRef.current !== null) {
      window.clearTimeout(syncDebounceRef.current);
    }
    syncDebounceRef.current = window.setTimeout(async () => {
      setCloudSyncStatus('syncing');
      const res = await pushStateToCloud(user.id, getCloudSnapshot());
      if (res.ok) {
        setCloudSyncStatus('synced');
        setLastSyncedAt(Date.now());
      } else {
        setCloudSyncStatus('error');
      }
    }, 1500);
  }, [getCloudSnapshot, setCloudSyncStatus, setLastSyncedAt]);

  useEffect(() => {
    if (authUser) {
      scheduleCloudSync();
    }
  }, [authUser, memories, deviceToggles, voiceEnabled, webSearchEnabled, scheduleCloudSync]);

  // 4. Core Send & Streaming Pipeline
  const handleSend = useCallback(
    async (rawText: string, attachments: Attachment[] = []) => {
      const prompt = rawText.trim();
      if (!prompt && attachments.length === 0) return;

      stopKronosSpeech();

      const sessionId = activeSessionId;
      const userMsg: ChatMessage = {
        id: `msg_u_${Date.now()}`,
        role: 'user',
        content: prompt || 'Analyze the attached file(s).',
        timestamp: Date.now(),
        attachments: attachments.length > 0 ? attachments : undefined
      };

      appendMessage(sessionId, userMsg);

      const appActions = detectAppBridgeActions(prompt, deviceToggles);
      const { route, temperature } = detectCognitiveRoute(prompt);

      const assistantMsgId = `msg_a_${Date.now() + 1}`;
      appendMessage(sessionId, {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        route,
        appActions: appActions.length > 0 ? appActions : undefined,
        isStreaming: true
      });

      setIsStreaming(true);
      setAiStatus(route === 'coding' ? 'coding' : 'thinking');

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        // Live Web Grounding (keyless Wikipedia + DuckDuckGo)
        const sources = webSearchEnabled
          ? await fetchLiveWebGrounding(prompt)
          : [];

        if (sources.length > 0) {
          updateMessage(sessionId, assistantMsgId, { sources });
        }

        const currentSession = useKronosStore
          .getState()
          .sessions.find((s) => s.id === sessionId);
        const history = (currentSession?.messages || []).filter(
          (m) => m.id !== assistantMsgId && !m.isError
        );

        const finalText = await streamKronosResponse({
          provider: apiConfig.provider,
          model: apiConfig.model,
          apiKey: apiConfig.apiKey,
          messages: history,
          memories,
          sources,
          route,
          temperature,
          signal: controller.signal,
          onModelResolved: (modelUsed) => {
            updateMessage(sessionId, assistantMsgId, { modelUsed });
          },
          onToken: (accumulated) => {
            updateMessage(sessionId, assistantMsgId, {
              content: accumulated,
              isStreaming: true
            });
          }
        });

        updateMessage(sessionId, assistantMsgId, {
          content: finalText || (appActions.length > 0 ? 'Action link ready below.' : 'Done.'),
          isStreaming: false
        });

        scheduleCloudSync();

        if (voiceEnabled && finalText) {
          speakKronos(finalText, {
            onStart: () => setAiStatus('speaking'),
            onEnergy: (e) => setVoiceEnergy(e),
            onEnd: () => {
              setVoiceEnergy(0);
              setAiStatus('idle');
            }
          });
        } else {
          setAiStatus('idle');
        }
      } catch (err) {
        if (controller.signal.aborted) {
          updateMessage(sessionId, assistantMsgId, { isStreaming: false });
          setAiStatus('idle');
        } else {
          const message =
            err instanceof Error ? err.message : 'Unexpected AI streaming error.';
          updateMessage(sessionId, assistantMsgId, {
            content: message,
            isStreaming: false,
            isError: true
          });
          setAiStatus('idle');
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [
      activeSessionId,
      apiConfig,
      appendMessage,
      deviceToggles,
      memories,
      scheduleCloudSync,
      setAiStatus,
      setVoiceEnergy,
      updateMessage,
      voiceEnabled,
      webSearchEnabled
    ]
  );

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setAiStatus('idle');
  };

  const handleAutoFix = (code: string, language: string) => {
    handleSend(
      `Inspect, fix any bugs, and optimize this ${language} code. Return the complete corrected version:\n\n\`\`\`${language}\n${code}\n\`\`\``
    );
  };

  // 5. Voice Input (Web Speech STT / Groq Whisper fallback)
  const handleToggleMic = async () => {
    if (isRecording && voiceHandleRef.current) {
      voiceHandleRef.current.stop();
      voiceHandleRef.current = null;
      setIsRecording(false);
      setInterimTranscript('');
      setAiStatus('idle');
      return;
    }

    stopKronosSpeech();
    setIsRecording(true);
    setAiStatus('listening');
    setVoiceEnergy(0.55);

    const handle = await startVoiceInput({
      groqApiKey: providerKeys.groq,
      preferGroqWhisper: apiConfig.provider === 'groq' && Boolean(providerKeys.groq),
      onInterim: (text) => {
        setInterimTranscript(text);
        setVoiceEnergy(0.45 + Math.random() * 0.45);
      },
      onFinal: (finalText) => {
        setInterimTranscript('');
        handleSend(finalText);
      },
      onError: (errMsg) => {
        appendMessage(activeSessionId, {
          id: `msg_err_${Date.now()}`,
          role: 'assistant',
          content: errMsg,
          timestamp: Date.now(),
          isError: true
        });
      },
      onEnd: () => {
        setIsRecording(false);
        setInterimTranscript('');
        setVoiceEnergy(0);
        voiceHandleRef.current = null;
        if (!isStreaming) setAiStatus('idle');
      }
    });

    voiceHandleRef.current = handle;
  };

  // Ensure active session always exists
  useEffect(() => {
    if (sessions.length === 0) {
      useKronosStore.getState().createSession();
    }
  }, [sessions.length]);

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#060912] text-slate-100 overflow-hidden">
      <Header />

      <KronosStage onToggleMic={handleToggleMic} isRecording={isRecording} />

      <ChatWindow onAutoFix={handleAutoFix} onQuickPrompt={(p) => handleSend(p)} />

      <InputDock
        onSend={handleSend}
        onStopStreaming={handleStopStreaming}
        isStreaming={isStreaming}
        isRecording={isRecording}
        interimTranscript={interimTranscript}
        onToggleMic={handleToggleMic}
      />

      {/* Drawers & Unified Modals */}
      <Sidebar onQuickCommand={(prompt) => handleSend(prompt)} />
      <SettingsModal />
      <AuthModal />
      <PreviewModal />
    </div>
  );
};

export default App;
    
