-- Universo Gryphon · estrutura de 23/12/2026 · somente em uma instalação vazia.
begin;
set local search_path=public,pg_catalog;
create schema private;
create schema if not exists ug_dispatch;
revoke all on schema ug_dispatch from public, anon, authenticated, service_role;

create table private.ug_backup_health (
  singleton boolean primary key default true check (singleton),
  started timestamptz not null default now(), saved_at timestamptz, warning boolean not null default false,
  review jsonb not null default '{}'::jsonb
);
alter table private.ug_backup_health enable row level security;
revoke all on private.ug_backup_health from public, anon, authenticated, service_role;
grant select on private.ug_backup_health to service_role;
insert into private.ug_backup_health default values;

create table private.contact_quota (
  bucket text not null,
  expires_at timestamp with time zone not null,
  hits smallint not null
);

create table private.cp_delivery (
  ticket uuid default gen_random_uuid() not null,
  mode text not null,
  created_at timestamp with time zone default now(),
  used_at timestamp with time zone,
  result text,
  request_id bigint
);

create table private.cp_health (
  singleton boolean default true not null,
  heartbeat timestamp with time zone default now(),
  problem text,
  first_seen timestamp with time zone,
  sent_at timestamp with time zone,
  instagram_request bigint,
  instagram_at timestamp with time zone,
  instagram_error boolean default false
);

create table private.cp_sync_ticket (
  ticket uuid not null,
  expires timestamp with time zone not null
);

create table private.ug_detail (
  day date not null,
  metric text not null,
  bucket text not null,
  hits bigint not null
);

create table private.ug_last_command (
  kind text not null,
  started timestamp with time zone not null
);

create table private.ug_letter_health (
  singleton boolean default true not null,
  ready boolean,
  checked_at timestamp with time zone,
  retry_at timestamp with time zone,
  lease uuid,
  failed boolean default false not null
);

create table private.ug_letter_history (
  week date,
  version uuid not null,
  saved timestamp with time zone default now() not null,
  subject text not null,
  body text not null,
  layout jsonb
);

create table private.ug_letter_issues (
  week date not null,
  version uuid default gen_random_uuid() not null,
  subject text not null,
  body text not null,
  approved timestamp with time zone,
  audience integer,
  layout jsonb,
  sent_count integer default 0 not null
);

create table private.ug_letter_members (
  id uuid default gen_random_uuid() not null,
  subscriber_ref text not null,
  token uuid default gen_random_uuid(),
  cancel_key uuid default gen_random_uuid() not null,
  requested timestamp with time zone default now() not null,
  confirmed timestamp with time zone,
  contact_id bigint
);

create table private.ug_letter_receipts (
  week date not null,
  member uuid not null,
  state text default 'reserved'::text not null
);

create table private.ug_letter_sender (
  singleton boolean not null,
  email text not null,
  authenticated boolean default false not null
);

create table private.ug_letter_usage (
  stamp timestamp with time zone default now() not null,
  network text,
  quantity integer not null
);

create table private.ug_extra_counts (
  day date not null,
  item uuid not null,
  source text not null,
  channel text not null,
  campaign text not null,
  views bigint not null default 0,
  readings bigint not null default 0,
  arrivals bigint not null default 0,
  primary key(day,item,source,channel,campaign)
);
alter table private.ug_extra_counts enable row level security;
revoke all on table private.ug_extra_counts from public, anon, authenticated, service_role;

create table private.ug_paths (
  day date not null,
  essay text not null,
  channel text not null,
  visits integer default 0,
  readings integer default 0,
  posts integer default 0
);

create table private.ug_scan_batch (
  id bigint generated always as identity not null,
  started timestamp with time zone,
  origin text not null,
  term text not null,
  medium text not null,
  ref text,
  request bigint,
  sent timestamp with time zone,
  tries integer default 0 not null
);

create table private.ug_scan_calibration (
  id uuid,
  origin text,
  imdb text,
  candidate jsonb,
  relation text,
  target text,
  state text,
  modality text,
  automatic boolean,
  found_at timestamp with time zone
);

create table private.ug_share_counts (
  day date not null,
  method text not null,
  category text not null,
  label text not null,
  hits bigint default 1 not null
);

create table private.ug_substack_daily (
  day date not null,
  essay text not null,
  placement text not null,
  source text not null,
  post bigint default 0 not null,
  subscribe bigint default 0 not null,
  readings bigint default 0 not null,
  paired bigint default 0 not null
);

create table private.ug_traffic (
  day date not null,
  metric text not null,
  bucket text not null,
  hits bigint not null
);

create table private.ug_wa_counts (
  day date not null,
  code text not null,
  category text not null,
  label text not null,
  hits bigint default 1 not null
);

create table private.ug_wa_groups (
  code text default "left"(replace((gen_random_uuid())::text, '-'::text, ''::text), 12) not null,
  name text not null,
  active boolean default true not null
);

create table public.contributions (
  id uuid default gen_random_uuid() not null,
  author uuid default auth.uid() not null,
  entry text not null,
  target text not null,
  title text not null,
  kind text not null,
  alias text default 'Anônimo'::text not null,
  message text not null,
  score smallint,
  link text default ''::text not null,
  cover text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  approved_at timestamp with time zone
);

create table public.cp_articles (
  id text not null,
  status text default 'draft'::text not null,
  content jsonb not null,
  published_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null,
  revision integer default 1 not null
);

create table public.cp_comments (
  id uuid default gen_random_uuid() not null,
  article text not null,
  author uuid default auth.uid() not null,
  alias text default 'Anônimo'::text not null,
  message text not null,
  created_at timestamp with time zone default now() not null,
  approved boolean default false not null,
  reply text
);

create table public.cp_desk (
  id text not null,
  revision integer default 1 not null,
  base integer not null,
  content jsonb not null,
  status text not null,
  changed_at timestamp with time zone default now() not null,
  synced_at timestamp with time zone,
  synced_revision integer,
  substack_id bigint,
  conflict jsonb,
  resolved text
);

create table public.cp_history (
  id text not null,
  revision integer not null,
  content jsonb not null,
  status text not null,
  changed_at timestamp with time zone not null
);

create table public.cp_images (
  article text not null,
  "position" smallint not null,
  jpeg text not null
);

create table public.game_cards (
  id uuid not null,
  data jsonb not null,
  updated_at timestamp with time zone not null
);

create table public.games (
  owner_id uuid not null,
  id uuid not null,
  data jsonb not null,
  updated_at timestamp with time zone default now() not null
);

create table public.library_owner (
  singleton boolean default true not null,
  owner_id uuid not null
);

create table public.picks (
  id uuid default gen_random_uuid() not null,
  work_id text not null,
  quote text not null,
  picked_at timestamp with time zone default now() not null
);

create table public.pinned_news (
  url text not null,
  title text not null,
  source text not null,
  image text,
  summary text,
  date timestamp with time zone not null,
  pinned_at timestamp with time zone default now() not null,
  display_order smallint,
  annotation jsonb
);

create table public.ug_channels (
  channel text not null,
  name text not null,
  area text not null,
  topic text default ''::text not null,
  state text default 'watch'::text not null,
  priority smallint default 1 not null,
  shorts boolean default true not null,
  lives boolean default true not null,
  language text default 'pt'::text not null,
  priority_videos text[] default '{}'::text[] not null
);

create table public.ug_checks (
  id bigint generated always as identity not null,
  at timestamp with time zone default now() not null,
  items jsonb not null,
  notified text[] default '{}'::text[] not null
);

create table public.ug_connections (
  id uuid default gen_random_uuid() not null,
  origin text not null,
  imdb text,
  candidate jsonb not null,
  relation text not null,
  target text,
  state text default 'pending'::text not null,
  modality text default 'dialogo'::text not null,
  automatic boolean default false not null,
  found_at timestamp with time zone default now() not null
);

create table public.ug_divulgacao (
  id text not null,
  content jsonb not null,
  status text default 'draft'::text not null,
  revision integer default 1 not null,
  updated_at timestamp with time zone default now() not null,
  approved_at timestamp with time zone
);

