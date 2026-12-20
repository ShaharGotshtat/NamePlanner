-- NamePlanner v1 schema. The server keeps no user data: only names, the spend counter,
-- QA results, feedback reports waiting for the daily email and anonymous usage events.

create table if not exists names (
  id            integer primary key,
  name_he       text not null unique,
  niqqud        text not null,
  translit      text[] not null,
  sex_ratio     real not null check (sex_ratio between 0 and 1), -- share of boys
  meaning_he    text not null,
  origin        text not null,
  origin_he     text,
  biblical_ref  text,
  biblical_ref_of text,
  variants      text[] not null default '{}',
  form_of       text[] not null default '{}',
  tags          jsonb not null,
  features      jsonb not null default '{}'::jsonb,
  stats         jsonb not null -- [{year, count, rank}] from CBS
);

-- Columns added after the first release, for databases created before them.
alter table names add column if not exists origin_he text;
alter table names add column if not exists variants text[] not null default '{}';
alter table names add column if not exists form_of text[] not null default '{}';
alter table names add column if not exists biblical_ref_of text;
-- Style scores (era, reach, religious; 1 to 5), from data/name-style.tsv. Null until loaded.
alter table names add column if not exists style_axes jsonb;
-- Place among boys and among girls in the last few CBS years together: {from, to, boy, girl}. Null in old rows.
alter table names add column if not exists recent_ranks jsonb;
-- False for a name kept for search and name pages but not proposed in the game.
alter table names add column if not exists name_in_game boolean not null default true;

create table if not exists daily_spend (
  date        date primary key,
  usd_spent   numeric(10, 4) not null default 0,
  alert_sent  boolean not null default false
);

-- Model spend per budget month (YYYY-MM, Israel time) and model family (sonnet, haiku). Each family has its own
-- monthly budget; daily_spend above keeps the day totals for the dashboard.
create table if not exists model_spend (
  month       text not null,
  model       text not null,
  usd_spent   numeric(10, 4) not null default 0,
  alert_level smallint not null default 0,  -- highest owner email sent: 0, 90 (90% used) or 100 (spent)
  primary key (month, model)
);
alter table model_spend add column if not exists alert_level smallint not null default 0;

create table if not exists app_settings (
  key    text primary key,
  value  text not null
);

create table if not exists qa_checks (
  id           bigserial primary key,
  name_id      integer not null references names (id),
  verdict      text not null check (verdict in ('pass', 'fix', 'block')),
  issue_types  text[] not null default '{}',
  created_at   timestamptz not null default now()
);

create table if not exists reports (
  id          bigserial primary key,
  type        text not null check (type in ('error', 'suggestion', 'other')),
  message     text not null check (char_length(message) <= 1000),
  context     jsonb not null,
  created_at  timestamptz not null default now()
);

-- Anonymous usage events for the dashboard. daily is a random id made on the device and replaced every day (unique
-- users per day); run is a random id for one search. props hold counts and choice ids only, except no_vote events
-- (since 2026-12-20): the rejected name with its one-tap reason or the note typed on it.
create table if not exists events (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  daily       uuid not null,
  run         uuid not null,
  name        text not null,
  props       jsonb not null default '{}'::jsonb
);
create index if not exists events_at on events (at);

-- Supabase exposes the public schema through its REST API with a key that browsers can see.
-- The app connects to Postgres directly as the table owner, so RLS with no policies blocks the API without affecting the app.
alter table names enable row level security;
alter table daily_spend enable row level security;
alter table model_spend enable row level security;
alter table app_settings enable row level security;
alter table qa_checks enable row level security;
alter table reports enable row level security;
alter table events enable row level security;
