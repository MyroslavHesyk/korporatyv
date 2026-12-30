-- Ігри для корпоративу: уся серверна частина. Виконати в Supabase → SQL Editor.
-- Повторний запуск безпечний: дані не зникнуть.
--
-- Таблиці закриті повністю (RLS без жодної політики). Сайт працює лише через функції нижче:
--   гість знає код події       → бачить назву, додає фото, їде у гонці;
--   ведучий знає ще й ключ     → запускає ігри, бачить фото, прибирає їх, очищає ялинку.

create table if not exists public.events (
  code       text primary key,
  key_hash   text not null,
  title      text not null,
  created_at timestamptz not null default now()
);

-- До якої миті захід відкритий. Заходи, створені до появи кодів, отримують 7 днів від першого запуску цього рядка.
alter table public.events add column if not exists until timestamptz;
update public.events set until = now() + interval '7 days' where until is null;

-- Одноразові коди доступу. Самих кодів тут немає, лише sha256. Код прив'язується до браузера, де його ввели вперше.
create table if not exists public.access_codes (
  code_hash text primary key,
  no        int not null,                    -- номер у таблиці власника
  device    text,                            -- sha256 секрету браузера
  used_at   timestamptz,
  until     timestamptz,
  events    int not null default 0
);
-- Спільний код: seats — скільки браузерів можуть його ввести, строк один на всіх. Порожньо — звичайний одноразовий код.
alter table public.access_codes add column if not exists seats int;
create table if not exists public.access_devices (
  code_hash text not null references public.access_codes(code_hash) on delete cascade,
  device    text not null,                   -- sha256 секрету браузера
  used_at   timestamptz not null default now(),
  events    int not null default 0,
  primary key (code_hash, device)
);

-- Замовлення з сайту. Код показуємо лише тому браузеру, що знає секрет замовлення. Карток, пошти й телефонів покупця тут немає.
create table if not exists public.orders (
  ref        text primary key,
  key_hash   text not null,                  -- sha256 секрету браузера покупця
  n          bigint generated always as identity,
  amount     numeric(10, 2) not null,
  status     text not null default 'new',    -- new | paid | refunded
  code       text,                           -- куплений код доступу
  created_at timestamptz not null default now(),
  paid_at    timestamptz
);

