-- TriviYay current schema
-- Run this once in the Supabase SQL editor when creating a new project.
-- Existing projects should keep the incremental files in the repo root;
-- those were already applied and are not safe to re-run blindly (policies).
--
-- Assumption: wager-mode columns (game_type, wager_amounts, bonus_max_wager,
-- round_number, is_bonus, wager_slot, player_round, player_wager_slots) are
-- used by the app but were never checked in as their own migration. This
-- file matches what the app reads and writes today. Row Level Security is
-- enabled with open policies, same as production. Locking those policies
-- down is a separate change.

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  code TEXT UNIQUE NOT NULL,
  host_name TEXT NOT NULL,
  host_password TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  game_started BOOLEAN DEFAULT false,
  current_question_index INTEGER,
  answers_revealed BOOLEAN DEFAULT false,
  game_ended BOOLEAN DEFAULT false,
  question_start_time TIMESTAMPTZ,
  game_type TEXT DEFAULT 'traditional',
  wager_amounts INTEGER[],
  bonus_max_wager INTEGER
);

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  username TEXT NOT NULL,
  score INTEGER DEFAULT 0,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  text TEXT NOT NULL,
  choices TEXT[] NOT NULL,
  answer INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 10,
  multiplier INTEGER NOT NULL DEFAULT 1,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  question_order INTEGER DEFAULT 0,
  is_fill_in_blank BOOLEAN DEFAULT false,
  is_true_false BOOLEAN DEFAULT false,
  has_timer BOOLEAN DEFAULT false,
  timer_seconds INTEGER,
  fill_in_blank_answer TEXT,
  has_wager BOOLEAN DEFAULT false,
  max_wager INTEGER,
  round_number INTEGER,
  is_bonus BOOLEAN DEFAULT false,
  source TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_answers (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer_index INTEGER,
  text_answer TEXT,
  is_correct BOOLEAN,
  points_earned INTEGER DEFAULT 0,
  manually_scored BOOLEAN DEFAULT false,
  wager INTEGER,
  wager_slot INTEGER,
  player_round INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (player_id, question_id)
);

CREATE TABLE IF NOT EXISTS player_wager_slots (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  used_slots INTEGER[] NOT NULL DEFAULT '{}',
  UNIQUE (player_id, game_id, round_number)
);

CREATE INDEX IF NOT EXISTS idx_games_code ON games(code);
CREATE INDEX IF NOT EXISTS idx_players_game_id ON players(game_id);
CREATE INDEX IF NOT EXISTS idx_players_game_score ON players(game_id, score DESC);
CREATE INDEX IF NOT EXISTS idx_questions_game_id ON questions(game_id);
CREATE INDEX IF NOT EXISTS idx_questions_game_order ON questions(game_id, question_order ASC);
CREATE INDEX IF NOT EXISTS idx_player_answers_player_id ON player_answers(player_id);
CREATE INDEX IF NOT EXISTS idx_player_answers_question_id ON player_answers(question_id);
CREATE INDEX IF NOT EXISTS idx_player_answers_player_question ON player_answers(player_id, question_id);
CREATE INDEX IF NOT EXISTS idx_player_answers_question_created ON player_answers(question_id, created_at DESC);

ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_wager_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations on games" ON games FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on players" ON players FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on questions" ON questions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on player_answers" ON player_answers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on player_wager_slots" ON player_wager_slots FOR ALL USING (true) WITH CHECK (true);

-- The host and player clients subscribe to these three tables.
DO $$
DECLARE
  realtime_table text;
BEGIN
  FOREACH realtime_table IN ARRAY ARRAY['games', 'players', 'player_answers']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = realtime_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', realtime_table);
    END IF;
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  games,
  players,
  questions,
  player_answers,
  player_wager_slots
TO anon;
