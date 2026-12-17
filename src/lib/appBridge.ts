import type { AppActionCard, DeviceToggles } from '../types/kronos';

const ACTION_VERBS_REGEX =
  /\b(open|play|search|send|message|launch|khol|kholo|chalao|bhej|dikha|listen|watch|stream|dm|text)\b/i;

const QUESTION_OR_TROUBLESHOOT_REGEX =
  /(\?|\b(why|how|what is|explain|error|fix|not working|issue|problem|bug|crash|kya|kyu|kyun|kaise|help me understand)\b)/i;

function extractTargetQuery(prompt: string, appKeywords: string[]): string {
  let cleaned = prompt
    .replace(ACTION_VERBS_REGEX, ' ')
    .replace(/\b(on|in|for|to|me|my|the|please|pls|plz|app|pe|par|mein|ko|se)\b/gi, ' ');

  for (const kw of appKeywords) {
    cleaned = cleaned.replace(new RegExp(`\\b${kw}\\b`, 'gi'), ' ');
  }

  return cleaned.replace(/\s+/g, ' ').trim();
}

export function detectAppBridgeActions(
  prompt: string,
  toggles: DeviceToggles
): AppActionCard[] {
  const trimmed = prompt.trim();
  if (!trimmed) return [];

  // Strictly gate on explicit action verbs and ignore troubleshooting/questions
  if (!ACTION_VERBS_REGEX.test(trimmed)) return [];
  if (QUESTION_OR_TROUBLESHOOT_REGEX.test(trimmed)) return [];

  const lower = trimmed.toLowerCase();
  const cards: AppActionCard[] = [];

  if (toggles.youtube && /\b(youtube|yt|video)\b/i.test(lower)) {
    const query = extractTargetQuery(trimmed, ['youtube', 'yt', 'video']);
    const url = query
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
      : 'https://www.youtube.com';
    cards.push({
      id: `yt-${Date.now()}`,
      app: 'youtube',
      label: query ? `Watch on YouTube` : 'Open YouTube',
      description: query ? `Search & play "${query}" on YouTube` : 'Launch YouTube',
      url,
      query
    });
  }

  if (toggles.whatsapp && /\b(whatsapp|wa)\b/i.test(lower)) {
    const query = extractTargetQuery(trimmed, ['whatsapp', 'wa']);
    const phoneMatch = query.match(/\+?\d{10,15}/);
    const cleanText = phoneMatch ? query.replace(phoneMatch[0], '').trim() : query;
    let url = 'https://wa.me/';
    if (phoneMatch) {
      const digits = phoneMatch[0].replace(/[^\d]/g, '');
      url = `https://wa.me/${digits}${cleanText ? `?text=${encodeURIComponent(cleanText)}` : ''}`;
    } else if (cleanText) {
      url = `https://wa.me/?text=${encodeURIComponent(cleanText)}`;
    }
    cards.push({
      id: `wa-${Date.now()}`,
      app: 'whatsapp',
      label: cleanText ? 'Send on WhatsApp' : 'Open WhatsApp',
      description: cleanText
        ? `Prepare WhatsApp message: "${cleanText}"`
        : 'Launch WhatsApp',
      url,
      query: cleanText
    });
  }

  if (toggles.instagram && /\b(instagram|insta|ig|reels?)\b/i.test(lower)) {
    const query = extractTargetQuery(trimmed, ['instagram', 'insta', 'ig', 'reels', 'reel']);
    const handleMatch = query.match(/^@?([a-zA-Z0-9._]{2,30})$/);
    const url = handleMatch
      ? `https://www.instagram.com/${handleMatch[1]}/`
      : query
        ? `https://www.instagram.com/explore/tags/${encodeURIComponent(query.replace(/\s+/g, ''))}/`
        : 'https://www.instagram.com/';
    cards.push({
      id: `ig-${Date.now()}`,
      app: 'instagram',
      label: handleMatch ? `Open @${handleMatch[1]}` : 'Open Instagram',
      description: query ? `Explore "${query}" on Instagram` : 'Launch Instagram',
      url,
      query
    });
  }

  if (toggles.spotify && /\b(spotify|song|music|track|playlist)\b/i.test(lower)) {
    const query = extractTargetQuery(trimmed, ['spotify', 'song', 'music', 'track', 'playlist']);
    const url = query
      ? `https://open.spotify.com/search/${encodeURIComponent(query)}`
      : 'https://open.spotify.com/';
    cards.push({
      id: `sp-${Date.now()}`,
      app: 'spotify',
      label: query ? 'Play on Spotify' : 'Open Spotify',
      description: query ? `Search "${query}" on Spotify` : 'Launch Spotify',
      url,
      query
    });
  }

  return cards;
}