create table if not exists public.photos (
  id         uuid primary key,
  code       text not null references public.events(code) on delete cascade,
  seq        bigint generated always as identity,
  name       text not null default '',
  image      text not null,              -- JPEG у base64, до ~300 КБ
  device     text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists photos_code_seq on public.photos (code, seq);

-- Яку гру зараз показує екран: lobby | tree | race | wish | song | tug | light | goat | bag. Заходи, створені до появи ігор, лишаються ялинкою.
alter table public.events add column if not exists game text not null default 'tree';
-- Що ведучий просить побажати; порожньо — стандартне запитання.
alter table public.events add column if not exists prompt text not null default '';
-- Світлове шоу: режим і ударів за хвилину.
alter table public.events add column if not exists light text not null default 'party';
alter table public.events add column if not exists tempo int not null default 90;

create table if not exists public.races (
  code     text primary key references public.events(code) on delete cascade,
  round    int not null default 0,
  state    text not null default 'lobby',    -- lobby | run | done
  start_at timestamptz not null default now(),
  seconds  int not null default 60
);

-- score: скільки «секунд крику на повну гучність» назбирав гравець від старту.
create table if not exists public.racers (
  code     text not null references public.events(code) on delete cascade,
  id       uuid not null,                    -- секрет телефона, екрану не віддається
  n        bigint generated always as identity,
  name     text not null,
  look     int not null default 0,
  score    real not null default 0,
  level    real not null default 0,
  seen     timestamptz not null default now(),
  fin      timestamptz,
  kicked   boolean not null default false,
  primary key (code, id)
) with (fillfactor = 60);

create table if not exists public.wishes (
  id         uuid primary key,
  code       text not null references public.events(code) on delete cascade,
  seq        bigint generated always as identity,
  body       text not null,
  name       text not null default '',
  device     text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists wishes_code_seq on public.wishes (code, seq);

-- Закрита бібліотека уривків для «Пісні навпаки» відкривається ведучому разом із заходом.
-- Наповнювати її та додавати коди доступу можна лише з ключем власника, у базі лежить його sha256:
--   insert into public.song_keys values (encode(sha256(convert_to('КЛЮЧ', 'UTF8')), 'hex'));
create table if not exists public.song_keys (key_hash text primary key);
create table if not exists public.songs (
  id     uuid primary key,
  title  text not null,
  artist text not null default '',
  cut    real not null,                      -- скільки секунд від початку грає навпаки
  dur    real not null,
  peaks  json not null default '[]',
  audio  text not null,                      -- MP3 у base64
  added  timestamptz not null default now()
);

create table if not exists public.tugs (
  code     text primary key references public.events(code) on delete cascade,
  round    int not null default 0,
  state    text not null default 'lobby',    -- lobby | run | done
  start_at timestamptz not null default now(),
  winner   text not null default '',         -- l | r
  wins_l   int not null default 0,
  wins_r   int not null default 0
);

create table if not exists public.tuggers (
  code     text not null references public.events(code) on delete cascade,
  id       uuid not null,                    -- секрет телефона, екрану не віддається
  n        bigint generated always as identity,
  name     text not null,
  team     text not null,
  score    real not null default 0,          -- «секунди тягнення на повну силу» від старту
  level    real not null default 0,
  seen     timestamptz not null default now(),
  kicked   boolean not null default false,
  primary key (code, id)
) with (fillfactor = 60);

create table if not exists public.milkings (
  code     text primary key references public.events(code) on delete cascade,
  round    int not null default 0,
  state    text not null default 'lobby',    -- lobby | run | done
  start_at timestamptz not null default now(),
  target   real not null default 10          -- скільки літрів треба надоїти
);

create table if not exists public.milkers (
  code     text not null references public.events(code) on delete cascade,
  id       uuid not null,                    -- секрет телефона, екрану не віддається
  n        bigint generated always as identity,
  name     text not null,
  look     int not null default 0,           -- яка коза дісталася
  score    real not null default 0,          -- надоєно літрів
  mood     real not null default 0,          -- настрій кози 0…1
  streak   int not null default 0,           -- найдовша серія без помилок
  oops     int not null default 0,           -- скільки разів коза образилася
  seen     timestamptz not null default now(),
  fin      timestamptz,
  kicked   boolean not null default false,
  primary key (code, id)
) with (fillfactor = 60);

create table if not exists public.bags (
  code      text primary key references public.events(code) on delete cascade,
  round     int not null default 0,
  picked    bigint,                          -- кого обрано; null: торбинка чекає
  reveal_at timestamptz not null default now()
);

create table if not exists public.bag_names (
  code     text not null references public.events(code) on delete cascade,
  id       uuid not null,                    -- секрет телефона, екрану не віддається
  n        bigint generated always as identity,
  name     text not null,
  seen     timestamptz not null default now(),
  won      int,                              -- у якому витягуванні обрано востаннє
  kicked   boolean not null default false,
  primary key (code, id)
) with (fillfactor = 60);

alter table public.events enable row level security;
alter table public.photos enable row level security;
alter table public.access_codes enable row level security;
alter table public.access_devices enable row level security;
alter table public.orders enable row level security;
alter table public.races  enable row level security;
alter table public.racers enable row level security;
alter table public.wishes enable row level security;
alter table public.bags enable row level security;
alter table public.bag_names enable row level security;
alter table public.milkings enable row level security;
alter table public.milkers enable row level security;
alter table public.tugs enable row level security;
alter table public.tuggers enable row level security;
alter table public.songs enable row level security;
alter table public.song_keys enable row level security;
revoke all on public.events, public.access_codes, public.access_devices, public.orders, public.photos, public.races, public.racers, public.wishes, public.songs, public.song_keys, public.tugs, public.tuggers, public.milkings, public.milkers, public.bags, public.bag_names from anon, authenticated;

create or replace function public.fy_is_host(p_code text, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    where e.code = p_code
      and e.key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
      and e.until > now()                    -- строк коду минув: ведучий більше нічого не запустить
  );
$$;

drop function if exists public.fy_create_event(text);   -- раніше захід міг створити будь-хто

-- Перевіряє код і за потреби активує його для цього браузера: одноразовий на 7 днів, спільний до його загального строку.
-- events у відповіді — скільки заходів уже створено за кодом, а для спільного коду скільки створено в цьому браузері.
create or replace function public.fy_access_use(p_access text, p_device text, p_activate boolean) returns public.access_codes
language plpgsql volatile security definer set search_path = '' as $$
declare a public.access_codes; v_device text := encode(sha256(convert_to(coalesce(p_device, ''), 'UTF8')), 'hex');
begin
  if length(coalesce(p_device, '')) < 20 then raise exception 'no_device'; end if;
  select * into a from public.access_codes
    where code_hash = encode(sha256(convert_to(regexp_replace(coalesce(p_access, ''), '[^0-9]', '', 'g'), 'UTF8')), 'hex') for update;
  if not found then raise exception 'bad_access'; end if;
  if a.seats is not null then
    if a.until <= now() then raise exception 'access_expired'; end if;
    select d.events into a.events from public.access_devices d where d.code_hash = a.code_hash and d.device = v_device;
    if not found then
      if (select count(*) from public.access_devices d where d.code_hash = a.code_hash) >= a.seats then raise exception 'access_full'; end if;
      if p_activate then insert into public.access_devices (code_hash, device) values (a.code_hash, v_device); end if;
      a.events := 0;
    end if;
    return a;
  end if;
  if a.used_at is null then
    if p_activate then
      update public.access_codes set device = v_device, used_at = now(), until = now() + interval '7 days'
        where code_hash = a.code_hash returning * into a;
    end if;
  elsif a.device <> v_device then raise exception 'access_used';
  elsif a.until <= now() then raise exception 'access_expired';
  end if;
  return a;
end $$;

create or replace function public.fy_open_event(p_access text, p_device text, p_title text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  a public.access_codes;
  v_code text;
  v_key  text := replace(gen_random_uuid()::text, '-', '');
  v_raw  bytea;
begin
  a := public.fy_access_use(p_access, p_device, true);
  if a.events >= 10 then raise exception 'access_events'; end if;
  update public.access_codes set events = events + 1 where code_hash = a.code_hash;
  update public.access_devices set events = events + 1
    where code_hash = a.code_hash and device = encode(sha256(convert_to(p_device, 'UTF8')), 'hex');
  -- фото гостей не зберігаються вічно
  delete from public.events where created_at < now() - interval '30 days';
  loop
    v_raw := uuid_send(gen_random_uuid());
    v_code := '';
    for i in 0..5 loop
      v_code := v_code || substr(alphabet, 1 + get_byte(v_raw, i) % length(alphabet), 1);
    end loop;
    exit when not exists (select 1 from public.events where code = v_code);
  end loop;
  insert into public.events (code, key_hash, title, game, until)
  values (v_code, encode(sha256(convert_to(v_key, 'UTF8')), 'hex'),
          coalesce(nullif(left(trim(p_title), 60), ''), 'Корпоратив'), 'lobby', a.until);
  return json_build_object('code', v_code, 'key', v_key, 'until', extract(epoch from a.until));
end $$;

create or replace function public.fy_get_event(p_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', title, 'game', game, 'prompt', prompt) from public.events where code = p_code;
$$;

create or replace function public.fy_add_photo(
  p_code text, p_id uuid, p_name text, p_image text, p_device text
) returns json
language plpgsql volatile security definer set search_path = '' as $$
begin
  if length(p_image) > 400000 or p_image !~ '^/9j/[A-Za-z0-9+/]+=*$' then
    raise exception 'bad_image';
  end if;
  -- Блокування рядка події шикує вставки в чергу, тож seq з'являється строго за порядком
  -- і екран, що питає «що нового після N», не пропустить жодного фото.
  perform 1 from public.events where code = p_code for update;
  if not found then raise exception 'no_event'; end if;

  -- повторна відправка того самого фото після обриву зв'язку
  if exists (select 1 from public.photos where id = p_id) then
    return json_build_object('ok', true);
  end if;
  if (select count(*) from public.photos where code = p_code) >= 600 then
    raise exception 'tree_full';
  end if;
  if (select count(*) from public.photos where code = p_code and device = left(p_device, 40)) >= 20 then
    raise exception 'device_limit';
  end if;
  insert into public.photos (id, code, name, image, device)
  values (p_id, p_code, left(trim(coalesce(p_name, '')), 24), p_image, left(coalesce(p_device, ''), 40));
  return json_build_object('ok', true);
end $$;

-- Нові фото після p_after + загальна кількість (щоб екран помітив видалення).
create or replace function public.fy_list_photos(p_code text, p_key text, p_after bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  return json_build_object(
    'total', (select count(*) from public.photos where code = p_code),
    'photos', coalesce((
      select json_agg(json_build_object('id', t.id, 'seq', t.seq, 'name', t.name, 'image', t.image) order by t.seq)
      from (select * from public.photos where code = p_code and seq > p_after order by seq limit 12) t
    ), '[]'::json));
end $$;

create or replace function public.fy_photo_ids(p_code text, p_key text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  return coalesce((select json_agg(id) from public.photos where code = p_code), '[]'::json);
end $$;

create or replace function public.fy_delete_photo(p_code text, p_key text, p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  delete from public.photos where code = p_code and id = p_id;
end $$;

create or replace function public.fy_clear_event(p_code text, p_key text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  delete from public.photos where code = p_code;
end $$;

create or replace function public.fy_delete_event(p_code text, p_key text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  delete from public.events where code = p_code;
end $$;

create or replace function public.fy_set_game(p_code text, p_key text, p_game text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  if p_game not in ('lobby', 'tree', 'race', 'wish', 'song', 'tug', 'light', 'goat', 'bag') then raise exception 'bad_game'; end if;
  update public.events set game = p_game where code = p_code and game <> p_game;
end $$;

/* ---------- Гучні гонки ---------- */

-- Скільки балів треба до фінішу. Хто кричить на 65% гучності, доїде рівно за обраний час.
create or replace function public.fy_race_target(p_seconds int) returns real
language sql immutable set search_path = '' as $$ select (p_seconds * 0.65)::real $$;

create or replace function public.fy_race_join(p_code text, p_id uuid, p_name text, p_look int) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 16);
begin
  if v_name = '' then raise exception 'no_name'; end if;
  if not exists (select 1 from public.events where code = p_code) then raise exception 'no_event'; end if;
  if exists (select 1 from public.racers where code = p_code and id = p_id and kicked) then raise exception 'kicked'; end if;
  if not exists (select 1 from public.racers where code = p_code and id = p_id)
     and (select count(*) from public.racers where code = p_code) >= 300 then raise exception 'race_full'; end if;
  insert into public.racers (code, id, name, look) values (p_code, p_id, v_name, abs(coalesce(p_look, 0) % 1000))
  on conflict (code, id) do update set name = excluded.name, look = excluded.look, seen = now();
  return json_build_object('ok', true);
end $$;

-- Один запит телефона: надсилає свій результат і дізнається, що відбувається в гонці.
-- p_score — сума від старту, а не приріст: загублений або повторений запит нічого не псує.
create or replace function public.fy_race_tick(p_code text, p_id uuid, p_round int, p_score real, p_level real) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_game text; r public.races; me public.racers; v_run real; v_target real; v_total int; v_place int;
begin
  select game into v_game from public.events where code = p_code;
  if not found then raise exception 'no_event'; end if;
  select * into r from public.races where code = p_code;
  if not found then r.round := 0; r.state := 'lobby'; r.start_at := now(); r.seconds := 60; end if;
  v_run := extract(epoch from now() - r.start_at);
  v_target := public.fy_race_target(r.seconds);

  if r.state = 'run' and p_round = r.round and v_run > 0 then
    -- за секунду не можна накричати більше ніж на секунду
    update public.racers t set
      seen = now(), level = least(1, greatest(0, p_level)),
      score = greatest(t.score, least(p_score, v_run::real + 0.5, v_target)),
      fin = case when least(p_score, v_run::real + 0.5) >= v_target then now() end
    where t.code = p_code and t.id = p_id and not t.kicked and t.fin is null
      and p_score <> 'NaN'::real and p_level <> 'NaN'::real;
  else
    update public.racers t set seen = now(), level = case when p_level between 0 and 1 then p_level else 0 end
    where t.code = p_code and t.id = p_id;
  end if;

  select * into me from public.racers where code = p_code and id = p_id;
  select count(*), 1 + count(*) filter (where (me.fin is null and t.fin is not null)
      or (me.fin is not null and (t.fin < me.fin or (t.fin = me.fin and t.n < me.n)))
      or (me.fin is null and t.fin is null and (t.score > me.score or (t.score = me.score and t.n < me.n))))
    into v_total, v_place
    from public.racers t where t.code = p_code and not t.kicked;
  return json_build_object('game', v_game, 'round', r.round, 'state', r.state, 'run', v_run,
    'seconds', r.seconds, 'target', v_target, 'total', v_total, 'joined', me.id is not null,
    'kicked', coalesce(me.kicked, false), 'place', v_place, 'score', me.score, 'finished', me.fin is not null);
end $$;

create or replace function public.fy_race_state(p_code text, p_key text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare r public.races;
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  select * into r from public.races where code = p_code;
  if not found then r.round := 0; r.state := 'lobby'; r.start_at := now(); r.seconds := 60; end if;
  return json_build_object('round', r.round, 'state', r.state, 'seconds', r.seconds,
    'run', extract(epoch from now() - r.start_at), 'target', public.fy_race_target(r.seconds),
    'racers', coalesce((select json_agg(json_build_object('n', t.n, 'name', t.name, 'look', t.look,
        'score', t.score, 'level', t.level, 'fin', extract(epoch from t.fin - r.start_at),
        'on', t.seen > now() - interval '9 seconds') order by t.n)
      from public.racers t where t.code = p_code and not t.kicked), '[]'::json));
end $$;

create or replace function public.fy_race_start(p_code text, p_key text, p_seconds int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  if p_seconds is null or p_seconds not between 20 and 180 then raise exception 'bad_seconds'; end if;
  -- хто закрив сторінку, той не займає доріжку; якщо повернеться, телефон запише його знову
  delete from public.racers where code = p_code and not kicked and seen < now() - interval '45 seconds';
  update public.racers set score = 0, level = 0, fin = null where code = p_code;
  insert into public.races as r (code, round, state, start_at, seconds)
  values (p_code, 1, 'run', now() + interval '6 seconds', p_seconds)
  on conflict (code) do update set round = r.round + 1, state = 'run', start_at = excluded.start_at, seconds = excluded.seconds;
end $$;

-- 'done': показати переможців; 'lobby': зібрати гравців на нову гонку.
create or replace function public.fy_race_stop(p_code text, p_key text, p_state text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  if p_state not in ('done', 'lobby') then raise exception 'bad_state'; end if;
  update public.races set state = p_state where code = p_code;
end $$;

create or replace function public.fy_race_kick(p_code text, p_key text, p_n bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  update public.racers set kicked = true where code = p_code and n = p_n;
end $$;

/* ---------- Небо побажань ---------- */

create or replace function public.fy_set_prompt(p_code text, p_key text, p_prompt text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  update public.events set prompt = left(trim(regexp_replace(coalesce(p_prompt, ''), '\s+', ' ', 'g')), 90) where code = p_code;
end $$;

create or replace function public.fy_add_wish(p_code text, p_id uuid, p_body text, p_name text, p_device text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_body text := left(trim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g')), 60);
begin
  if v_body = '' then raise exception 'empty_wish'; end if;
  perform 1 from public.events where code = p_code for update;   -- черга, як у фото: екран нічого не пропустить
  if not found then raise exception 'no_event'; end if;
  if exists (select 1 from public.wishes where id = p_id) then return json_build_object('ok', true); end if;
  if (select count(*) from public.wishes where code = p_code) >= 600 then raise exception 'sky_full'; end if;
  if (select count(*) from public.wishes where code = p_code and device = left(p_device, 40)) >= 10 then raise exception 'device_limit'; end if;
  insert into public.wishes (id, code, body, name, device)
  values (p_id, p_code, v_body, left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 24), left(coalesce(p_device, ''), 40));
  return json_build_object('ok', true);
end $$;

-- Нові побажання після p_after; ids повертається, коли екран знає не ту кількість (щось видалили).
create or replace function public.fy_list_wishes(p_code text, p_key text, p_after bigint, p_known int) returns json
language plpgsql stable security definer set search_path = '' as $$
declare v_total int; v_new int;
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  select count(*), count(*) filter (where seq > p_after) into v_total, v_new from public.wishes where code = p_code;
  return json_build_object('total', v_total,
    'wishes', coalesce((select json_agg(json_build_object('id', w.id, 'seq', w.seq, 'body', w.body, 'name', w.name) order by w.seq)
      from public.wishes w where w.code = p_code and w.seq > p_after), '[]'::json),
    'ids', case when v_total - v_new <> p_known then coalesce((select json_agg(w.id) from public.wishes w where w.code = p_code), '[]'::json) end);
end $$;

-- p_ids = null: прибрати всі.
create or replace function public.fy_delete_wishes(p_code text, p_key text, p_ids uuid[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  delete from public.wishes where code = p_code and (p_ids is null or id = any(p_ids));
end $$;

/* ---------- Пісня навпаки: закрита бібліотека ---------- */

create or replace function public.fy_song_check(p_lib text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.song_keys where key_hash = encode(sha256(convert_to(coalesce(p_lib, ''), 'UTF8')), 'hex')) then
    raise exception 'bad_lib';
  end if;
end $$;

drop function if exists public.fy_song_list(text);
drop function if exists public.fy_song_audio(text, uuid);

create or replace function public.fy_event_songs(p_code text, p_key text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'title', title, 'artist', artist, 'cut', cut, 'dur', dur, 'peaks', peaks) order by added, id) from public.songs), '[]'::json);
end $$;

create or replace function public.fy_event_song(p_code text, p_key text, p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  return (select audio from public.songs where id = p_id);
end $$;

-- Власник: додати коди (sha256 від 12 цифр) і подивитися, які вже використано.
create or replace function public.fy_access_add(p_lib text, p_hashes text[], p_first int) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare v_n int;
begin
  perform public.fy_song_check(p_lib);
  insert into public.access_codes (code_hash, no) select h, p_first + o - 1 from unnest(p_hashes) with ordinality as t(h, o) where h ~ '^[0-9a-f]{64}$'
  on conflict do nothing;
  get diagnostics v_n = row_count; return v_n;
end $$;

-- Власник: створити спільний код або змінити його строк і кількість браузерів. Строк «зараз» закриває код для нових людей.
create or replace function public.fy_access_share(p_lib text, p_hash text, p_no int, p_until timestamptz, p_seats int) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fy_song_check(p_lib);
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or p_until is null or p_until > now() + interval '31 days' or p_seats is null or p_seats not between 1 and 1000 then raise exception 'bad_share'; end if;
  insert into public.access_codes as c (code_hash, no, used_at, until, seats) values (p_hash, p_no, now(), p_until, p_seats)
  on conflict (code_hash) do update set until = excluded.until, seats = excluded.seats where c.seats is not null;
  return found;
end $$;

create or replace function public.fy_access_list(p_lib text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.fy_song_check(p_lib);
  return coalesce((select json_agg(json_build_object('no', no, 'used', used_at, 'until', until, 'events', events, 'seats', seats,
    'people', (select count(*) from public.access_devices d where d.code_hash = c.code_hash)) order by no) from public.access_codes c), '[]'::json);
end $$;

-- Оплата. Перші три функції викликає лише серверна функція pay після перевірки підпису WayForPay.
create or replace function public.fy_order_new(p_ref text, p_key text, p_amount numeric) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_ref !~ '^K[0-9A-Z]{12,30}$' or length(coalesce(p_key, '')) < 32 or p_amount is null or p_amount <= 0 then raise exception 'bad_order'; end if;
  delete from public.orders where status = 'new' and created_at < now() - interval '30 days';
  if (select count(*) from public.orders where status = 'new' and created_at > now() - interval '10 minutes') >= 300 then raise exception 'busy'; end if;
  insert into public.orders (ref, key_hash, amount) values (p_ref, encode(sha256(convert_to(p_key, 'UTF8')), 'hex'), p_amount);
end $$;

-- Повторне повідомлення про ту саму оплату нового коду не створює.
create or replace function public.fy_order_paid(p_ref text, p_amount numeric, p_currency text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare o public.orders; v_code text; v_raw bytea; v_num bigint;
begin
  select * into o from public.orders where ref = p_ref for update;
  if not found then return false; end if;
  if o.status <> 'new' then return o.status = 'paid'; end if;
  if p_currency is distinct from 'UAH' or p_amount is distinct from o.amount then raise exception 'bad_amount'; end if;
  loop
    v_raw := sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())); v_num := 0;
    for i in 0..6 loop v_num := v_num * 256 + get_byte(v_raw, i); end loop;
    v_code := (100000000000 + v_num % 900000000000)::text;
    insert into public.access_codes (code_hash, no) values (encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), 10000 + o.n) on conflict do nothing;
    exit when found;
  end loop;
  update public.orders set status = 'paid', code = v_code, paid_at = now() where ref = p_ref;
  return true;
end $$;

-- Гроші повернуто: невикористаний код зникає, використаний закривається.
create or replace function public.fy_order_refund(p_ref text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare o public.orders; v_hash text;
begin
  select * into o from public.orders where ref = p_ref for update;
  if not found then return false; end if;
  if o.status = 'paid' then
    v_hash := encode(sha256(convert_to(o.code, 'UTF8')), 'hex');
    delete from public.access_codes where code_hash = v_hash and used_at is null;
    update public.access_codes set until = now() where code_hash = v_hash and until > now();
  end if;
  update public.orders set status = 'refunded' where ref = p_ref;
  return true;
end $$;

create or replace function public.fy_order_state(p_ref text, p_key text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('status', status, 'amount', amount, 'code', case when status = 'paid' then code end, 'paid', extract(epoch from paid_at))
  from public.orders where ref = p_ref and key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex');
$$;

create or replace function public.fy_song_put(p_lib text, p_id uuid, p_title text, p_artist text, p_cut real, p_dur real, p_peaks json, p_audio text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fy_song_check(p_lib);
  if length(p_audio) > 4000000 or p_audio !~ '^[A-Za-z0-9+/]+=*$' then raise exception 'bad_audio'; end if;
  if (select count(*) from public.songs) >= 150 then raise exception 'lib_full'; end if;
  insert into public.songs (id, title, artist, cut, dur, peaks, audio)
  values (p_id, left(p_title, 80), left(coalesce(p_artist, ''), 80), p_cut, p_dur, p_peaks, p_audio)
  on conflict (id) do update set title = excluded.title, artist = excluded.artist, cut = excluded.cut, dur = excluded.dur, peaks = excluded.peaks, audio = excluded.audio;
end $$;

create or replace function public.fy_song_drop(p_lib text, p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fy_song_check(p_lib);
  delete from public.songs where id = p_id;
end $$;

/* ---------- Хто кого? (перетягування каната) ---------- */

create or replace function public.fy_tug_join(p_code text, p_id uuid, p_name text, p_team text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 16); v_run boolean;
begin
  if v_name = '' then raise exception 'no_name'; end if;
  if p_team is null or p_team not in ('l', 'r') then raise exception 'no_team'; end if;
  if not exists (select 1 from public.events where code = p_code) then raise exception 'no_event'; end if;
  if exists (select 1 from public.tuggers where code = p_code and id = p_id and kicked) then raise exception 'kicked'; end if;
  if not exists (select 1 from public.tuggers where code = p_code and id = p_id)
     and (select count(*) from public.tuggers where code = p_code) >= 300 then raise exception 'tug_full'; end if;
  v_run := exists (select 1 from public.tugs where code = p_code and state = 'run');
  insert into public.tuggers as t (code, id, name, team) values (p_code, p_id, v_name, p_team)
  -- посеред раунду команду не змінюють
  on conflict (code, id) do update set name = excluded.name, seen = now(), team = case when v_run then t.team else excluded.team end;
  return json_build_object('team', (select team from public.tuggers where code = p_code and id = p_id));
end $$;

create or replace function public.fy_tug_tick(p_code text, p_id uuid, p_round int, p_score real, p_level real) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_game text; r public.tugs; me public.tuggers; v_run real; v_l int; v_r int; v_place int;
begin
  select game into v_game from public.events where code = p_code;
  if not found then raise exception 'no_event'; end if;
  select * into r from public.tugs where code = p_code;
  if not found then r.round := 0; r.state := 'lobby'; r.start_at := now(); r.winner := ''; end if;
  v_run := extract(epoch from now() - r.start_at);
  update public.tuggers t set seen = now(), level = case when p_level between 0 and 1 then p_level else 0 end,
    score = case when r.state = 'run' and p_round = r.round and v_run > 0 and p_score <> 'NaN'::real
      then greatest(t.score, least(p_score, v_run + 0.5)) else t.score end
  where t.code = p_code and t.id = p_id and not t.kicked;
  select * into me from public.tuggers where code = p_code and id = p_id;
  select count(*) filter (where t.team = 'l'), count(*) filter (where t.team = 'r'),
         1 + count(*) filter (where t.team = me.team and (t.score > me.score or (t.score = me.score and t.n < me.n)))
    into v_l, v_r, v_place from public.tuggers t where t.code = p_code and not t.kicked;
  return json_build_object('game', v_game, 'round', r.round, 'state', r.state, 'run', v_run, 'winner', r.winner,
    'l', v_l, 'r', v_r, 'joined', me.id is not null, 'kicked', coalesce(me.kicked, false), 'team', me.team, 'place', v_place, 'score', me.score);
end $$;

create or replace function public.fy_tug_state(p_code text, p_key text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare r public.tugs;
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  select * into r from public.tugs where code = p_code;
  if not found then r.round := 0; r.state := 'lobby'; r.start_at := now(); r.winner := ''; r.wins_l := 0; r.wins_r := 0; end if;
  return json_build_object('round', r.round, 'state', r.state, 'run', extract(epoch from now() - r.start_at), 'winner', r.winner, 'wins', json_build_array(r.wins_l, r.wins_r),
    'players', coalesce((select json_agg(json_build_object('n', t.n, 'name', t.name, 'team', t.team, 'score', t.score, 'level', t.level,
        'on', t.seen > now() - interval '9 seconds') order by t.n)
      from public.tuggers t where t.code = p_code and not t.kicked), '[]'::json));
end $$;

create or replace function public.fy_tug_start(p_code text, p_key text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  delete from public.tuggers where code = p_code and not kicked and seen < now() - interval '45 seconds';
  update public.tuggers set score = 0, level = 0 where code = p_code;
  insert into public.tugs as r (code, round, state, start_at) values (p_code, 1, 'run', now() + interval '6 seconds')
  on conflict (code) do update set round = r.round + 1, state = 'run', start_at = excluded.start_at, winner = '';
end $$;

-- 'done' з переможцем додає очко лише один раз за раунд; 'lobby' повертає до збору команд; 'zero' ще й обнуляє рахунок.
create or replace function public.fy_tug_stop(p_code text, p_key text, p_state text, p_winner text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  if p_state = 'done' and p_winner in ('l', 'r') then
    update public.tugs set state = 'done', winner = p_winner, wins_l = wins_l + (p_winner = 'l')::int, wins_r = wins_r + (p_winner = 'r')::int
    where code = p_code and state = 'run';
  elsif p_state = 'lobby' then update public.tugs set state = 'lobby', winner = '' where code = p_code;
  elsif p_state = 'zero' then update public.tugs set state = 'lobby', winner = '', wins_l = 0, wins_r = 0 where code = p_code;
  else raise exception 'bad_state'; end if;
end $$;

create or replace function public.fy_tug_kick(p_code text, p_key text, p_n bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  update public.tuggers set kicked = true where code = p_code and n = p_n;
end $$;

/* ---------- Вогні вечора (світлове шоу) ---------- */

create or replace function public.fy_light_set(p_code text, p_key text, p_light text, p_tempo int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  -- не швидше 150 змін за хвилину: частіші спалахи небезпечні для людей з епілепсією
  if p_light is null or p_light not in ('party', 'wave', 'stars', 'gold') or p_tempo is null or p_tempo not between 20 and 150 then raise exception 'bad_light'; end if;
  update public.events set light = p_light, tempo = p_tempo where code = p_code;
end $$;

create or replace function public.fy_light_get(p_code text) returns json
language sql volatile security definer set search_path = '' as $$
  select json_build_object('title', title, 'game', game, 'light', light, 'tempo', tempo, 'now', extract(epoch from clock_timestamp())) from public.events where code = p_code;
$$;

/* ---------- Подої козу ---------- */

create or replace function public.fy_goat_join(p_code text, p_id uuid, p_name text, p_look int) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 16);
begin
  if v_name = '' then raise exception 'no_name'; end if;
  if not exists (select 1 from public.events where code = p_code) then raise exception 'no_event'; end if;
  if exists (select 1 from public.milkers where code = p_code and id = p_id and kicked) then raise exception 'kicked'; end if;
  if not exists (select 1 from public.milkers where code = p_code and id = p_id)
     and (select count(*) from public.milkers where code = p_code) >= 300 then raise exception 'farm_full'; end if;
  insert into public.milkers (code, id, name, look) values (p_code, p_id, v_name, abs(coalesce(p_look, 0) % 1000))
  on conflict (code, id) do update set name = excluded.name, look = excluded.look, seen = now();
  return json_build_object('ok', true);
end $$;

-- p_score — усе молоко від старту в літрах: загублений або повторений запит нічого не псує.
create or replace function public.fy_goat_tick(p_code text, p_id uuid, p_round int, p_score real, p_mood real, p_streak int, p_oops int) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_game text; r public.milkings; me public.milkers; v_run real; v_milk real; v_total int; v_place int;
begin
  select game into v_game from public.events where code = p_code;
  if not found then raise exception 'no_event'; end if;
  select * into r from public.milkings where code = p_code;
  if not found then r.round := 0; r.state := 'lobby'; r.start_at := now(); r.target := 10; end if;
  v_run := extract(epoch from now() - r.start_at);
  if r.state = 'run' and p_round = r.round and v_run > 0 and p_score <> 'NaN'::real then
    -- найспритніші пальці дають близько 0,45 л за секунду; більше коза просто не може
    v_milk := least(p_score, v_run * 0.5 + 0.3, r.target);
    update public.milkers t set seen = now(), mood = case when p_mood between 0 and 1 then p_mood else 0 end,
      streak = greatest(t.streak, least(coalesce(p_streak, 0), (v_run * 25)::int)), oops = greatest(t.oops, least(coalesce(p_oops, 0), 9999)),
      score = greatest(t.score, v_milk), fin = case when v_milk >= r.target then now() end
    where t.code = p_code and t.id = p_id and not t.kicked and t.fin is null;
  else
    update public.milkers t set seen = now(), mood = case when p_mood between 0 and 1 then p_mood else 0 end where t.code = p_code and t.id = p_id;
  end if;
  select * into me from public.milkers where code = p_code and id = p_id;
  select count(*), 1 + count(*) filter (where (me.fin is null and t.fin is not null)
      or (me.fin is not null and (t.fin < me.fin or (t.fin = me.fin and t.n < me.n)))
      or (me.fin is null and t.fin is null and (t.score > me.score or (t.score = me.score and t.n < me.n))))
    into v_total, v_place from public.milkers t where t.code = p_code and not t.kicked;
  return json_build_object('game', v_game, 'round', r.round, 'state', r.state, 'run', v_run, 'target', r.target, 'total', v_total,
    'joined', me.id is not null, 'kicked', coalesce(me.kicked, false), 'place', v_place, 'score', me.score, 'finished', me.fin is not null);
end $$;

create or replace function public.fy_goat_state(p_code text, p_key text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare r public.milkings;
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  select * into r from public.milkings where code = p_code;
  if not found then r.round := 0; r.state := 'lobby'; r.start_at := now(); r.target := 10; end if;
  return json_build_object('round', r.round, 'state', r.state, 'target', r.target, 'run', extract(epoch from now() - r.start_at),
    'players', coalesce((select json_agg(json_build_object('n', t.n, 'name', t.name, 'look', t.look, 'score', t.score, 'mood', t.mood,
        'streak', t.streak, 'oops', t.oops, 'fin', extract(epoch from t.fin - r.start_at), 'on', t.seen > now() - interval '9 seconds') order by t.n)
      from public.milkers t where t.code = p_code and not t.kicked), '[]'::json));
end $$;

create or replace function public.fy_goat_start(p_code text, p_key text, p_target real) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  if p_target is null or p_target not between 1 and 50 then raise exception 'bad_target'; end if;
  delete from public.milkers where code = p_code and not kicked and seen < now() - interval '45 seconds';
  update public.milkers set score = 0, mood = 0, streak = 0, oops = 0, fin = null where code = p_code;
  insert into public.milkings as r (code, round, state, start_at, target) values (p_code, 1, 'run', now() + interval '6 seconds', p_target)
  on conflict (code) do update set round = r.round + 1, state = 'run', start_at = excluded.start_at, target = excluded.target;
end $$;

create or replace function public.fy_goat_stop(p_code text, p_key text, p_state text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  if p_state is null or p_state not in ('done', 'lobby') then raise exception 'bad_state'; end if;
  update public.milkings set state = p_state where code = p_code;
end $$;

create or replace function public.fy_goat_kick(p_code text, p_key text, p_n bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  update public.milkers set kicked = true where code = p_code and n = p_n;
end $$;

/* ---------- Торбинка Святого Миколая ---------- */

create or replace function public.fy_bag_join(p_code text, p_id uuid, p_name text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 20);
begin
  if v_name = '' then raise exception 'no_name'; end if;
  if not exists (select 1 from public.events where code = p_code) then raise exception 'no_event'; end if;
  if exists (select 1 from public.bag_names where code = p_code and id = p_id and kicked) then raise exception 'kicked'; end if;
  if not exists (select 1 from public.bag_names where code = p_code and id = p_id)
     and (select count(*) from public.bag_names where code = p_code) >= 500 then raise exception 'bag_full'; end if;
  insert into public.bag_names (code, id, name) values (p_code, p_id, v_name)
  on conflict (code, id) do update set name = excluded.name, seen = now();
  return json_build_object('ok', true);
end $$;

create or replace function public.fy_bag_tick(p_code text, p_id uuid) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_game text; b public.bags; me public.bag_names; v_wait real; v_who text;
begin
  select game into v_game from public.events where code = p_code;
  if not found then raise exception 'no_event'; end if;
  update public.bag_names set seen = now() where code = p_code and id = p_id returning * into me;
  select * into b from public.bags where code = p_code;
  v_wait := extract(epoch from b.reveal_at - now());
  if v_wait <= 0 then select name into v_who from public.bag_names where code = p_code and n = b.picked; end if;
  return json_build_object('game', v_game, 'round', coalesce(b.round, 0), 'drawing', b.picked is not null, 'wait', v_wait,
    'joined', me.id is not null, 'kicked', coalesce(me.kicked, false), 'mine', me.n is not null and b.picked is not distinct from me.n, 'who', v_who, 'won', me.won is not null,
    'total', (select count(*) from public.bag_names where code = p_code and not kicked));
end $$;

create or replace function public.fy_bag_state(p_code text, p_key text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare b public.bags;
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  select * into b from public.bags where code = p_code;
  return json_build_object('round', coalesce(b.round, 0), 'picked', b.picked, 'wait', extract(epoch from b.reveal_at - now()),
    'names', coalesce((select json_agg(json_build_object('n', t.n, 'name', t.name, 'won', t.won, 'on', t.seen > now() - interval '25 seconds') order by t.n)
      from public.bag_names t where t.code = p_code and not t.kicked), '[]'::json));
end $$;

-- Обирає база, а не екран: порівну між усіма, чия сторінка відкрита, бо телефон обраного має засвітитися.
-- p_again: чи можуть обрані раніше трапитися знову.
create or replace function public.fy_bag_draw(p_code text, p_key text, p_again boolean) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_n bigint; v_round int;
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  insert into public.bags (code) values (p_code) on conflict do nothing;
  select round + 1 into v_round from public.bags where code = p_code for update;   -- подвійне натискання не обере двох одразу
  if exists (select 1 from public.bags where code = p_code and picked is not null and reveal_at > now()) then raise exception 'busy'; end if;
  if not exists (select 1 from public.bag_names where code = p_code and not kicked) then raise exception 'empty_bag'; end if;
  if not coalesce(p_again, false) and not exists (select 1 from public.bag_names where code = p_code and not kicked and won is null) then raise exception 'all_won'; end if;
  select n into v_n from public.bag_names
    where code = p_code and not kicked and seen > now() - interval '25 seconds' and (coalesce(p_again, false) or won is null)
    order by gen_random_uuid() limit 1;
  if v_n is null then raise exception 'all_asleep'; end if;
  update public.bags set round = v_round, picked = v_n, reveal_at = now() + interval '7 seconds' where code = p_code;
  update public.bag_names set won = v_round where code = p_code and n = v_n;
  return json_build_object('round', v_round);
end $$;

-- p_all = false: сховати обраного й чекати далі; true: ще й повернути в торбинку всіх обраних.
create or replace function public.fy_bag_reset(p_code text, p_key text, p_all boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  update public.bags set picked = null where code = p_code;
  if p_all then update public.bag_names set won = null where code = p_code; end if;
end $$;

create or replace function public.fy_bag_kick(p_code text, p_key text, p_n bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.fy_is_host(p_code, p_key) then raise exception 'not_host'; end if;
  update public.bag_names set kicked = true where code = p_code and n = p_n;
end $$;

revoke execute on function
  public.fy_is_host(text, text), public.fy_open_event(text, text, text), public.fy_get_event(text),
  public.fy_add_photo(text, uuid, text, text, text), public.fy_list_photos(text, text, bigint),
  public.fy_photo_ids(text, text), public.fy_delete_photo(text, text, uuid),
  public.fy_clear_event(text, text), public.fy_delete_event(text, text),
  public.fy_race_target(int), public.fy_set_game(text, text, text), public.fy_race_join(text, uuid, text, int),
  public.fy_race_tick(text, uuid, int, real, real), public.fy_race_state(text, text),
  public.fy_race_start(text, text, int), public.fy_race_stop(text, text, text), public.fy_race_kick(text, text, bigint),
  public.fy_set_prompt(text, text, text), public.fy_add_wish(text, uuid, text, text, text),
  public.fy_list_wishes(text, text, bigint, int), public.fy_delete_wishes(text, text, uuid[]),
  public.fy_song_check(text), public.fy_access_use(text, text, boolean),
  public.fy_event_songs(text, text), public.fy_event_song(text, text, uuid), public.fy_song_drop(text, uuid),
  public.fy_access_add(text, text[], int), public.fy_access_list(text), public.fy_access_share(text, text, int, timestamptz, int),
  public.fy_song_put(text, uuid, text, text, real, real, json, text),
  public.fy_tug_join(text, uuid, text, text), public.fy_tug_tick(text, uuid, int, real, real), public.fy_tug_state(text, text),
  public.fy_tug_start(text, text), public.fy_tug_stop(text, text, text, text), public.fy_tug_kick(text, text, bigint),
  public.fy_light_set(text, text, text, int), public.fy_light_get(text),
  public.fy_goat_join(text, uuid, text, int), public.fy_goat_tick(text, uuid, int, real, real, int, int), public.fy_goat_state(text, text),
  public.fy_goat_start(text, text, real), public.fy_goat_stop(text, text, text), public.fy_goat_kick(text, text, bigint),
  public.fy_bag_join(text, uuid, text), public.fy_bag_tick(text, uuid), public.fy_bag_state(text, text),
  public.fy_bag_draw(text, text, boolean), public.fy_bag_reset(text, text, boolean), public.fy_bag_kick(text, text, bigint)
from public, anon, authenticated;

revoke execute on function
  public.fy_order_new(text, text, numeric), public.fy_order_paid(text, numeric, text), public.fy_order_refund(text), public.fy_order_state(text, text)
from public, anon, authenticated;
grant execute on function
  public.fy_order_new(text, text, numeric), public.fy_order_paid(text, numeric, text), public.fy_order_refund(text), public.fy_order_state(text, text)
to service_role;
grant execute on function public.fy_order_state(text, text) to anon;

grant execute on function
  public.fy_open_event(text, text, text), public.fy_get_event(text),
  public.fy_add_photo(text, uuid, text, text, text), public.fy_list_photos(text, text, bigint),
  public.fy_photo_ids(text, text), public.fy_delete_photo(text, text, uuid),
  public.fy_clear_event(text, text), public.fy_delete_event(text, text),
  public.fy_set_game(text, text, text), public.fy_race_join(text, uuid, text, int),
  public.fy_race_tick(text, uuid, int, real, real), public.fy_race_state(text, text),
  public.fy_race_start(text, text, int), public.fy_race_stop(text, text, text), public.fy_race_kick(text, text, bigint),
  public.fy_set_prompt(text, text, text), public.fy_add_wish(text, uuid, text, text, text),
  public.fy_list_wishes(text, text, bigint, int), public.fy_delete_wishes(text, text, uuid[]),
  public.fy_event_songs(text, text), public.fy_event_song(text, text, uuid), public.fy_song_drop(text, uuid),
  public.fy_access_add(text, text[], int), public.fy_access_list(text), public.fy_access_share(text, text, int, timestamptz, int),
  public.fy_song_put(text, uuid, text, text, real, real, json, text),
  public.fy_tug_join(text, uuid, text, text), public.fy_tug_tick(text, uuid, int, real, real), public.fy_tug_state(text, text),
  public.fy_tug_start(text, text), public.fy_tug_stop(text, text, text, text), public.fy_tug_kick(text, text, bigint),
  public.fy_light_set(text, text, text, int), public.fy_light_get(text),
  public.fy_goat_join(text, uuid, text, int), public.fy_goat_tick(text, uuid, int, real, real, int, int), public.fy_goat_state(text, text),
  public.fy_goat_start(text, text, real), public.fy_goat_stop(text, text, text), public.fy_goat_kick(text, text, bigint),
  public.fy_bag_join(text, uuid, text), public.fy_bag_tick(text, uuid), public.fy_bag_state(text, text),
  public.fy_bag_draw(text, text, boolean), public.fy_bag_reset(text, text, boolean), public.fy_bag_kick(text, text, bigint)
to anon;

notify pgrst, 'reload schema';
