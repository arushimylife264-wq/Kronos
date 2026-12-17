const PREFERRED_MALE_VOICES = [
  'prabhat',
  'rishi',
  'madhur',
  'hemant',
  'neeraj',
  'ravi',
  'david',
  'daniel',
  'mark',
  'alex',
  'george',
  'guy',
  'christopher',
  'aaron',
  'ryan',
  'james',
  'thomas',
  'liam',
  'andrew',
  'male'
];

const BLOCKED_FEMALE_VOICES = [
  'zira',
  'heera',
  'kalpana',
  'swara',
  'aditi',
  'raveena',
  'lekha',
  'veena',
  'aria',
  'jenny',
  'samantha',
  'victoria',
  'google हिन्दी',
  'female',
  'hazel',
  'susan',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'sonia',
  'libby',
  'natasha',
  'catherine',
  'sara',
  'emma',
  'ava',
  'allison',
  'ava',
  'helen',
  'kate'
];

export function selectKronosMaleVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const isBlocked = (voice: SpeechSynthesisVoice) => {
    const label = `${voice.name} ${voice.voiceURI}`.toLowerCase();
    return BLOCKED_FEMALE_VOICES.some((blocked) => label.includes(blocked));
  };

  const eligible = voices.filter((v) => !isBlocked(v));

  for (const preferred of PREFERRED_MALE_VOICES) {
    const match = eligible.find((v) =>
      `${v.name} ${v.voiceURI}`.toLowerCase().includes(preferred)
    );
    if (match) return match;
  }

  // Fallback to first eligible English/Hindi non-female voice
  const enOrIn = eligible.find((v) => /^(en|hi)/i.test(v.lang));
  return enOrIn || eligible[0] || null;
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    // Strip <think>...</think> reasoning blocks
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    // Replace fenced code blocks with a concise spoken cue
    .replace(/```[\s\S]*?```/g, ' Code snippet is ready on screen. ')
    // Strip inline code ticks
    .replace(/`([^`]+)`/g, '$1')
    // Strip markdown links [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Strip bare URLs
    .replace(/https?:\/\/\S+/g, '')
    // Strip markdown headings/formatting
    .replace(/[#*_~>|]/g, ' ')
    // Strip emojis & pictographs
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}]/gu,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnergy?: (energy: number) => void;
  onEnd?: () => void;
}

let energyPulseTimer: number | null = null;

function clearEnergyPulse() {
  if (energyPulseTimer !== null) {
    window.clearInterval(energyPulseTimer);
    energyPulseTimer = null;
  }
}

export function stopKronosSpeech(): void {
  clearEnergyPulse();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakKronos(text: string, callbacks: SpeakCallbacks = {}): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks.onEnd?.();
    return;
  }

  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    callbacks.onEnd?.();
    return;
  }

  stopKronosSpeech();

  const utterance = new SpeechSynthesisUtterance(cleaned);
  utterance.pitch = 0.85;
  utterance.rate = 0.96;
  utterance.volume = 1;

  const voices = window.speechSynthesis.getVoices();
  const maleVoice = selectKronosMaleVoice(voices);
  if (maleVoice) {
    utterance.voice = maleVoice;
    utterance.lang = maleVoice.lang;
  } else {
    utterance.lang = 'en-IN';
  }

  utterance.onstart = () => {
    callbacks.onStart?.();
    clearEnergyPulse();
    energyPulseTimer = window.setInterval(() => {
      callbacks.onEnergy?.(0.35 + Math.random() * 0.45);
    }, 140);
  };

  utterance.onboundary = () => {
    callbacks.onEnergy?.(0.75 + Math.random() * 0.25);
  };

  utterance.onend = () => {
    clearEnergyPulse();
    callbacks.onEnergy?.(0);
    callbacks.onEnd?.();
  };

  utterance.onerror = () => {
    clearEnergyPulse();
    callbacks.onEnergy?.(0);
    callbacks.onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
}

// Speech-to-Text: Native Web Speech API + Groq Whisper fallback
export interface VoiceInputHandle {
  stop: () => void;
  mode: 'webspeech' | 'groq-whisper';
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export async function startVoiceInput(options: {
  groqApiKey?: string;
  preferGroqWhisper?: boolean;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (msg: string) => void;
  onEnd: () => void;
}): Promise<VoiceInputHandle | null> {
  const SpeechRec =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;

  const shouldUseGroq =
    Boolean(options.groqApiKey?.trim()) &&
    (Boolean(options.preferGroqWhisper) || !SpeechRec);

  if (shouldUseGroq && options.groqApiKey) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        try {
          const audioBlob = new Blob(chunks, { type: mimeType });
          if (audioBlob.size < 400) {
            options.onEnd();
            return;
          }
          const formData = new FormData();
          formData.append('file', audioBlob, 'kronos-voice.webm');
          formData.append('model', 'whisper-large-v3-turbo');
          formData.append('response_format', 'json');

          const res = await fetch(
            'https://api.groq.com/openai/v1/audio/transcriptions',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${options.groqApiKey?.trim()}`
              },
              body: formData
            }
          );

          if (!res.ok) {
            throw new Error(`Groq Whisper HTTP ${res.status}`);
          }
          const data = (await res.json()) as { text?: string };
          if (data.text?.trim()) {
            options.onFinal(data.text.trim());
          }
        } catch (err) {
          options.onError(
            err instanceof Error ? err.message : 'Groq Whisper transcription failed.'
          );
        } finally {
          options.onEnd();
        }
      };

      recorder.start();
      return {
        mode: 'groq-whisper',
        stop: () => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }
      };
    } catch {
      options.onError('Microphone permission denied or unavailable.');
      options.onEnd();
      return null;
    }
  }

  if (!SpeechRec) {
    options.onError(
      'Voice input requires a Web Speech compatible browser or a Groq API key for Whisper.'
    );
    options.onEnd();
    return null;
  }

  const recognition = new SpeechRec();
  recognition.lang = 'en-IN';
  recognition.interimResults = true;
  recognition.continuous = false;

  let finalTranscript = '';

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalTranscript += res[0].transcript;
      } else {
        interim += res[0].transcript;
      }
    }
    if (interim) options.onInterim?.(interim);
    if (finalTranscript.trim()) {
      options.onFinal(finalTranscript.trim());
    }
  };

  recognition.onerror = (ev) => {
    if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
      options.onError(`Voice recognition error: ${ev.error || 'unknown'}`);
    }
  };

  recognition.onend = () => {
    options.onEnd();
  };

  recognition.start();

  return {
    mode: 'webspeech',
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore stop race
      }
    }
  };
}