create table public.ug_editorial_links (
  url text not null,
  title text not null,
  source text not null,
  area text not null,
  image text,
  video boolean not null,
  date timestamp with time zone default now() not null,
  slot smallint,
  featured_at timestamp with time zone,
  annotation jsonb,
  image_frame jsonb,
  archive_video boolean default false not null
);

create table public.ug_envios (
  archive jsonb,
  post text not null,
  revision integer not null,
  state text not null,
  due timestamp with time zone not null,
  updated timestamp with time zone default now() not null,
  result text,
  link text,
  media_id text,
  container text,
  files text[] default '{}'::text[] not null,
  collaboration text default 'solo'::text not null,
  manual boolean default false not null
);

create table public.ug_extra (
  id uuid default gen_random_uuid() not null,
  title text not null,
  body text default ''::text not null,
  jpeg text,
  alt text default ''::text not null,
  revision integer default 1 not null,
  updated_at timestamp with time zone default now() not null,
  published_at timestamp with time zone,
  featured boolean default false not null
);

create table public.ug_hidden_video (
  work text not null,
  video text not null
);

create table public.ug_ig_access (
  profile text not null,
  expires_at timestamp with time zone,
  estimated boolean default true not null,
  credential_id text,
  checked_at timestamp with time zone,
  status text default 'pending'::text not null,
  last_notice text,
  locked_until timestamp with time zone default '1970-01-01 00:00:00+00'::timestamp with time zone not null,
  sealed text,
  rotation text,
  attempted_at timestamp with time zone,
  renewed_at timestamp with time zone
);

create table public.ug_kit_email (
  post text not null,
  revision integer not null,
  requested timestamp with time zone default now() not null,
  accepted timestamp with time zone
);

create table public.ug_link_hits (
  slug text not null,
  day date default ((now() AT TIME ZONE 'America/Sao_Paulo'::text))::date not null,
  source text not null,
  hits bigint default 1 not null
);

create table public.ug_link_service (
  id boolean default true not null,
  ready boolean default false not null,
  checked timestamp with time zone,
  started timestamp with time zone default now() not null,
  first_ok timestamp with time zone
);

create table public.ug_links (
  slug text not null,
  title text not null,
  target text not null,
  kind text default 'permanent'::text not null,
  active boolean default true not null,
  expires timestamp with time zone,
  created timestamp with time zone default now() not null,
  updated timestamp with time zone default now() not null,
  origin text,
  custom boolean default false not null
);

create table public.ug_market_links (
  id uuid default gen_random_uuid() not null,
  key text not null,
  label text not null,
  url text not null
);

create table public.ug_mira (
  id integer not null,
  escolhas jsonb default '[]'::jsonb not null,
  dismissed text[] default '{}'::text[] not null,
  extras jsonb default '{}'::jsonb not null
);

create table public.ug_news_sources (
  name text not null,
  language text not null,
  priority smallint not null
);

create table public.ug_preview_cards (
  generated_route text,
  generated_volumes jsonb,
  code text not null,
  alias text,
  heading text,
  summary text,
  picture text,
  covers text[],
  updated timestamp with time zone default now() not null
);

create table public.ug_price_runs (
  id boolean default true not null,
  started timestamp with time zone,
  finished timestamp with time zone,
  result jsonb
);

create table public.ug_prices (
  id text not null,
  work text not null,
  item jsonb not null,
  checked timestamp with time zone default now() not null
);

create table public.ug_rank_versions (
  post text not null,
  revision integer not null,
  content jsonb not null,
  saved_at timestamp with time zone default now() not null
);

create table public.ug_scans (
  started timestamp with time zone default now() not null,
  finished timestamp with time zone,
  scanned integer not null,
  grouped integer not null,
  counts jsonb not null,
  added integer default 0 not null,
  searches integer default 0 not null,
  processed integer default 0 not null,
  errors integer default 0 not null,
  updated timestamp with time zone default now() not null,
  notice text default 'waiting'::text not null,
  notice_at timestamp with time zone,
  attempts integer default 0 not null,
  unlisted integer default 0 not null
);

create table public.ug_story_captions (
  post text not null,
  caption text not null
);

create table public.ug_story_email (
  post text not null,
  revision integer not null,
  requested timestamp with time zone default now() not null,
  accepted timestamp with time zone
);

create table public.ug_watch (
  key text not null,
  title text not null,
  platform text default ''::text not null,
  target integer,
  condition text default 'Novo'::text not null,
  notified_at timestamp with time zone,
  created_at timestamp with time zone default now()
);

create table public.works (
  id text default (gen_random_uuid())::text not null,
  kind text not null,
  title text not null,
  creator text default ''::text not null,
  cover text default ''::text not null,
  link text default ''::text not null,
  editions text[] default '{}'::text[] not null,
  rating smallint,
  description text default ''::text not null,
  published boolean default false not null,
  collected boolean default true not null,
  genres text[] default '{}'::text[] not null,
  reference_cover text default ''::text not null,
  recommended boolean default false not null,
  watched boolean default false not null,
  watch_status text,
  personal_note text default ''::text not null,
  external_score numeric(4,2),
  score_url text,
  score_date date,
  services text[] default '{}'::text[] not null,
  watch_url text,
  services_date date,
  personal_mark jsonb
);

create table ug_dispatch.cards_queue (
  id boolean default true not null,
  changed timestamp with time zone default now()
);

