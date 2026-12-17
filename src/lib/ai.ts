import type {
  ApiProvider,
  Attachment,
  ChatMessage,
  CognitiveRoute,
  MemoryItem,
  WebSource
} from '../types/kronos';

export interface ProviderPreset {
  id: ApiProvider;
  name: string;
  defaultModel: string;
  fallbackModel: string;
  suggestedModels: string[];
  keyPlaceholder: string;
}

export const PROVIDER_PRESETS: Record<ApiProvider, ProviderPreset> = {
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultModel: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    fallbackModel: 'meta-llama/llama-3.3-70b-instruct:free',
    suggestedModels: [
      'nvidia/nemotron-3-ultra-550b-a55b:free',
      'meta-llama/llama-3.3-70b-instruct:free',
      'deepseek/deepseek-r1:free',
      'google/gemini-2.5-flash'
    ],
    keyPlaceholder: 'sk-or-v1-...'
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    fallbackModel: 'gemini-2.0-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    keyPlaceholder: 'AIzaSy...'
  },
  groq: {
    id: 'groq',
    name: 'Groq Fast',
    defaultModel: 'openai/gpt-oss-120b',
    fallbackModel: 'llama-3.1-8b-instant',
    suggestedModels: [
      'openai/gpt-oss-120b',
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant'
    ],
    keyPlaceholder: 'gsk_...'
  }
};

export function detectCognitiveRoute(prompt: string): {
  route: CognitiveRoute;
  temperature: number;
} {
  const lower = prompt.toLowerCase();

  const codingSignal =
    /(```|\b(code|bug|fix|react|typescript|javascript|python|html|css|tailwind|sql|api|component|function|class|vite|three\.?js|debug|refactor|compile|build an app|make a website|script)\b)/i;
  if (codingSignal.test(lower)) {
    return { route: 'coding', temperature: 0.15 };
  }

  const reasoningSignal =
    /\b(solve|prove|calculate|derive|equation|math|physics|chemistry|compare|analyze|architecture|plan|strategy|why does|step by step|evaluate)\b/i;
  if (reasoningSignal.test(lower)) {
    return { route: 'reasoning', temperature: 0.3 };
  }

  return { route: 'creative', temperature: 0.75 };
}

/**
 * Keyless live web grounding using Wikipedia REST API + DuckDuckGo Instant Answer API.
 */
export async function fetchLiveWebGrounding(query: string): Promise<WebSource[]> {
  const cleanQuery = query.trim().slice(0, 140);
  if (!cleanQuery) return [];

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);

  try {
    const [wikiRes, ddgRes] = await Promise.allSettled([
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          cleanQuery
        )}&utf8=&format=json&origin=*&srlimit=3`,
        { signal: controller.signal }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(
          cleanQuery
        )}&format=json&no_html=1&skip_disambig=1`,
        { signal: controller.signal }
      ).then((r) => (r.ok ? r.json() : null))
    ]);

    const sources: WebSource[] = [];

    if (ddgRes.status === 'fulfilled' && ddgRes.value) {
      const ddg = ddgRes.value as {
        Heading?: string;
        AbstractText?: string;
        AbstractURL?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };
      if (ddg.AbstractText && ddg.AbstractURL) {
        sources.push({
          title: ddg.Heading || cleanQuery,
          url: ddg.AbstractURL,
          snippet: ddg.AbstractText.slice(0, 320),
          source: 'DuckDuckGo'
        });
      }
      if (Array.isArray(ddg.RelatedTopics)) {
        for (const topic of ddg.RelatedTopics.slice(0, 2)) {
          if (topic.Text && topic.FirstURL) {
            sources.push({
              title: topic.Text.split(' - ')[0].slice(0, 70),
              url: topic.FirstURL,
              snippet: topic.Text.slice(0, 240),
              source: 'DuckDuckGo'
            });
          }
        }
      }
    }

    if (wikiRes.status === 'fulfilled' && wikiRes.value) {
      const wiki = wikiRes.value as {
        query?: {
          search?: Array<{ title: string; snippet: string; pageid: number }>;
        };
      };
      const items = wiki.query?.search || [];
      for (const item of items.slice(0, 3)) {
        const plainSnippet = item.snippet.replace(/<[^>]+>/g, '').trim();
        sources.push({
          title: item.title,
          url: `https://en.wikipedia.org/?curid=${item.pageid}`,
          snippet: plainSnippet,
          source: 'Wikipedia'
        });
      }
    }

    return sources.slice(0, 5);
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

