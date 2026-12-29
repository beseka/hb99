-- 0010: Sync Google / OAuth display_name and avatar_url into public.profiles
-- Also backfills any existing profile that still has empty or placeholder 'Kullanıcı' name.

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Kullanıcı'
  );
  v_name := left(v_name, 120);

  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), ''),
    ''
  );
  v_avatar := left(v_avatar, 500);

  insert into public.profiles (id, display_name, avatar_path)
  values (new.id, v_name, v_avatar)
  on conflict (id) do update
  set
    display_name = case
      when public.profiles.display_name in ('', 'Kullanıcı') then excluded.display_name
      else public.profiles.display_name
    end,
    avatar_path = case
      when public.profiles.avatar_path = '' then excluded.avatar_path
      else public.profiles.avatar_path
    end;

  insert into public.user_plans (user_id, plan_id)
  values (new.id, 'free')
  on conflict (user_id) do nothing;

  insert into public.reminder_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- Also sync when an existing user links Google or their OAuth metadata updates
create or replace function private.sync_user_metadata_to_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), '')
  );
  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  if v_name is not null or v_avatar is not null then
    update public.profiles
    set
      display_name = case
        when display_name in ('', 'Kullanıcı') and v_name is not null then left(v_name, 120)
        else display_name
      end,
      avatar_path = case
        when avatar_path = '' and v_avatar is not null then left(v_avatar, 500)
        else avatar_path
      end
    where id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_metadata_updated on auth.users;
create trigger on_auth_user_metadata_updated
  after update of raw_user_meta_data on auth.users
  for each row
  execute function private.sync_user_metadata_to_profile();

-- Backfill existing users whose profiles are missing or still have placeholder name
insert into public.profiles (id, display_name, avatar_path)
select
  u.id,
  left(
    coalesce(
      nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
      'Kullanıcı'
    ),
    120
  ),
  left(
    coalesce(
      nullif(trim(u.raw_user_meta_data ->> 'avatar_url'), ''),
      nullif(trim(u.raw_user_meta_data ->> 'picture'), ''),
      ''
    ),
    500
  )
from auth.users u
on conflict (id) do update
set
  display_name = case
    when public.profiles.display_name in ('', 'Kullanıcı') then excluded.display_name
    else public.profiles.display_name
  end,
  avatar_path = case
    when public.profiles.avatar_path = '' then excluded.avatar_path
    else public.profiles.avatar_path
  end;
