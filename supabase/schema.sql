-- =============================================================================
-- HEARTH — Production PostgreSQL Schema for Supabase Free Tier
-- Safety-First, Zero-Nitro Chat, Voice/Video Signaling & E2EE DM Platform
-- Run this entire file inside Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_url text not null default '🔥',
  avatar_animated boolean not null default false,
  banner_style text not null default 'linear-gradient(125deg, #f97316, #ec4899, #6366f1)',
  banner_animated boolean not null default false,
  bio text not null default '',
  status text not null default 'online' check (status in ('online', 'idle', 'dnd', 'offline')),
  custom_status text,
  activity jsonb,
  accent_color text default '#6366f1',
  public_key_jwk jsonb,
  safety_prefs jsonb not null default '{"dmsFromMutualsOnly":true,"phishingShieldEnabled":true,"mediaSpoilerNonFriends":true,"mediaSpoilerNewAccountsDays":7,"friendIds":[]}'::jsonb,
  blocked_user_ids uuid[] not null default '{}',
  is_bot boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. SERVERS
create table if not exists public.servers (
  id text primary key default ('srv_' || encode(gen_random_bytes(6), 'hex')),
  name text not null,
  description text not null default '',
  icon_url text not null default '🔥',
  banner_style text not null default 'linear-gradient(125deg, #6366f1, #ec4899)',
  owner_id uuid not null references public.profiles(id) on delete cascade,
  raid_lockdown boolean not null default false,
  emojis jsonb not null default '[]'::jsonb,
  soundboard jsonb not null default '[]'::jsonb,
  bot_rules jsonb not null default '[]'::jsonb,
  banned_user_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 3. ROLES
create table if not exists public.roles (
  id text primary key default ('role_' || encode(gen_random_bytes(6), 'hex')),
  server_id text not null references public.servers(id) on delete cascade,
  name text not null,
  color text not null default '#818cf8',
  position int not null default 10,
  permissions text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 4. SERVER MEMBERS
create table if not exists public.server_members (
  server_id text not null references public.servers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_ids text[] not null default '{}',
  nickname text,
  timeout_until timestamptz,
  joined_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

-- 5. CHANNELS
create table if not exists public.channels (
  id text primary key default ('ch_' || encode(gen_random_bytes(6), 'hex')),
  server_id text not null references public.servers(id) on delete cascade,
  name text not null,
  type text not null check (type in ('text', 'voice', 'announcement', 'forum', 'stage')),
  category text not null default 'Community',
  topic text,
  slowmode_seconds int not null default 0,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- 6. MESSAGES
create table if not exists public.messages (
  id text primary key default ('msg_' || encode(gen_random_bytes(6), 'hex')),
  channel_id text not null references public.channels(id) on delete cascade,
  server_id text not null references public.servers(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  reply_to_id text references public.messages(id) on delete set null,
  thread_id text,
  is_thread boolean not null default false,
  poll jsonb,
  voice_note jsonb,
  sticker jsonb,
  expires_at timestamptz,
  pinned boolean not null default false,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. REACTIONS
create table if not exists public.reactions (
  id text primary key default ('rxn_' || encode(gen_random_bytes(6), 'hex')),
  message_id text not null,
  is_dm boolean not null default false,
  emoji text not null,
  emoji_image_url text,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (message_id, emoji, user_id)
);

-- 8. DM THREADS
create table if not exists public.dm_threads (
  id text primary key default ('dm_' || encode(gen_random_bytes(6), 'hex')),
  name text,
  participant_a uuid not null references public.profiles(id) on delete cascade,
  participant_b uuid not null references public.profiles(id) on delete cascade,
  participant_ids uuid[] not null default '{}',
  e2ee_enabled boolean not null default true,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 9. DM MESSAGES (Supports plaintext or Web Crypto AES-GCM E2EE ciphertext)
create table if not exists public.dm_messages (
  id text primary key default ('dmsg_' || encode(gen_random_bytes(6), 'hex')),
  thread_id text not null references public.dm_threads(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  reply_to_id text references public.dm_messages(id) on delete set null,
  poll jsonb,
  voice_note jsonb,
  sticker jsonb,
  expires_at timestamptz,
  pinned boolean not null default false,
  is_encrypted boolean not null default false,
  ciphertext text,
  iv text,
  sender_public_key_jwk jsonb,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);

-- 10. INVITES
create table if not exists public.invites (
  code text primary key,
  server_id text not null references public.servers(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  max_uses int,
  uses int not null default 0,
  expires_at timestamptz,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

-- 11. AUTOMOD RULES
create table if not exists public.automod_rules (
  server_id text primary key references public.servers(id) on delete cascade,
  enabled boolean not null default true,
  blocked_words text[] not null default '{}',
  blocked_regex text[] not null default '{}',
  block_invites boolean not null default false,
  rate_limit_max_messages int not null default 6,
  rate_limit_window_seconds int not null default 10,
  action text not null default 'block' check (action in ('block', 'flag')),
  updated_at timestamptz not null default now()
);

-- 12. AUDIT LOGS
create table if not exists public.audit_logs (
  id text primary key default ('aud_' || encode(gen_random_bytes(6), 'hex')),
  server_id text not null references public.servers(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid references public.profiles(id) on delete set null,
  action text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

-- 13. MOD REPORTS
create table if not exists public.reports (
  id text primary key default ('rep_' || encode(gen_random_bytes(6), 'hex')),
  server_id text not null references public.servers(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  message_id text,
  message_snippet text,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 14. THREADS
create table if not exists public.threads (
  id text primary key default ('thr_' || encode(gen_random_bytes(6), 'hex')),
  server_id text not null references public.servers(id) on delete cascade,
  channel_id text not null references public.channels(id) on delete cascade,
  parent_message_id text,
  name text not null,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  archived boolean not null default false,
  locked boolean not null default false,
  created_at timestamptz not null default now()
);

-- 15. FORUM POSTS
create table if not exists public.forum_posts (
  id text primary key default ('post_' || encode(gen_random_bytes(6), 'hex')),
  server_id text not null references public.servers(id) on delete cascade,
  channel_id text not null references public.channels(id) on delete cascade,
  title text not null,
  body text not null default '',
  author_id uuid not null references public.profiles(id) on delete cascade,
  tags text[] not null default '{}',
  upvote_user_ids uuid[] not null default '{}',
  pinned boolean not null default false,
  locked boolean not null default false,
  thread_id text not null references public.threads(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 16. SCHEDULED EVENTS
create table if not exists public.scheduled_events (
  id text primary key default ('evt_' || encode(gen_random_bytes(6), 'hex')),
  server_id text not null references public.servers(id) on delete cascade,
  title text not null,
  description text not null default '',
  channel_id text,
  location_text text,
  starts_at timestamptz not null,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  interested_user_ids uuid[] not null default '{}',
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended')),
  created_at timestamptz not null default now()
);

-- 17. SHARED CHANNEL NOTE PADS (Beyond-Discord)
create table if not exists public.channel_pads (
  channel_id text primary key references public.channels(id) on delete cascade,
  content text not null default '',
  language text not null default 'markdown',
  updated_by text,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- INDEXES
-- =============================================================================
create index if not exists idx_channels_server on public.channels(server_id, position);
create index if not exists idx_messages_channel on public.messages(channel_id, created_at);
create index if not exists idx_dm_messages_thread on public.dm_messages(thread_id, created_at);
create index if not exists idx_reactions_msg on public.reactions(message_id);
create index if not exists idx_audit_server on public.audit_logs(server_id, created_at desc);
create index if not exists idx_reports_server on public.reports(server_id, status, created_at desc);

-- =============================================================================
-- SECURITY DEFINER HELPERS (Avoids RLS Recursion)
-- =============================================================================
create or replace function public.is_server_member(p_server_id text, p_user_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.server_members
    where server_id = p_server_id and user_id = p_user_id
  );
$$;

create or replace function public.has_server_permission(p_server_id text, p_user_id uuid, p_perm text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.servers s
    where s.id = p_server_id and s.owner_id = p_user_id
  )
  or exists (
    select 1
    from public.server_members sm
    join public.roles r on r.server_id = sm.server_id and r.id = any(sm.role_ids)
    where sm.server_id = p_server_id
      and sm.user_id = p_user_id
      and ('admin' = any(r.permissions) or p_perm = any(r.permissions))
  );
$$;

-- Auto-create profile row when a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.servers enable row level security;
alter table public.roles enable row level security;
alter table public.server_members enable row level security;
alter table public.channels enable row level security;
alter table public.messages enable row level security;
alter table public.reactions enable row level security;
alter table public.dm_threads enable row level security;
alter table public.dm_messages enable row level security;
alter table public.invites enable row level security;
alter table public.automod_rules enable row level security;
alter table public.audit_logs enable row level security;
alter table public.reports enable row level security;
alter table public.threads enable row level security;
alter table public.forum_posts enable row level security;
alter table public.scheduled_events enable row level security;
alter table public.channel_pads enable row level security;

-- PROFILES
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

-- SERVERS
create policy "servers_select_member_or_owner" on public.servers
  for select to authenticated
  using (owner_id = auth.uid() or public.is_server_member(id, auth.uid()));
create policy "servers_insert_authenticated" on public.servers
  for insert to authenticated with check (owner_id = auth.uid());
create policy "servers_update_admin" on public.servers
  for update to authenticated
  using (public.has_server_permission(id, auth.uid(), 'moderate_members'));
create policy "servers_delete_owner" on public.servers
  for delete to authenticated using (owner_id = auth.uid());

-- SERVER MEMBERS
create policy "members_select_same_server" on public.server_members
  for select to authenticated using (public.is_server_member(server_id, auth.uid()));
create policy "members_insert_self_not_banned" on public.server_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not exists (
      select 1 from public.servers s
      where s.id = server_id and auth.uid() = any(s.banned_user_ids)
    )
  );
create policy "members_update_mod" on public.server_members
  for update to authenticated
  using (
    public.has_server_permission(server_id, auth.uid(), 'moderate_members')
    or public.has_server_permission(server_id, auth.uid(), 'manage_roles')
  );
create policy "members_delete_self_or_mod" on public.server_members
  for delete to authenticated
  using (user_id = auth.uid() or public.has_server_permission(server_id, auth.uid(), 'moderate_members'));

-- ROLES
create policy "roles_select_member" on public.roles
  for select to authenticated using (public.is_server_member(server_id, auth.uid()));
create policy "roles_manage" on public.roles
  for all to authenticated
  using (public.has_server_permission(server_id, auth.uid(), 'manage_roles'))
  with check (public.has_server_permission(server_id, auth.uid(), 'manage_roles'));

-- CHANNELS
create policy "channels_select_member" on public.channels
  for select to authenticated using (public.is_server_member(server_id, auth.uid()));
create policy "channels_manage" on public.channels
  for all to authenticated
  using (public.has_server_permission(server_id, auth.uid(), 'manage_channels'))
  with check (public.has_server_permission(server_id, auth.uid(), 'manage_channels'));

-- MESSAGES
create policy "messages_select_member" on public.messages
  for select to authenticated using (public.is_server_member(server_id, auth.uid()));
create policy "messages_insert_member_not_timed_out" on public.messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_server_member(server_id, auth.uid())
    and not exists (
      select 1 from public.server_members sm
      where sm.server_id = server_id
        and sm.user_id = auth.uid()
        and sm.timeout_until is not null
        and sm.timeout_until > now()
    )
  );
create policy "messages_update_author_or_mod" on public.messages
  for update to authenticated
  using (author_id = auth.uid() or public.has_server_permission(server_id, auth.uid(), 'manage_messages'));
create policy "messages_delete_author_or_mod" on public.messages
  for delete to authenticated
  using (author_id = auth.uid() or public.has_server_permission(server_id, auth.uid(), 'manage_messages'));

-- REACTIONS
create policy "reactions_select_authenticated" on public.reactions
  for select to authenticated using (true);
create policy "reactions_insert_own" on public.reactions
  for insert to authenticated with check (user_id = auth.uid());
create policy "reactions_delete_own" on public.reactions
  for delete to authenticated using (user_id = auth.uid());

-- DM THREADS
create policy "dm_threads_participant_only" on public.dm_threads
  for all to authenticated
  using (auth.uid() = participant_a or auth.uid() = participant_b)
  with check (auth.uid() = participant_a or auth.uid() = participant_b);

-- DM MESSAGES
create policy "dm_messages_participant_select" on public.dm_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.dm_threads t
      where t.id = thread_id and (t.participant_a = auth.uid() or t.participant_b = auth.uid())
    )
  );
create policy "dm_messages_participant_insert" on public.dm_messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.dm_threads t
      where t.id = thread_id and (t.participant_a = auth.uid() or t.participant_b = auth.uid())
    )
  );
create policy "dm_messages_author_update_delete" on public.dm_messages
  for update to authenticated using (author_id = auth.uid());
create policy "dm_messages_author_delete" on public.dm_messages
  for delete to authenticated using (author_id = auth.uid());

-- INVITES
create policy "invites_select_authenticated" on public.invites
  for select to authenticated using (true);
create policy "invites_manage" on public.invites
  for insert to authenticated
  with check (creator_id = auth.uid() and public.has_server_permission(server_id, auth.uid(), 'create_invites'));
create policy "invites_update_use_or_revoke" on public.invites
  for update to authenticated using (true);

-- AUTOMOD RULES
create policy "automod_select_member" on public.automod_rules
  for select to authenticated using (public.is_server_member(server_id, auth.uid()));
create policy "automod_manage_mod" on public.automod_rules
  for all to authenticated
  using (public.has_server_permission(server_id, auth.uid(), 'moderate_members'))
  with check (public.has_server_permission(server_id, auth.uid(), 'moderate_members'));

-- AUDIT LOGS (Transparent to members, insertable by members/mods)
create policy "audit_select_member" on public.audit_logs
  for select to authenticated using (public.is_server_member(server_id, auth.uid()));
create policy "audit_insert_actor" on public.audit_logs
  for insert to authenticated
  with check (actor_id = auth.uid() and public.is_server_member(server_id, auth.uid()));

-- REPORTS
create policy "reports_select_mod_or_reporter" on public.reports
  for select to authenticated
  using (
    reporter_id = auth.uid()
    or public.has_server_permission(server_id, auth.uid(), 'moderate_members')
  );
create policy "reports_insert_member" on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_server_member(server_id, auth.uid()));
create policy "reports_update_mod" on public.reports
  for update to authenticated
  using (public.has_server_permission(server_id, auth.uid(), 'moderate_members'));

-- THREADS, FORUM POSTS, SCHEDULED EVENTS, SHARED PADS
create policy "threads_member_all" on public.threads
  for all to authenticated
  using (public.is_server_member(server_id, auth.uid()))
  with check (public.is_server_member(server_id, auth.uid()));

create policy "forum_posts_member_all" on public.forum_posts
  for all to authenticated
  using (public.is_server_member(server_id, auth.uid()))
  with check (public.is_server_member(server_id, auth.uid()));

create policy "events_member_all" on public.scheduled_events
  for all to authenticated
  using (public.is_server_member(server_id, auth.uid()))
  with check (public.is_server_member(server_id, auth.uid()));

create policy "pads_authenticated_all" on public.channel_pads
  for all to authenticated
  using (true)
  with check (true);

-- =============================================================================
-- ENABLE SUPABASE REALTIME PUBLICATION
-- =============================================================================
do $$
begin
  alter publication supabase_realtime add table
    public.profiles,
    public.servers,
    public.server_members,
    public.roles,
    public.channels,
    public.messages,
    public.reactions,
    public.dm_threads,
    public.dm_messages,
    public.invites,
    public.automod_rules,
    public.audit_logs,
    public.reports,
    public.threads,
    public.forum_posts,
    public.scheduled_events,
    public.channel_pads;
exception
  when duplicate_object then null;
end $$;
