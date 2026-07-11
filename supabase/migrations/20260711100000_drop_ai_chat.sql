-- Remove the AI Chat feature: drop its persistence tables, trigger, function, and policies.
--
-- The feature has been removed from the app (src/pages/AIChat.tsx, the `ask-gemini` Edge
-- Function, src/services/gemini.ts, and the /equran-vector RAG proxy). These tables — created
-- by 20260629090000_create_chat_tables.sql — are now orphaned.
--
-- DESTRUCTIVE: this permanently deletes all stored chat sessions and messages.

-- Drop the touch trigger before its table (CASCADE would remove it too, but be explicit).
drop trigger if exists on_chat_message_insert on public.chat_messages;

-- RLS policies on these tables are dropped automatically together with the tables.
-- chat_messages first (it FKs chat_sessions); CASCADE covers any remaining dependencies.
drop table if exists public.chat_messages cascade;
drop table if exists public.chat_sessions cascade;

-- The updated_at helper is no longer referenced by anything.
drop function if exists public.touch_chat_session_updated_at();
