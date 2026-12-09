import { useEffect, useRef, useCallback } from 'react';
import { getSupabaseClientForRealtime } from '@/lib/db';
import type { Game } from '@/types/game';
import { POLLING_INTERVAL_NORMAL } from '@/lib/constants';

interface UseRealtimeSubscriptionOptions {
  game: Game | null;
  onGameUpdate: () => void; // Callback when game data should be reloaded
  enablePolling?: boolean; // Enable polling as fallback (default: true)
  onPlayerUpdate?: (payload: any) => void; // Optional: Incremental player update callback
}

/**
 * Custom hook for Supabase Realtime subscriptions
 * Subscribes to game, player, and answer changes
 */
export function useRealtimeSubscription({
  game,
  onGameUpdate,
  enablePolling = true,
  onPlayerUpdate,
}: UseRealtimeSubscriptionOptions) {
  // Debounce update calls to prevent excessive renders
  const updateTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateTimeRef = useRef<number>(0);
  const DEBOUNCE_MS_NORMAL = 500; // For player answers (less critical)
  const DEBOUNCE_MS_FAST = 100; // For game state changes and player joins (more critical)

  const debouncedUpdate = useCallback((isGameStateChange = false) => {
    const now = Date.now();
    const debounceMs = isGameStateChange ? DEBOUNCE_MS_FAST : DEBOUNCE_MS_NORMAL;
    const timeSinceLastUpdate = now - lastUpdateTimeRef.current;

    if (updateTimeoutRef.current) {
      clearTimeout(updateTimeoutRef.current);
    }

    if (timeSinceLastUpdate < debounceMs) {
      // Schedule update after debounce period
      updateTimeoutRef.current = setTimeout(() => {
        lastUpdateTimeRef.current = Date.now();
        onGameUpdate();
      }, debounceMs - timeSinceLastUpdate);
    } else {
      // Update immediately if enough time has passed
      lastUpdateTimeRef.current = now;
      onGameUpdate();
    }
  }, [onGameUpdate]);

  useEffect(() => {
    if (!game?.id) return;

    const supabase = getSupabaseClientForRealtime();

    // Get question IDs for client-side filtering
    // Note: Supabase Realtime doesn't support IN operator, so we filter client-side
    const questionIds = game.questions && game.questions.length > 0
      ? new Set(game.questions.map((q) => q.id))
      : new Set<string>();

    // Subscribe to changes in the games table for this specific game
    const channel = supabase
      .channel(`game-${game.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${game.id}`,
        },
        () => {
          // Game state changed (host actions) - use faster debounce for responsiveness
          debouncedUpdate(true);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'player_answers',
        },
        (payload) => {
          // New submissions only. Scoring updates would reload the whole game once per player.
          const questionId = (payload.new as { question_id?: string })?.question_id;
          if (questionId && (questionIds.size === 0 || questionIds.has(questionId))) {
            debouncedUpdate(false);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
          filter: `game_id=eq.${game.id}`,
        },
        (payload) => {
          // Players changed (joined/left) - treat as critical for instant feedback
          // If incremental update callback provided, use it for instant UI update
          if (onPlayerUpdate) {
            try {
              onPlayerUpdate(payload);
            } catch (error) {
              console.error("Error in incremental player update:", error);
              debouncedUpdate(true);
              return;
            }
          }
          // Score changes are applied above. A full reload is for joins, leaves,
          // and a username change. Score-only updates stay incremental.
          if (payload.eventType !== "UPDATE") {
            debouncedUpdate(true);
          } else {
            const next = payload.new as { id?: string; username?: string } | undefined;
            const current = game.players?.find((player) => player.id === next?.id);
            if (current && next?.username && current.username !== next.username) {
              debouncedUpdate(false);
            }
          }
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('Realtime subscription error, falling back to polling');
        }
      });

    return () => {
      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [game?.id, game?.questions, debouncedUpdate, onPlayerUpdate]);

  // Poll for updates as fallback (when there's an active question)
  // This ensures fill-in-the-blank and all answer types update automatically
  useEffect(() => {
    if (!game || !enablePolling) return;

    const hasActiveQuestion = game.currentQuestionIndex !== null && game.currentQuestionIndex !== undefined;
    const shouldPoll = hasActiveQuestion && !game.answersRevealed;

    if (shouldPoll) {
      // Poll every 5 seconds as fallback (reduced from 2.5s for 50% egress reduction)
      // Realtime handles most updates instantly; polling is just a safety net
      // This catches any answers that realtime might miss, including fill-in-the-blank
      const POLL_INTERVAL = 5000; // 5 seconds
      const interval = setInterval(() => {
        debouncedUpdate(false);
      }, POLL_INTERVAL);
      return () => clearInterval(interval);
    }
  }, [game, enablePolling, debouncedUpdate]);
}
