-- Live election results ("scoreboard"). Entered by the editor from official declarations only.
alter table public.elections add column if not exists published boolean not null default true;

create table if not exists public.election_races (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  slug text not null unique,
  name text not null,
  mode text not null default 'votes' check (mode in ('votes','seats')),
  area_label text not null default 'States',
  total_areas int,
  total_seats int,
  status text not null default 'none' check (status in ('none','counting','final')),
  final_note text,
  source_name text,
  source_url text,
  sort int not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.election_contenders (
  id uuid primary key default gen_random_uuid(),
  race_id uuid not null references public.election_races(id) on delete cascade,
  name text not null,
  party text,
  party_short text,
  color text,
  photo_url text,
  seats int not null default 0,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.election_areas (
  race_id uuid not null references public.election_races(id) on delete cascade,
  code text not null,
  name text not null,
  registered int,
  accredited int,
  rejected int,
  declared boolean not null default false,
  declared_at timestamptz,
  note text,
  updated_at timestamptz not null default now(),
  primary key (race_id, code)
);

create table if not exists public.election_area_votes (
  race_id uuid not null,
  area_code text not null,
  contender_id uuid not null references public.election_contenders(id) on delete cascade,
  votes int not null default 0 check (votes >= 0),
  primary key (race_id, area_code, contender_id),
  foreign key (race_id, area_code) references public.election_areas(race_id, code) on delete cascade
);

create table if not exists public.election_result_log (
  id bigserial primary key,
  race_id uuid not null references public.election_races(id) on delete cascade,
  at timestamptz not null default now(),
  admin_id uuid,
  note text not null
);

do $$ declare t text; begin
  foreach t in array array['election_races','election_contenders','election_areas','election_area_votes','election_result_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence public.election_result_log_id_seq from anon, authenticated;

-- Nigeria 2027: Presidential (state by state), Senate and House (seats by party)
do $$
declare e uuid; r uuid;
begin
  select id into e from public.elections where section = 'NG' and election_type ilike 'Presidential%' order by election_date limit 1;
  if e is null then return; end if;
  insert into public.election_races (election_id, slug, name, mode, area_label, total_areas, sort, source_name, source_url)
  values (e, 'nigeria-2027-presidential', 'Nigeria 2027 Presidential Election', 'votes', 'States', 37, 1, 'INEC', 'https://www.inecnigeria.org/')
  on conflict (slug) do nothing returning id into r;
  if r is not null then
    insert into public.election_areas (race_id, code, name)
    select r, c, n from (values
      ('AB','Abia'),('AD','Adamawa'),('AK','Akwa Ibom'),('AN','Anambra'),('BA','Bauchi'),('BY','Bayelsa'),('BE','Benue'),('BO','Borno'),
      ('CR','Cross River'),('DE','Delta'),('EB','Ebonyi'),('ED','Edo'),('EK','Ekiti'),('EN','Enugu'),('FC','FCT Abuja'),('GO','Gombe'),
      ('IM','Imo'),('JI','Jigawa'),('KD','Kaduna'),('KN','Kano'),('KT','Katsina'),('KE','Kebbi'),('KO','Kogi'),('KW','Kwara'),
      ('LA','Lagos'),('NA','Nasarawa'),('NI','Niger'),('OG','Ogun'),('ON','Ondo'),('OS','Osun'),('OY','Oyo'),('PL','Plateau'),
      ('RI','Rivers'),('SO','Sokoto'),('TA','Taraba'),('YO','Yobe'),('ZA','Zamfara')) as s(c, n);
  end if;
  insert into public.election_races (election_id, slug, name, mode, area_label, total_seats, sort, source_name, source_url)
  values (e, 'nigeria-2027-senate', 'Nigeria 2027 Senate Election', 'seats', 'Seats', 109, 2, 'INEC', 'https://www.inecnigeria.org/'),
         (e, 'nigeria-2027-house', 'Nigeria 2027 House of Representatives Election', 'seats', 'Seats', 360, 3, 'INEC', 'https://www.inecnigeria.org/')
  on conflict (slug) do nothing;
end $$;

-- Applied after the first part:
alter table public.election_races add column if not exists published boolean not null default false; -- results page hidden until the editor publishes it
alter table public.election_races add column if not exists show_quarter_rule boolean not null default false; -- Nigeria presidential: 25% in two-thirds of states
update public.election_races set show_quarter_rule = true where slug = 'nigeria-2027-presidential';
-- 11 of the 18 presidential candidates on INEC's final list (12 Sep 2026) were seeded from news reports; the editor adds the rest from INEC's list.
