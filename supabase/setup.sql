-- Фотоялинка: уся серверна частина. Виконати один раз у Supabase → SQL Editor.
-- Повторний запуск безпечний: дані не зникнуть.
--
-- Таблиці закриті повністю (RLS без жодної політики). Сайт працює лише через функції нижче:
--   гість знає код події       → бачить назву й додає фото;
--   ведучий знає ще й ключ     → бачить фото, прибирає їх, очищає ялинку.

create table if not exists public.events (
  code       text primary key,
  key_hash   text not null,
  title      text not null,
  created_at timestamptz not null default now()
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

alter table public.events enable row level security;
alter table public.photos enable row level security;
revoke all on public.events, public.photos from anon, authenticated;

create or replace function public.fy_is_host(p_code text, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    where e.code = p_code
      and e.key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  );
$$;

create or replace function public.fy_create_event(p_title text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
  v_key  text := replace(gen_random_uuid()::text, '-', '');
  v_raw  bytea;
begin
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
  insert into public.events (code, key_hash, title)
  values (v_code, encode(sha256(convert_to(v_key, 'UTF8')), 'hex'),
          coalesce(nullif(left(trim(p_title), 60), ''), 'Фотоялинка'));
  return json_build_object('code', v_code, 'key', v_key);
end $$;

create or replace function public.fy_get_event(p_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('title', title) from public.events where code = p_code;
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

revoke execute on function
  public.fy_is_host(text, text), public.fy_create_event(text), public.fy_get_event(text),
  public.fy_add_photo(text, uuid, text, text, text), public.fy_list_photos(text, text, bigint),
  public.fy_photo_ids(text, text), public.fy_delete_photo(text, text, uuid),
  public.fy_clear_event(text, text), public.fy_delete_event(text, text)
from public, anon, authenticated;

grant execute on function
  public.fy_create_event(text), public.fy_get_event(text),
  public.fy_add_photo(text, uuid, text, text, text), public.fy_list_photos(text, text, bigint),
  public.fy_photo_ids(text, text), public.fy_delete_photo(text, text, uuid),
  public.fy_clear_event(text, text), public.fy_delete_event(text, text)
to anon;

notify pgrst, 'reload schema';
