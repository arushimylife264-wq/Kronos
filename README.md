# KRONOS OS — Engineered by Pragyan Sharma

Modular, mobile-first **React + TypeScript + Vite + Tailwind CSS** AI Operating System with Zustand state management, Supabase Auth & Zero-Leak Cloud Sync, Multi-Provider SSE Streaming, Keyless Live Web Grounding, and Built-In Deep Male Voice Engine.

## Quick Start

```bash
npm install
cp .env.example .env
# Add your VITE_SUPABASE_ANON_KEY inside .env (optional — Guest Mode works out of the box)
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Supabase Table & Row Level Security (RLS) Setup

Run this SQL once in your Supabase SQL Editor (`https://evuaoiczekmmfosomzrg.supabase.co`) to enable per-user Cloud Sync:

```sql
create table if not exists public.hexagon_memory (
  user_id uuid primary key references auth.users(id) on delete cascade,
  memory_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hexagon_memory enable row level security;

create policy "Users manage their own KRONOS memory"
  on public.hexagon_memory
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

## Zero-Leak Security Guarantee

- All LLM API keys (`OpenRouter`, `Google Gemini`, `Groq`) are stored strictly in `localStorage` under `kronos_os_local_key_vault`.
- `sanitizeStateForCloud()` in `src/lib/supabase.ts` strips `apiConfig.apiKey = ""` before every Supabase upsert.