function buildSystemPrompt(
  memories: MemoryItem[],
  sources: WebSource[],
  route: CognitiveRoute
): string {
  const parts: string[] = [
    'You are KRONOS OS, an advanced autonomous AI operating system engineered by Pragyan Sharma.',
    'Be sharp, concise, accurate, and directly helpful. Never invent fake citations or placeholder code.',
    'When solving complex reasoning or coding tasks, you may briefly reason inside <think>...</think> tags before giving your final answer.'
  ];

  if (route === 'coding') {
    parts.push(
      'Active Mode: CODING (Precision). Deliver complete, bug-free, copy-paste-ready code with clean formatting.'
    );
  } else if (route === 'reasoning') {
    parts.push(
      'Active Mode: REASONING. Show clear, structured logical steps and verify every calculation.'
    );
  } else {
    parts.push(
      'Active Mode: CREATIVE / CONVERSATIONAL. Match the user tone naturally (including Hinglish if the user writes in Hinglish).'
    );
  }

  if (memories.length > 0) {
    const memBlock = memories
      .slice(0, 25)
      .map((m, idx) => `${idx + 1}. ${m.text}`)
      .join('\n');
    parts.push(`\n[USER MEMORY VAULT]\n${memBlock}`);
  }

  if (sources.length > 0) {
    const srcBlock = sources
      .map(
        (s, idx) =>
          `[${idx + 1}] ${s.title} (${s.source}) — ${s.snippet}\nURL: ${s.url}`
      )
      .join('\n');
    parts.push(
      `\n[LIVE WEB GROUNDING]\nUse these live snippets when relevant and stay faithful to them:\n${srcBlock}`
    );
  }

  return parts.join('\n');
}

function formatMessageTextWithAttachments(
  content: string,
  attachments?: Attachment[]
): string {
  if (!attachments || attachments.length === 0) return content;
  const textFiles = attachments.filter((a) => a.kind === 'text');
  if (textFiles.length === 0) return content;

  const appendix = textFiles
    .map(
      (file) =>
        `\n\n--- Attached File: ${file.name} ---\n${file.content.slice(0, 12000)}`
    )
    .join('');
  return `${content}${appendix}`;
}

export interface StreamChatParams {
  provider: ApiProvider;
  model: string;
  apiKey: string;
  messages: ChatMessage[];
  memories: MemoryItem[];
  sources: WebSource[];
  route: CognitiveRoute;
  temperature: number;
  signal: AbortSignal;
  onToken: (accumulatedText: string) => void;
  onModelResolved?: (modelUsed: string) => void;
}

class HttpStatusError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function streamOpenAICompatible(params: {
  url: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  history: ChatMessage[];
  temperature: number;
  provider: ApiProvider;
  includeImages: boolean;
  signal: AbortSignal;
  onToken: (text: string) => void;
}): Promise<string> {
  const formattedMessages: Array<{
    role: 'system' | 'user' | 'assistant';
    content:
      | string
      | Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string } }
        >;
  }> = [{ role: 'system', content: params.systemPrompt }];

  for (const msg of params.history) {
    const textContent = formatMessageTextWithAttachments(msg.content, msg.attachments);
    const images = params.includeImages
      ? (msg.attachments || []).filter((a) => a.kind === 'image' && a.content)
      : [];

    if (msg.role === 'user' && images.length > 0) {
      formattedMessages.push({
        role: 'user',
        content: [
          { type: 'text', text: textContent || 'Analyze the attached image(s).' },
          ...images.map((img) => ({
            type: 'image_url' as const,
            image_url: { url: img.content }
          }))
        ]
      });
    } else {
      formattedMessages.push({
        role: msg.role,
        content: textContent
      });
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${params.apiKey.trim()}`
  };

  if (params.provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'KRONOS OS';
  }

  const response = await fetch(params.url, {
    method: 'POST',
    headers,
    signal: params.signal,
    body: JSON.stringify({
      model: params.model,
      messages: formattedMessages,
      temperature: params.temperature,
      stream: true
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new HttpStatusError(
      response.status,
      `HTTP ${response.status}: ${errText.slice(0, 220) || response.statusText}`
    );
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('Streaming response body unavailable.');

  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;

      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{
            delta?: { content?: string; reasoning_content?: string };
          }>;
        };
        const delta = parsed.choices?.[0]?.delta;
        if (delta?.reasoning_content) {
          if (!accumulated.includes('<think>')) {
            accumulated += '<think>';
          }
          accumulated += delta.reasoning_content;
          params.onToken(accumulated);
        }
        if (delta?.content) {
          if (accumulated.includes('<think>') && !accumulated.includes('</think>')) {
            accumulated += '</think>\n\n';
          }
          accumulated += delta.content;
          params.onToken(accumulated);
        }
      } catch {
        // Ignore partial SSE JSON fragments
      }
    }
  }

  if (accumulated.includes('<think>') && !accumulated.includes('</think>')) {
    accumulated += '</think>';
    params.onToken(accumulated);
  }

  return accumulated;
}

async function streamGemini(params: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  history: ChatMessage[];
  temperature: number;
  includeImages: boolean;
  signal: AbortSignal;
  onToken: (text: string) => void;
}): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(params.apiKey.trim())}`;

  const contents = params.history.map((msg) => {
    const textContent = formatMessageTextWithAttachments(msg.content, msg.attachments);
    const parts: Array<
      | { text: string }
      | { inline_data: { mime_type: string; data: string } }
    > = [{ text: textContent || 'Analyze the attached image(s).' }];

    if (params.includeImages && msg.role === 'user' && msg.attachments) {
      for (const att of msg.attachments) {
        if (att.kind === 'image' && att.content.includes(',')) {
          const base64 = att.content.split(',')[1];
          parts.push({
            inline_data: {
              mime_type: att.mimeType || 'image/jpeg',
              data: base64
            }
          });
        }
      }
    }

    return {
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts
    };
  });

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: params.systemPrompt }]
      },
      contents,
      generationConfig: {
        temperature: params.temperature
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new HttpStatusError(
      response.status,
      `HTTP ${response.status}: ${errText.slice(0, 220) || response.statusText}`
    );
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('Gemini stream unavailable.');

  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;

      try {
        const parsed = JSON.parse(payload) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const parts = parsed.candidates?.[0]?.content?.parts || [];
        for (const p of parts) {
          if (p.text) {
            accumulated += p.text;
            params.onToken(accumulated);
          }
        }
      } catch {
        // Ignore partial JSON chunk
      }
    }
  }

  return accumulated;
}