create table ug_dispatch.preview_queue (
  id boolean default true not null,
  changed timestamp with time zone default now()
);
alter table private.contact_quota add constraint contact_quota_pkey PRIMARY KEY (bucket);
alter table private.cp_delivery add constraint cp_delivery_pkey PRIMARY KEY (ticket);
alter table private.cp_health add constraint cp_health_pkey PRIMARY KEY (singleton);
alter table private.cp_health add constraint cp_health_singleton_check CHECK (singleton);
alter table private.cp_sync_ticket add constraint cp_sync_ticket_pkey PRIMARY KEY (ticket);
alter table private.ug_detail add constraint ug_detail_bucket_check CHECK (((length(bucket) >= 1) AND (length(bucket) <= 100)));
alter table private.ug_detail add constraint ug_detail_hits_check CHECK ((hits > 0));
alter table private.ug_detail add constraint ug_detail_metric_check CHECK ((metric = ANY (ARRAY['hour'::text, 'placement'::text, 'article'::text, 'game'::text, 'album'::text, 'book'::text, 'board'::text, 'indie'::text, 'language'::text, 'reading'::text, 'receive'::text])));
alter table private.ug_detail add constraint ug_detail_pkey PRIMARY KEY (day, metric, bucket);
alter table private.ug_last_command add constraint ug_last_command_pkey PRIMARY KEY (kind);
alter table private.ug_letter_health add constraint ug_letter_health_pkey PRIMARY KEY (singleton);
alter table private.ug_letter_health add constraint ug_letter_health_singleton_check CHECK (singleton);
alter table private.ug_letter_history add constraint ug_letter_history_pkey PRIMARY KEY (version);
alter table private.ug_letter_issues add constraint ug_letter_issues_body_check CHECK (((length(body) >= 1) AND (length(body) <= 16000)));
alter table private.ug_letter_issues add constraint ug_letter_issues_pkey PRIMARY KEY (week);
alter table private.ug_letter_issues add constraint ug_letter_issues_subject_check CHECK ((((length(subject) >= 1) AND (length(subject) <= 150)) AND (subject !~ '[[:cntrl:]]'::text)));
alter table private.ug_letter_members add constraint ug_letter_members_cancel_key_key UNIQUE (cancel_key);
alter table private.ug_letter_members add constraint ug_letter_members_contact_id_check CHECK ((contact_id > 0));
alter table private.ug_letter_members add constraint ug_letter_members_contact_id_key UNIQUE (contact_id);
alter table private.ug_letter_members add constraint ug_letter_members_email_check CHECK ((length(subscriber_ref) <= 254));
alter table private.ug_letter_members add constraint ug_letter_members_email_key UNIQUE (subscriber_ref);
alter table private.ug_letter_members add constraint ug_letter_members_pkey PRIMARY KEY (id);
alter table private.ug_letter_members add constraint ug_letter_members_token_key UNIQUE (token);
alter table private.ug_letter_members add constraint ug_letter_ref_only CHECK (((subscriber_ref ~ '^[0-9a-f]{64}$'::text) AND ((confirmed IS NULL) OR (contact_id IS NOT NULL))));
alter table private.ug_letter_receipts add constraint ug_letter_receipts_pkey PRIMARY KEY (week, member);
alter table private.ug_letter_receipts add constraint ug_letter_receipts_state_check CHECK ((state = ANY (ARRAY['reserved'::text, 'started'::text, 'accepted'::text, 'unknown'::text, 'skipped'::text])));
alter table private.ug_letter_sender add constraint ug_letter_sender_pkey PRIMARY KEY (singleton);
alter table private.ug_letter_sender add constraint ug_letter_sender_singleton_check CHECK (singleton);
alter table private.ug_letter_usage add constraint ug_letter_usage_quantity_check CHECK (((quantity >= 1) AND (quantity <= 240)));
alter table private.ug_paths add constraint ug_paths_pkey PRIMARY KEY (day, essay, channel);
alter table private.ug_scan_batch add constraint ug_scan_batch_pkey PRIMARY KEY (id);
alter table private.ug_share_counts add constraint ug_share_counts_category_check CHECK ((category = ANY (ARRAY['page'::text, 'work'::text, 'article'::text, 'extra'::text, 'pick'::text, 'news'::text, 'video'::text, 'release'::text, 'offer'::text])));
alter table private.ug_share_counts add constraint ug_share_counts_label_check CHECK (((length(label) >= 1) AND (length(label) <= 150)));
alter table private.ug_share_counts add constraint ug_share_counts_method_check CHECK ((method = ANY (ARRAY['native'::text, 'copy'::text, 'whatsapp'::text, 'visit'::text, 'owner'::text, 'owner_wa'::text])));
alter table private.ug_share_counts add constraint ug_share_counts_pkey PRIMARY KEY (day, method, category, label);
alter table private.ug_substack_daily add constraint ug_substack_daily_pkey PRIMARY KEY (day, essay, placement, source);
alter table private.ug_substack_daily add constraint ug_substack_daily_placement_check CHECK ((placement = ANY (ARRAY['ensaio'::text, 'inicio'::text, 'sobre'::text, 'contraponto'::text])));
alter table private.ug_substack_daily add constraint ug_substack_daily_source_check CHECK ((source = ANY (ARRAY['instagram'::text, 'whatsapp'::text, 'facebook'::text, 'youtube'::text, 'substack'::text, 'google'::text, 'busca'::text, 'no-dawn'::text, 'direto'::text, 'outros'::text, 'app'::text])));
alter table private.ug_traffic add constraint ug_traffic_bucket_check CHECK (((length(bucket) >= 1) AND (length(bucket) <= 24)));
alter table private.ug_traffic add constraint ug_traffic_hits_check CHECK ((hits > 0));
alter table private.ug_traffic add constraint ug_traffic_metric_check CHECK ((metric = ANY (ARRAY['page'::text, 'origin'::text, 'country'::text])));
alter table private.ug_traffic add constraint ug_traffic_pkey PRIMARY KEY (day, metric, bucket);
alter table private.ug_wa_counts add constraint ug_wa_counts_pkey PRIMARY KEY (day, code, category, label);
alter table private.ug_wa_groups add constraint ug_wa_groups_code_check CHECK ((code ~ '^[0-9a-f]{12}$'::text));
alter table private.ug_wa_groups add constraint ug_wa_groups_name_check CHECK ((((length(name) >= 1) AND (length(name) <= 60)) AND (name !~ '[[:cntrl:]]'::text)));
alter table private.ug_wa_groups add constraint ug_wa_groups_pkey PRIMARY KEY (code);
alter table public.contributions add constraint contributions_alias_check CHECK ((((length(TRIM(BOTH FROM alias)) >= 1) AND (length(TRIM(BOTH FROM alias)) <= 36)) AND (POSITION(('@'::text) IN (alias)) = 0)));
alter table public.contributions add constraint contributions_check CHECK ((((entry = 'review'::text) AND (score IS NOT NULL)) OR ((entry = 'suggestion'::text) AND (score IS NULL) AND ((length(TRIM(BOTH FROM message)) >= 8) AND (length(TRIM(BOTH FROM message)) <= 240)))));
alter table public.contributions add constraint contributions_entry_check CHECK ((entry = ANY (ARRAY['review'::text, 'suggestion'::text])));
alter table public.contributions add constraint contributions_kind_check CHECK ((kind = ANY (ARRAY['LP'::text, 'Livro'::text, 'Board game'::text, 'HQ'::text, 'Mangá'::text, 'Indie'::text, 'Anime'::text, 'Filme'::text, 'Série'::text, 'RPG de mesa'::text, 'Música'::text, 'Game'::text])));
alter table public.contributions add constraint contributions_link_check CHECK (((link = ''::text) OR ((length(link) <= 800) AND (link ~ '^https://[^[:space:]]+$'::text))));
alter table public.contributions add constraint contributions_message_check CHECK (((length(TRIM(BOTH FROM message)) >= 1) AND (length(TRIM(BOTH FROM message)) <= 800)));
alter table public.contributions add constraint contributions_pkey PRIMARY KEY (id);
alter table public.contributions add constraint contributions_score_check CHECK (((score >= 1) AND (score <= 5)));
alter table public.contributions add constraint contributions_target_check CHECK (((length(TRIM(BOTH FROM target)) >= 1) AND (length(TRIM(BOTH FROM target)) <= 300)));
alter table public.contributions add constraint contributions_title_check CHECK (((length(TRIM(BOTH FROM title)) >= 1) AND (length(TRIM(BOTH FROM title)) <= 240)));
alter table public.cp_articles add constraint cp_articles_content_check CHECK (((jsonb_typeof(content) = 'object'::text) AND ((length(TRIM(BOTH FROM COALESCE((content ->> 'title'::text), ''::text))) >= 1) AND (length(TRIM(BOTH FROM COALESCE((content ->> 'title'::text), ''::text))) <= 300))));
alter table public.cp_articles add constraint cp_articles_id_check CHECK ((id ~ '^[A-Za-z0-9_-]{1,80}$'::text));
alter table public.cp_articles add constraint cp_articles_pkey PRIMARY KEY (id);
alter table public.cp_articles add constraint cp_articles_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'review'::text, 'published'::text, 'archived'::text])));
alter table public.cp_comments add constraint cp_comments_alias_check CHECK ((((length(TRIM(BOTH FROM alias)) >= 1) AND (length(TRIM(BOTH FROM alias)) <= 36)) AND (alias !~~ '%@%'::text)));
alter table public.cp_comments add constraint cp_comments_message_check CHECK (((length(TRIM(BOTH FROM message)) >= 1) AND (length(TRIM(BOTH FROM message)) <= 1200)));
alter table public.cp_comments add constraint cp_comments_pkey PRIMARY KEY (id);
alter table public.cp_comments add constraint cp_comments_reply_check CHECK ((length(reply) <= 2400));
alter table public.cp_desk add constraint cp_desk_content_check CHECK (((jsonb_typeof(content) = 'object'::text) AND ((length(TRIM(BOTH FROM COALESCE((content ->> 'title'::text), ''::text))) >= 1) AND (length(TRIM(BOTH FROM COALESCE((content ->> 'title'::text), ''::text))) <= 300))));
alter table public.cp_desk add constraint cp_desk_pkey PRIMARY KEY (id);
alter table public.cp_desk add constraint cp_desk_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'review'::text, 'published'::text, 'archived'::text])));
alter table public.cp_history add constraint cp_history_pkey PRIMARY KEY (id, revision);
alter table public.cp_images add constraint cp_images_pkey PRIMARY KEY (article, "position");
alter table public.cp_images add constraint cp_images_position_check CHECK (("position" >= 0));
alter table public.game_cards add constraint game_cards_pkey PRIMARY KEY (id);
alter table public.games add constraint games_capa CHECK (((COALESCE((data ->> 'cover'::text), ''::text) = ''::text) OR ((data ->> 'cover'::text) ~ '^(covers/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)|https://[^\s"<>]+|data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$'::text)));
alter table public.games add constraint games_console CHECK ((COALESCE((data ->> 'console'::text), ''::text) = ANY (ARRAY[''::text, 'PS5'::text, 'PS4'::text, 'PS3'::text, 'PS Vita'::text, 'Switch'::text, 'Switch 2'::text])));
alter table public.games add constraint games_data_objeto CHECK ((jsonb_typeof(data) = 'object'::text));
alter table public.games add constraint games_extra_consoles CHECK (((NOT (data ? 'extraConsoles'::text)) OR ((jsonb_typeof((data -> 'extraConsoles'::text)) = 'array'::text) AND (jsonb_array_length((data -> 'extraConsoles'::text)) <= 5) AND ((data -> 'extraConsoles'::text) <@ '["PS5", "PS4", "PS3", "PS Vita", "Switch", "Switch 2"]'::jsonb))));
alter table public.games add constraint games_formato CHECK ((COALESCE((data ->> 'format'::text), 'digital'::text) = ANY (ARRAY['digital'::text, 'fisico'::text, 'outro'::text])));
alter table public.games add constraint games_id_confere CHECK (((data ->> 'id'::text) = (id)::text));
alter table public.games add constraint games_pkey PRIMARY KEY (owner_id, id);
alter table public.games add constraint games_plataforma CHECK ((COALESCE((data ->> 'platform'::text), 'PlayStation'::text) = ANY (ARRAY['PlayStation'::text, 'Switch'::text])));
alter table public.games add constraint games_prioridade CHECK ((COALESCE((data ->> 'priority'::text), ''::text) = ANY (ARRAY[''::text, '1'::text, '2'::text, '3'::text])));
alter table public.games add constraint games_status CHECK ((COALESCE((data ->> 'status'::text), 'nao_classificado'::text) = ANY (ARRAY['nao_classificado'::text, 'a_chegar'::text, 'prioridade'::text, 'jogando'::text, 'pausado'::text, 'zerado'::text, 'abandonado'::text, 'nao_jogarei'::text])));
alter table public.games add constraint games_tamanho_max CHECK ((pg_column_size(data) <= 16384));
alter table public.games add constraint games_titulo CHECK (((length(COALESCE((data ->> 'title'::text), ''::text)) >= 1) AND (length(COALESCE((data ->> 'title'::text), ''::text)) <= 160)));
alter table public.library_owner add constraint library_owner_pkey PRIMARY KEY (singleton);
alter table public.library_owner add constraint library_owner_singleton_check CHECK (singleton);
alter table public.picks add constraint picks_pkey PRIMARY KEY (id);
alter table public.picks add constraint picks_quote_check CHECK (((length(TRIM(BOTH FROM quote)) >= 1) AND (length(TRIM(BOTH FROM quote)) <= 350)));
alter table public.pinned_news add constraint pinned_news_display_order_check CHECK (((display_order >= 1) AND (display_order <= 4)));
alter table public.pinned_news add constraint pinned_news_pkey PRIMARY KEY (url);
alter table public.pinned_news add constraint pinned_news_url_check CHECK ((url ~~ 'https://%'::text));
alter table public.ug_channels add constraint ug_channels_area_check CHECK ((area = ANY (ARRAY['Games'::text, 'Tecnologia'::text, 'Leituras'::text, 'Tela'::text, 'Música'::text, 'Mesa'::text, 'Colecionismo'::text, 'Hardware'::text, 'Áudio e Eletrônicos'::text])));
alter table public.ug_channels add constraint ug_channels_channel_check CHECK ((channel ~ '^UC[a-zA-Z0-9_-]{22}$'::text));
alter table public.ug_channels add constraint ug_channels_language_check CHECK ((language = ANY (ARRAY['pt'::text, 'other'::text])));
alter table public.ug_channels add constraint ug_channels_name_check CHECK (((length(TRIM(BOTH FROM name)) >= 1) AND (length(TRIM(BOTH FROM name)) <= 84)));
alter table public.ug_channels add constraint ug_channels_name_key UNIQUE (name);
alter table public.ug_channels add constraint ug_channels_pkey PRIMARY KEY (channel);
alter table public.ug_channels add constraint ug_channels_priority_check CHECK (((priority >= '-1'::integer) AND (priority <= 1)));
alter table public.ug_channels add constraint ug_channels_priority_videos_check CHECK (((cardinality(priority_videos) <= 100) AND ((cardinality(priority_videos) = 0) OR (array_to_string(priority_videos, ','::text) ~ '^[a-zA-Z0-9_-]{11}(,[a-zA-Z0-9_-]{11})*$'::text))));
alter table public.ug_channels add constraint ug_channels_state_check CHECK ((state = ANY (ARRAY['active'::text, 'watch'::text, 'paused'::text, 'archived'::text])));
alter table public.ug_channels add constraint ug_channels_topic_check CHECK ((length(topic) < 50));
alter table public.ug_checks add constraint ug_checks_pkey PRIMARY KEY (id);
alter table public.ug_connections add constraint have_destination CHECK (((imdb IS NOT NULL) OR (target IS NOT NULL)));
alter table public.ug_connections add constraint ug_connections_candidate_check CHECK (((jsonb_typeof(candidate) = 'object'::text) AND (length((candidate)::text) < 6000)));
alter table public.ug_connections add constraint ug_connections_check CHECK ((origin <> target));
alter table public.ug_connections add constraint ug_connections_check1 CHECK (((state <> 'approved'::text) OR (target IS NOT NULL)));
alter table public.ug_connections add constraint ug_connections_imdb_check CHECK ((imdb ~ '^tt[0-9]{6,12}$'::text));
alter table public.ug_connections add constraint ug_connections_modality_check CHECK ((modality = ANY (ARRAY['adaptacao'::text, 'universo'::text, 'dialogo'::text])));
alter table public.ug_connections add constraint ug_connections_origin_imdb_key UNIQUE (origin, imdb);
alter table public.ug_connections add constraint ug_connections_pkey PRIMARY KEY (id);
alter table public.ug_connections add constraint ug_connections_relation_check CHECK (((length(TRIM(BOTH FROM relation)) >= 1) AND (length(TRIM(BOTH FROM relation)) <= 220)));
alter table public.ug_connections add constraint ug_connections_state_check CHECK ((state = ANY (ARRAY['pending'::text, 'approved'::text, 'dismissed'::text])));
alter table public.ug_divulgacao add constraint ug_divulgacao_content_size CHECK (((jsonb_typeof(content) = 'object'::text) AND (octet_length((content)::text) < 2200000)));
alter table public.ug_divulgacao add constraint ug_divulgacao_id_check CHECK ((id ~ '^[a-z0-9-]{1,80}$'::text));
alter table public.ug_divulgacao add constraint ug_divulgacao_pkey PRIMARY KEY (id);
alter table public.ug_divulgacao add constraint ug_divulgacao_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'approved'::text, 'archived'::text])));
alter table public.ug_editorial_links add constraint ug_editorial_links_area_check CHECK (((length(area) >= 1) AND (length(area) <= 80)));
alter table public.ug_editorial_links add constraint ug_editorial_links_check CHECK (((slot IS NULL) OR (((slot >= 1) AND (slot <= 4)) AND video)));
alter table public.ug_editorial_links add constraint ug_editorial_links_check1 CHECK (((NOT archive_video) OR video));
alter table public.ug_editorial_links add constraint ug_editorial_links_image_check CHECK (((image IS NULL) OR (image ~ '^https://[^[:space:]]+$'::text)));
alter table public.ug_editorial_links add constraint ug_editorial_links_image_frame_check CHECK (((image_frame IS NULL) OR ((image_frame)::text ~ '^\[([0-9]{1,2}|100), ([0-9]{1,2}|100), (1[0-9]{2}|2[0-4][0-9]|250)\]$'::text)));
alter table public.ug_editorial_links add constraint ug_editorial_links_pkey PRIMARY KEY (url);
alter table public.ug_editorial_links add constraint ug_editorial_links_slot_key UNIQUE (slot);
alter table public.ug_editorial_links add constraint ug_editorial_links_source_check CHECK (((length(TRIM(BOTH FROM source)) >= 1) AND (length(TRIM(BOTH FROM source)) <= 200)));
alter table public.ug_editorial_links add constraint ug_editorial_links_title_check CHECK (((length(TRIM(BOTH FROM title)) >= 1) AND (length(TRIM(BOTH FROM title)) <= 500)));
alter table public.ug_editorial_links add constraint ug_editorial_links_url_check CHECK (((url ~ '^https://[^[:space:]]+$'::text) AND (length(url) <= 1800)));
alter table public.ug_envios add constraint ug_envios_collaboration_check CHECK ((collaboration = ANY (ARRAY['solo'::text, 'pending'::text, 'confirmed'::text])));
alter table public.ug_envios add constraint ug_envios_pkey PRIMARY KEY (post);
alter table public.ug_envios add constraint ug_envios_state_check CHECK ((state = ANY (ARRAY['queued'::text, 'running'::text, 'sending'::text, 'sent'::text, 'failed'::text, 'uncertain'::text, 'canceled'::text])));
alter table public.ug_extra add constraint ug_extra_alt_check CHECK ((length(alt) <= 300));
alter table public.ug_extra add constraint ug_extra_body_check CHECK ((length(body) <= 50000));
alter table public.ug_extra add constraint ug_extra_check CHECK (((published_at IS NULL) OR ((length(btrim(body)) > 0) AND (jpeg IS NOT NULL))));
alter table public.ug_extra add constraint ug_extra_check1 CHECK (((NOT featured) OR (published_at IS NOT NULL)));
alter table public.ug_extra add constraint ug_extra_jpeg_check CHECK ((((length(jpeg) >= 4) AND (length(jpeg) <= 1200000)) AND ("left"(jpeg, 4) = '/9j/'::text)));
alter table public.ug_extra add constraint ug_extra_pkey PRIMARY KEY (id);
alter table public.ug_extra add constraint ug_extra_title_check CHECK (((length(btrim(title)) >= 1) AND (length(btrim(title)) <= 180)));
alter table public.ug_hidden_video add constraint ug_hidden_video_pkey PRIMARY KEY (work, video);
alter table public.ug_hidden_video add constraint ug_hidden_video_video_check CHECK ((video ~ '^[a-zA-Z0-9_-]{11}$'::text));
alter table public.ug_hidden_video add constraint ug_hidden_video_work_check CHECK (((length(work) >= 1) AND (length(work) <= 400)));
alter table public.ug_ig_access add constraint ug_ig_access_pkey PRIMARY KEY (profile);
alter table public.ug_ig_access add constraint ug_ig_access_profile_check CHECK ((profile = ANY (ARRAY['universo.gryphon'::text, 'fabiosouza.psi'::text])));
alter table public.ug_kit_email add constraint ug_kit_email_pkey PRIMARY KEY (post);
alter table public.ug_link_hits add constraint ug_link_hits_pkey PRIMARY KEY (slug, day, source);
alter table public.ug_link_service add constraint ug_link_service_id_check CHECK (id);
alter table public.ug_link_service add constraint ug_link_service_pkey PRIMARY KEY (id);
alter table public.ug_links add constraint ug_links_check CHECK (((kind = 'campaign'::text) OR (expires IS NULL)));
alter table public.ug_links add constraint ug_links_origin_key UNIQUE (origin);
alter table public.ug_links add constraint ug_links_pkey PRIMARY KEY (slug);
alter table public.ug_links add constraint ug_links_slug_check CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND ((length(slug) >= 1) AND (length(slug) <= 60)) AND (slug <> ALL (ARRAY['404'::text, 'index'::text, 'ir'::text, 'admin'::text, 'health'::text, 'assets'::text, 'www'::text, 'api'::text, 'login'::text, 'painel'::text, 'divulgacao'::text]))));
alter table public.ug_links add constraint ug_links_target_check CHECK ((((kind = ANY (ARRAY['permanent'::text, 'campaign'::text])) AND (length(target) <= 250) AND (target ~ '^#(inicio|noticias|analises|games|games-biblioteca|biblioteca|colecoes|livros|mesa|indica|escolhas|comunidade|contato|sobre|lancamentos(/radar)?|ofertas(/(psn|xbox|steam|nintendo|humble))?|contraponto(/(ensaios|trilhas|autor|ler/[A-Za-z0-9_-]+))?|obra/[^[:cntrl:]#?]+)$'::text)) OR ((kind = 'list'::text) AND (length(target) <= 100000) AND (target ~ '^#(games-biblioteca|colecoes|livros|mesa|indica)([?](tipo|semTipo|genero|sem|itens|status|servico|plataforma|console|midia|prioridade|ordem|versoes|trofeus|id)=[a-zA-Z0-9.*%_+-]+(&(tipo|semTipo|genero|sem|itens|status|servico|plataforma|console|midia|prioridade|ordem|versoes|trofeus|id)=[a-zA-Z0-9.*%_+-]+)*)?$'::text))));
alter table public.ug_links add constraint ug_links_title_check CHECK (((length(TRIM(BOTH FROM title)) >= 1) AND (length(TRIM(BOTH FROM title)) <= 155)));
alter table public.ug_market_links add constraint ug_market_links_key_url_key UNIQUE (key, url);
alter table public.ug_market_links add constraint ug_market_links_pkey PRIMARY KEY (id);
alter table public.ug_market_links add constraint ug_market_links_url_check CHECK ((url ~ '^https://[^[:space:]]+$'::text));
alter table public.ug_mira add constraint ug_mira_escolhas_check CHECK (((jsonb_typeof(escolhas) = 'array'::text) AND (jsonb_array_length(escolhas) <= 5) AND (octet_length((escolhas)::text) < 18000)));
alter table public.ug_mira add constraint ug_mira_extras_check CHECK ((jsonb_typeof(extras) = 'object'::text));
alter table public.ug_mira add constraint ug_mira_id_check CHECK ((id = 1));
alter table public.ug_mira add constraint ug_mira_pkey PRIMARY KEY (id);
alter table public.ug_news_sources add constraint ug_news_range CHECK (((priority >= '-1'::integer) AND (priority <= 1)));
alter table public.ug_news_sources add constraint ug_news_sources_language_check CHECK ((language = ANY (ARRAY['pt'::text, 'en'::text, 'other'::text])));
alter table public.ug_news_sources add constraint ug_news_sources_pkey PRIMARY KEY (name);
alter table public.ug_preview_cards add constraint ug_preview_cards_alias_check CHECK (((alias ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (length(alias) <= 60)));
alter table public.ug_preview_cards add constraint ug_preview_cards_alias_key UNIQUE (alias);
alter table public.ug_preview_cards add constraint ug_preview_cards_code_check CHECK ((code ~ '^[a-z0-9][a-z0-9-]{0,59}$'::text));
alter table public.ug_preview_cards add constraint ug_preview_cards_covers_check CHECK ((cardinality(covers) <= 4));
alter table public.ug_preview_cards add constraint ug_preview_cards_heading_check CHECK ((length(heading) <= 155));
alter table public.ug_preview_cards add constraint ug_preview_cards_picture_check CHECK (((length(picture) <= 4096) AND (picture ~ '^https://[^[:space:]]+$'::text)));
alter table public.ug_preview_cards add constraint ug_preview_cards_pkey PRIMARY KEY (code);
alter table public.ug_preview_cards add constraint ug_preview_cards_summary_check CHECK ((length(summary) <= 240));
alter table public.ug_price_runs add constraint ug_price_runs_id_check CHECK (id);
alter table public.ug_price_runs add constraint ug_price_runs_pkey PRIMARY KEY (id);
alter table public.ug_prices add constraint ug_prices_pkey PRIMARY KEY (id);
alter table public.ug_rank_versions add constraint ug_rank_versions_content_check CHECK (((jsonb_typeof(content) = 'object'::text) AND (octet_length((content)::text) < 2200000)));
alter table public.ug_rank_versions add constraint ug_rank_versions_pkey PRIMARY KEY (post, revision);
alter table public.ug_rank_versions add constraint ug_rank_versions_post_check CHECK ((post ~ '^[a-z0-9-]{1,80}$'::text));
alter table public.ug_rank_versions add constraint ug_rank_versions_revision_check CHECK ((revision >= 0));
alter table public.ug_scans add constraint ug_scans_notice_check CHECK ((notice = ANY (ARRAY['waiting'::text, 'sending'::text, 'sent'::text, 'empty'::text, 'retry'::text, 'check'::text])));
alter table public.ug_scans add constraint ug_scans_pkey PRIMARY KEY (started);
alter table public.ug_story_captions add constraint ug_story_captions_caption_check CHECK ((((length(btrim(caption)) >= 1) AND (length(btrim(caption)) <= 90)) AND (caption !~ '[[:cntrl:]]'::text)));
alter table public.ug_story_captions add constraint ug_story_captions_pkey PRIMARY KEY (post);
alter table public.ug_story_email add constraint ug_story_email_pkey PRIMARY KEY (post);
alter table public.ug_watch add constraint ug_watch_condition_check CHECK ((condition = ANY (ARRAY['Novo'::text, 'Usado'::text, 'Sebo'::text, 'Todos'::text])));
alter table public.ug_watch add constraint ug_watch_pkey PRIMARY KEY (key);
alter table public.ug_watch add constraint ug_watch_target_check CHECK (((target >= 1) AND (target <= 99999999)));
alter table public.works add constraint works_external_score_check CHECK (((external_score > (0)::numeric) AND (external_score <= (10)::numeric)));
alter table public.works add constraint works_id_check CHECK ((id ~ '^[a-zA-Z0-9-]{1,64}$'::text));
alter table public.works add constraint works_kind_check CHECK ((kind = ANY (ARRAY['LP'::text, 'Livro'::text, 'Board game'::text, 'HQ'::text, 'Mangá'::text, 'Indie'::text, 'Anime'::text, 'Filme'::text, 'Série'::text, 'RPG de mesa'::text, 'Música'::text, 'Game'::text])));
alter table public.works add constraint works_personal_mark_check CHECK (((personal_mark IS NULL) OR (((personal_mark)::text ~ '^\[[0-9]{1,3}, [0-9]{1,3}\]$'::text) AND (((personal_mark ->> 0))::integer < ((personal_mark ->> 1))::integer) AND (((personal_mark ->> 1))::integer <= 400))));
alter table public.works add constraint works_personal_note_check CHECK ((length(personal_note) <= 400));
alter table public.works add constraint works_pkey PRIMARY KEY (id);
alter table public.works add constraint works_rating_check CHECK (((rating >= 1) AND (rating <= 5)));
alter table public.works add constraint works_score_url_check CHECK ((score_url ~ '^https://(www[.]imdb[.]com/title/tt[0-9]+|myanimelist[.]net/anime/[0-9]+|www[.]crunchyroll[.]com/series/[a-zA-Z0-9]+)/?$'::text));
alter table public.works add constraint works_title_check CHECK (((length(TRIM(BOTH FROM title)) >= 1) AND (length(TRIM(BOTH FROM title)) <= 240)));
alter table public.works add constraint works_watch_status_check CHECK ((watch_status = ANY (ARRAY['Já assisti'::text, 'Ainda não assisti'::text, 'Assistindo'::text, 'Quero assistir'::text, 'Interrompi'::text])));
alter table ug_dispatch.cards_queue add constraint cards_queue_id_check CHECK (id);
alter table ug_dispatch.cards_queue add constraint cards_queue_pkey PRIMARY KEY (id);
alter table ug_dispatch.preview_queue add constraint preview_queue_id_check CHECK (id);
alter table ug_dispatch.preview_queue add constraint preview_queue_pkey PRIMARY KEY (id);
alter table private.ug_letter_history add constraint ug_letter_history_week_fkey FOREIGN KEY (week) REFERENCES private.ug_letter_issues(week);
alter table private.ug_letter_receipts add constraint ug_letter_receipts_week_fkey FOREIGN KEY (week) REFERENCES private.ug_letter_issues(week);
alter table private.ug_scan_batch add constraint ug_scan_batch_started_fkey FOREIGN KEY (started) REFERENCES ug_scans(started) ON DELETE CASCADE;
alter table private.ug_wa_counts add constraint ug_wa_counts_code_fkey FOREIGN KEY (code) REFERENCES private.ug_wa_groups(code);
alter table public.contributions add constraint contributions_author_fkey FOREIGN KEY (author) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.cp_comments add constraint cp_comments_article_fkey FOREIGN KEY (article) REFERENCES cp_articles(id) ON DELETE CASCADE;
alter table public.cp_comments add constraint cp_comments_author_fkey FOREIGN KEY (author) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.cp_desk add constraint cp_desk_id_fkey FOREIGN KEY (id) REFERENCES cp_articles(id) ON DELETE CASCADE;
alter table public.cp_images add constraint cp_images_article_fkey FOREIGN KEY (article) REFERENCES cp_articles(id) ON DELETE CASCADE;
alter table public.games add constraint games_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.library_owner add constraint library_owner_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.picks add constraint picks_work_id_fkey FOREIGN KEY (work_id) REFERENCES works(id);
alter table public.ug_envios add constraint ug_envios_post_fkey FOREIGN KEY (post) REFERENCES ug_divulgacao(id);
alter table public.ug_kit_email add constraint ug_kit_email_post_fkey FOREIGN KEY (post) REFERENCES ug_divulgacao(id) ON DELETE CASCADE;
alter table public.ug_link_hits add constraint ug_link_hits_slug_fkey FOREIGN KEY (slug) REFERENCES ug_links(slug) ON UPDATE CASCADE ON DELETE CASCADE;
alter table public.ug_prices add constraint ug_prices_work_fkey FOREIGN KEY (work) REFERENCES works(id) ON DELETE CASCADE;
alter table public.ug_story_captions add constraint ug_story_captions_post_fkey FOREIGN KEY (post) REFERENCES ug_divulgacao(id) ON DELETE CASCADE;
alter table public.ug_story_email add constraint ug_story_email_post_fkey FOREIGN KEY (post) REFERENCES ug_divulgacao(id) ON DELETE CASCADE;
CREATE INDEX contribution_author ON public.contributions USING btree (author, created_at);
CREATE INDEX contribution_queue ON public.contributions USING btree (approved_at DESC);
CREATE INDEX contribution_target ON public.contributions USING btree (target, entry);
CREATE INDEX cp_comments_article ON public.cp_comments USING btree (article, approved);
CREATE INDEX cp_comments_author ON public.cp_comments USING btree (author, created_at);
CREATE INDEX picks_work ON public.picks USING btree (work_id);
CREATE INDEX ug_checks_date ON public.ug_checks USING btree (at DESC);
CREATE INDEX ug_connections_target ON public.ug_connections USING btree (target);
CREATE INDEX ug_prices_work ON public.ug_prices USING btree (work);
CREATE UNIQUE INDEX cp_source ON public.cp_articles USING btree (((content ->> 'source'::text))) WHERE (COALESCE((content ->> 'source'::text), ''::text) <> ''::text);
CREATE UNIQUE INDEX one_review ON public.contributions USING btree (author, target) WHERE ((entry = 'review'::text) AND (approved_at IS NOT NULL));
CREATE UNIQUE INDEX ug_extra_one ON public.ug_extra USING btree (featured) WHERE featured;
CREATE UNIQUE INDEX ug_pair_distinct ON public.ug_connections USING btree (LEAST(origin, target), GREATEST(origin, target)) WHERE (target IS NOT NULL);
CREATE UNIQUE INDEX ug_wa_name ON private.ug_wa_groups USING btree (lower(name));
CREATE UNIQUE INDEX works_distinct ON public.works USING btree (kind, lower(TRIM(BOTH FROM title)), lower(TRIM(BOTH FROM creator)));
alter table private.contact_quota enable row level security;
alter table private.cp_delivery enable row level security;
alter table private.cp_health enable row level security;
alter table private.cp_sync_ticket enable row level security;
alter table private.ug_detail enable row level security;
alter table private.ug_last_command enable row level security;
alter table private.ug_letter_health enable row level security;
alter table private.ug_letter_history enable row level security;
alter table private.ug_letter_issues enable row level security;
alter table private.ug_letter_members enable row level security;
alter table private.ug_letter_receipts enable row level security;
alter table private.ug_letter_sender enable row level security;
alter table private.ug_letter_usage enable row level security;
alter table private.ug_paths enable row level security;
alter table private.ug_scan_batch enable row level security;
alter table private.ug_scan_calibration enable row level security;
alter table private.ug_share_counts enable row level security;
alter table private.ug_substack_daily enable row level security;
alter table private.ug_traffic enable row level security;
alter table private.ug_wa_counts enable row level security;
alter table private.ug_wa_groups enable row level security;
alter table public.contributions enable row level security;
alter table public.cp_articles enable row level security;
alter table public.cp_comments enable row level security;
alter table public.cp_desk enable row level security;
alter table public.cp_history enable row level security;
alter table public.cp_images enable row level security;
alter table public.game_cards enable row level security;
alter table public.games enable row level security;
alter table public.library_owner enable row level security;
alter table public.picks enable row level security;
alter table public.pinned_news enable row level security;
alter table public.ug_channels enable row level security;
alter table public.ug_checks enable row level security;
alter table public.ug_connections enable row level security;
alter table public.ug_divulgacao enable row level security;
alter table public.ug_editorial_links enable row level security;
alter table public.ug_envios enable row level security;
alter table public.ug_extra enable row level security;
alter table public.ug_hidden_video enable row level security;
alter table public.ug_ig_access enable row level security;
alter table public.ug_kit_email enable row level security;
alter table public.ug_link_hits enable row level security;
alter table public.ug_link_service enable row level security;
create view public.ug_linkable with (security_invoker=true) as
 SELECT works.id,
    works.title,
    works.creator,
    works.kind
   FROM works
  WHERE works.published
UNION ALL
 SELECT DISTINCT ON (g.key) g.key AS id,
    g.title,
    'Biblioteca de jogos'::text AS creator,
    'Game'::text AS kind
   FROM ( SELECT 'game:'::text || TRIM(BOTH FROM regexp_replace(lower(regexp_replace(NORMALIZE(game_cards.data ->> 'title'::text, NFD), '[̀-ͯ]'::text, ''::text, 'g'::text)), '[^[:alnum:]]+'::text, ' '::text, 'g'::text)) AS key,
            game_cards.data ->> 'title'::text AS title
           FROM game_cards
          WHERE length(game_cards.data ->> 'title'::text) > 0) g
UNION ALL
 SELECT 'cp:'::text || cp_articles.id AS id,
    cp_articles.content ->> 'title'::text AS title,
    COALESCE(cp_articles.content ->> 'track'::text, ''::text) AS creator,
    'Contraponto'::text AS kind
   FROM cp_articles
  WHERE cp_articles.status = 'published'::text;
alter table public.ug_links enable row level security;
alter table public.ug_market_links enable row level security;
alter table public.ug_mira enable row level security;
alter table public.ug_news_sources enable row level security;
alter table public.ug_preview_cards enable row level security;
alter table public.ug_price_runs enable row level security;
alter table public.ug_prices enable row level security;
alter table public.ug_rank_versions enable row level security;
alter table public.ug_scans enable row level security;
alter table public.ug_story_captions enable row level security;
alter table public.ug_story_email enable row level security;
alter table public.ug_watch enable row level security;
alter table public.works enable row level security;
alter table ug_dispatch.cards_queue enable row level security;
alter table ug_dispatch.preview_queue enable row level security;
grant usage on schema public to public;
grant usage on schema public to anon;
grant usage on schema public to authenticated;
grant usage on schema public to service_role;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to anon;
grant usage on schema private to authenticated;
grant usage on schema private to service_role;
revoke all on schema ug_dispatch from public, anon, authenticated, service_role;
revoke all on table private.contact_quota from public, anon, authenticated, service_role;
grant insert, select, update, delete on table private.contact_quota to service_role;
revoke all on table private.cp_delivery from public, anon, authenticated, service_role;
grant select, update on table private.cp_delivery to service_role;
revoke all on table private.cp_health from public, anon, authenticated, service_role;
grant select, update on table private.cp_health to service_role;
revoke all on table private.cp_sync_ticket from public, anon, authenticated, service_role;
revoke all on table private.ug_detail from public, anon, authenticated, service_role;
revoke all on table private.ug_last_command from public, anon, authenticated, service_role;
revoke all on table private.ug_letter_health from public, anon, authenticated, service_role;
grant select, update on table private.ug_letter_health to service_role;
revoke all on table private.ug_letter_history from public, anon, authenticated, service_role;
grant insert, select, delete on table private.ug_letter_history to service_role;
revoke all on table private.ug_letter_issues from public, anon, authenticated, service_role;
grant insert, select, update, delete on table private.ug_letter_issues to service_role;
revoke all on table private.ug_letter_members from public, anon, authenticated, service_role;
grant insert, select, update, delete on table private.ug_letter_members to service_role;
revoke all on table private.ug_letter_receipts from public, anon, authenticated, service_role;
grant insert, select, update, delete on table private.ug_letter_receipts to service_role;
revoke all on table private.ug_letter_sender from public, anon, authenticated, service_role;
grant select on table private.ug_letter_sender to service_role;
revoke all on table private.ug_letter_usage from public, anon, authenticated, service_role;
grant insert, select, update, delete on table private.ug_letter_usage to service_role;
revoke all on table private.ug_paths from public, anon, authenticated, service_role;
revoke all on table private.ug_scan_batch from public, anon, authenticated, service_role;
revoke all on sequence private.ug_scan_batch_id_seq from public, anon, authenticated, service_role;
revoke all on table private.ug_scan_calibration from public, anon, authenticated, service_role;
revoke all on table private.ug_share_counts from public, anon, authenticated, service_role;
revoke all on table private.ug_substack_daily from public, anon, authenticated, service_role;
revoke all on table private.ug_traffic from public, anon, authenticated, service_role;
revoke all on table private.ug_wa_counts from public, anon, authenticated, service_role;
revoke all on table private.ug_wa_groups from public, anon, authenticated, service_role;
revoke all on table public.contributions from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.contributions to service_role;
grant delete on table public.contributions to authenticated;
revoke all on table public.cp_articles from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.cp_articles to service_role;
grant select on table public.cp_articles to anon;
grant insert, select, update on table public.cp_articles to authenticated;
revoke all on table public.cp_comments from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.cp_comments to service_role;
grant delete on table public.cp_comments to authenticated;
revoke all on table public.cp_desk from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.cp_desk to service_role;
grant insert, select, update on table public.cp_desk to authenticated;
revoke all on table public.cp_history from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.cp_history to service_role;
grant insert, select on table public.cp_history to authenticated;
revoke all on table public.cp_images from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.cp_images to service_role;
grant select on table public.cp_images to anon;
grant insert, select, update on table public.cp_images to authenticated;
revoke all on table public.game_cards from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.game_cards to service_role;
grant select on table public.game_cards to anon;
grant select on table public.game_cards to authenticated;
revoke all on table public.games from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.games to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.games to service_role;
revoke all on table public.library_owner from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.library_owner to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.library_owner to service_role;
revoke all on table public.picks from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.picks to service_role;
grant select on table public.picks to anon;
grant insert, select, update, delete on table public.picks to authenticated;
revoke all on table public.pinned_news from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.pinned_news to service_role;
grant select on table public.pinned_news to anon;
grant insert, select, update, delete on table public.pinned_news to authenticated;
revoke all on table public.ug_channels from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_channels to service_role;
grant select on table public.ug_channels to anon;
grant insert, select, update on table public.ug_channels to authenticated;
revoke all on table public.ug_checks from public, anon, authenticated, service_role;
grant insert, select on table public.ug_checks to service_role;
revoke all on sequence public.ug_checks_id_seq from public, anon, authenticated, service_role;
grant select, update, usage on sequence public.ug_checks_id_seq to anon;
grant select, update, usage on sequence public.ug_checks_id_seq to authenticated;
grant select, update, usage on sequence public.ug_checks_id_seq to service_role;
revoke all on table public.ug_connections from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_connections to service_role;
grant select on table public.ug_connections to anon;
grant insert, select, update, delete on table public.ug_connections to authenticated;
revoke all on table public.ug_divulgacao from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_divulgacao to service_role;
grant select on table public.ug_divulgacao to authenticated;
revoke all on table public.ug_editorial_links from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_editorial_links to service_role;
grant select on table public.ug_editorial_links to anon;
grant insert, select on table public.ug_editorial_links to authenticated;
revoke all on table public.ug_envios from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_envios to service_role;
revoke all on table public.ug_extra from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_extra to service_role;
grant select on table public.ug_extra to anon;
grant select on table public.ug_extra to authenticated;
revoke all on table public.ug_hidden_video from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_hidden_video to service_role;
grant select on table public.ug_hidden_video to anon;
grant insert, select, delete on table public.ug_hidden_video to authenticated;
revoke all on table public.ug_ig_access from public, anon, authenticated, service_role;
grant select, update on table public.ug_ig_access to service_role;
revoke all on table public.ug_kit_email from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_kit_email to service_role;
grant select on table public.ug_kit_email to authenticated;
revoke all on table public.ug_link_hits from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_link_hits to service_role;
grant select on table public.ug_link_hits to authenticated;
revoke all on table public.ug_link_service from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_link_service to service_role;
grant select on table public.ug_link_service to authenticated;
revoke all on table public.ug_linkable from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_linkable to service_role;
grant select on table public.ug_linkable to anon;
grant select on table public.ug_linkable to authenticated;
revoke all on table public.ug_links from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_links to service_role;
grant select, delete on table public.ug_links to authenticated;
revoke all on table public.ug_market_links from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_market_links to service_role;
grant insert, select, update, delete on table public.ug_market_links to authenticated;
grant select on table public.ug_market_links to anon;
revoke all on table public.ug_mira from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_mira to service_role;
grant select on table public.ug_mira to anon;
grant select on table public.ug_mira to authenticated;
revoke all on table public.ug_news_sources from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_news_sources to service_role;
grant select on table public.ug_news_sources to anon;
grant select on table public.ug_news_sources to authenticated;
revoke all on table public.ug_preview_cards from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_preview_cards to service_role;
grant insert, select, update on table public.ug_preview_cards to authenticated;
revoke all on table public.ug_price_runs from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_price_runs to service_role;
grant select on table public.ug_price_runs to authenticated;
revoke all on table public.ug_prices from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_prices to service_role;
grant select on table public.ug_prices to anon;
grant select on table public.ug_prices to authenticated;
revoke all on table public.ug_rank_versions from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_rank_versions to service_role;
grant insert, select, update on table public.ug_rank_versions to authenticated;
revoke all on table public.ug_scans from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_scans to service_role;
grant select on table public.ug_scans to authenticated;
revoke all on table public.ug_story_captions from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_story_captions to service_role;
grant select on table public.ug_story_captions to authenticated;
revoke all on table public.ug_story_email from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_story_email to service_role;
grant select on table public.ug_story_email to authenticated;
revoke all on table public.ug_watch from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.ug_watch to service_role;
grant insert, select, update, delete on table public.ug_watch to authenticated;
revoke all on table public.works from public, anon, authenticated, service_role;
grant insert, select, update, delete, truncate, references, trigger, maintain on table public.works to service_role;
grant select on table public.works to anon;
grant insert, select, update, delete on table public.works to authenticated;
revoke all on table ug_dispatch.cards_queue from public, anon, authenticated, service_role;
revoke all on table ug_dispatch.preview_queue from public, anon, authenticated, service_role;
grant select(alias) on table public.contributions to anon;
grant insert(alias), select(alias) on table public.contributions to authenticated;
grant select(approved_at) on table public.contributions to anon;
grant select(approved_at), update(approved_at) on table public.contributions to authenticated;
grant select(cover) on table public.contributions to anon;
grant select(cover), update(cover) on table public.contributions to authenticated;
grant select(created_at) on table public.contributions to anon;
grant select(created_at) on table public.contributions to authenticated;
grant select(entry) on table public.contributions to anon;
grant insert(entry), select(entry) on table public.contributions to authenticated;
grant select(id) on table public.contributions to anon;
grant select(id) on table public.contributions to authenticated;
grant select(kind) on table public.contributions to anon;
grant insert(kind), select(kind) on table public.contributions to authenticated;
grant select(link) on table public.contributions to anon;
grant insert(link), select(link) on table public.contributions to authenticated;
grant select(message) on table public.contributions to anon;
grant insert(message), select(message) on table public.contributions to authenticated;
grant select(score) on table public.contributions to anon;
grant insert(score), select(score) on table public.contributions to authenticated;
grant select(target) on table public.contributions to anon;
grant insert(target), select(target), update(target) on table public.contributions to authenticated;
grant select(title) on table public.contributions to anon;
grant insert(title), select(title) on table public.contributions to authenticated;
grant select(id) on table public.cp_articles to service_role;
grant select(alias) on table public.cp_comments to anon;
grant insert(alias), select(alias) on table public.cp_comments to authenticated;
grant select(approved) on table public.cp_comments to anon;
grant select(approved), update(approved) on table public.cp_comments to authenticated;
grant select(article) on table public.cp_comments to anon;
grant insert(article), select(article) on table public.cp_comments to authenticated;
grant select(created_at) on table public.cp_comments to anon;
grant select(created_at) on table public.cp_comments to authenticated;
grant select(id) on table public.cp_comments to anon;
grant select(id) on table public.cp_comments to authenticated;
grant select(message) on table public.cp_comments to anon;
grant insert(message), select(message) on table public.cp_comments to authenticated;
grant select(reply) on table public.cp_comments to anon;
grant select(reply), update(reply) on table public.cp_comments to authenticated;
grant update(notified) on table public.ug_checks to service_role;
grant insert(content), update(content) on table public.ug_divulgacao to authenticated;
grant insert(id) on table public.ug_divulgacao to authenticated;
grant update(status) on table public.ug_divulgacao to authenticated;
grant update(status) on table public.ug_divulgacao to service_role;
grant update(annotation) on table public.ug_editorial_links to authenticated;
grant update(archive_video) on table public.ug_editorial_links to authenticated;
grant update(area) on table public.ug_editorial_links to authenticated;
grant update(featured_at) on table public.ug_editorial_links to authenticated;
grant update(slot) on table public.ug_editorial_links to authenticated;
grant select(archive) on table public.ug_envios to authenticated;
grant select(collaboration) on table public.ug_envios to authenticated;
grant select(due) on table public.ug_envios to authenticated;
grant select(link) on table public.ug_envios to authenticated;
grant select(manual) on table public.ug_envios to authenticated;
grant select(post) on table public.ug_envios to authenticated;
grant select(result) on table public.ug_envios to authenticated;
grant select(revision) on table public.ug_envios to authenticated;
grant select(state) on table public.ug_envios to authenticated;
grant select(updated) on table public.ug_envios to authenticated;
grant update(checked) on table public.ug_link_service to service_role;
grant update(first_ok) on table public.ug_link_service to service_role;
grant update(ready) on table public.ug_link_service to service_role;
grant insert(active), update(active) on table public.ug_links to authenticated;
grant insert(expires), update(expires) on table public.ug_links to authenticated;
grant insert(kind), update(kind) on table public.ug_links to authenticated;
grant insert(slug) on table public.ug_links to authenticated;
grant insert(target), update(target) on table public.ug_links to authenticated;
grant insert(title), update(title) on table public.ug_links to authenticated;
grant update(dismissed) on table public.ug_mira to authenticated;
grant update(escolhas) on table public.ug_mira to authenticated;
grant update(extras) on table public.ug_mira to authenticated;
grant update(priority) on table public.ug_news_sources to authenticated;
grant update(notice) on table public.ug_scans to service_role;
grant update(notice_at) on table public.ug_scans to service_role;
grant insert(caption), update(caption) on table public.ug_story_captions to authenticated;
grant insert(post), update(post) on table public.ug_story_captions to authenticated;

-- ug171 · estado operacional, acessível somente pelas rotinas abaixo
create table if not exists private.ug_cover_age (
  section text not null check(section in ('news','video','mira')),
  item text not null,
  started date not null,
  batch uuid,
  notified_at timestamptz,
  primary key(section,item)
);
alter table private.ug_cover_age enable row level security;
revoke all on private.ug_cover_age from public, anon, authenticated, service_role;

commit;
