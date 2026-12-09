import { createClient } from "@supabase/supabase-js";
import { REALTIME_EVENTS_PER_SECOND } from "./constants";

function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}\n\n` +
      `Add it to .env.local, then restart the dev server:\n` +
      `- NEXT_PUBLIC_SUPABASE_URL\n` +
      `- NEXT_PUBLIC_SUPABASE_ANON_KEY`
    );
  }
  return value;
}

function getSupabaseUrl(): string {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!url.startsWith("https://") || !url.includes(".supabase.co")) {
    console.warn("Warning: NEXT_PUBLIC_SUPABASE_URL does not look like a Supabase project URL.");
  }
  return url;
}

function getSupabaseAnonKey(): string {
  return requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getSupabaseClient() {
  return createClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function getSupabaseClientForRealtime() {
  if (typeof window === "undefined") {
    throw new Error("getSupabaseClientForRealtime can only be called from client components");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing Supabase environment variables in the client bundle. " +
      "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and restart the dev server."
    );
  }

  return createClient(url, key, {
    realtime: {
      params: {
        eventsPerSecond: REALTIME_EVENTS_PER_SECOND,
      },
    },
  });
}