/**
 * Multi-provider SSE streamer with HTTP 400/413/429 self-healing retry ladder.
 */
export async function streamKronosResponse(
  params: StreamChatParams
): Promise<string> {
  if (!params.apiKey.trim()) {
    throw new Error(
      `No API key configured for ${PROVIDER_PRESETS[params.provider].name}. Open Settings → AI & Voice to add your local-only key.`
    );
  }

  const preset = PROVIDER_PRESETS[params.provider];
  const systemPrompt = buildSystemPrompt(
    params.memories,
    params.sources,
    params.route
  );

  // Build self-healing attempt ladder:
  // Attempt 1: Selected model + normal history window (6 msgs for Groq, 14 for others)
  // Attempt 2 (on 400/413/429): Compact history (2 msgs), text-only fallback
  // Attempt 3 (on 400/413/429): Provider fallback model + compact history
  const initialWindow = params.provider === 'groq' ? 6 : 14;
  const attempts = [
    {
      model: params.model || preset.defaultModel,
      historyLimit: initialWindow,
      includeImages: params.provider !== 'groq'
    },
    {
      model: params.model || preset.defaultModel,
      historyLimit: 2,
      includeImages: false
    },
    {
      model: preset.fallbackModel,
      historyLimit: 2,
      includeImages: false
    }
  ];

  let lastError: unknown = null;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const slicedHistory = params.messages.slice(-attempt.historyLimit);
    params.onModelResolved?.(attempt.model);

    try {
      if (params.provider === 'gemini') {
        return await streamGemini({
          apiKey: params.apiKey,
          model: attempt.model,
          systemPrompt,
          history: slicedHistory,
          temperature: params.temperature,
          includeImages: attempt.includeImages,
          signal: params.signal,
          onToken: params.onToken
        });
      }

      const url =
        params.provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://openrouter.ai/api/v1/chat/completions';

      return await streamOpenAICompatible({
        url,
        apiKey: params.apiKey,
        model: attempt.model,
        systemPrompt,
        history: slicedHistory,
        temperature: params.temperature,
        provider: params.provider,
        includeImages: attempt.includeImages,
        signal: params.signal,
        onToken: params.onToken
      });
    } catch (err) {
      if (params.signal.aborted) {
        throw err;
      }
      lastError = err;
      const isHealEligible =
        err instanceof HttpStatusError &&
        (err.status === 400 || err.status === 413 || err.status === 429);

      if (!isHealEligible || i === attempts.length - 1) {
        throw err;
      }

      // Brief backoff before self-healing retry
      await new Promise((r) => window.setTimeout(r, 450 * (i + 1)));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to complete AI request.');
}
