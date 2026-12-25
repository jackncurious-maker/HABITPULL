-- Expo quests are independent of legacy tasks. No user data is included here.
alter table public.user_cards add column current_xp integer not null default 0
  check (current_xp >= 0);
update public.user_cards
set current_xp = 100 * (level - 1) * (level - 1)
where level > 1;

create table public.habit_quests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  frequency text not null check (frequency in ('one_time', 'daily', 'weekly')),
  category public.category_type not null,
  card_id bigint unique references public.user_cards(id) on delete set null,
  starts_at timestamptz not null check (isfinite(starts_at)),
  reminder_enabled boolean not null default true,
  last_completed_at timestamptz,
  revision integer not null default 1 check (revision > 0),
  legacy_task_id bigint unique,
  created_at timestamptz not null default now()
);
create index habit_quests_player_start on public.habit_quests(user_id, starts_at);
alter table public.habit_quests enable row level security;
revoke all on table public.habit_quests from public, anon, authenticated;
grant select, delete on public.habit_quests to authenticated;
grant insert (title,frequency,category,card_id,starts_at,reminder_enabled)
  on public.habit_quests to authenticated;
grant update (title,frequency,category,card_id,starts_at,reminder_enabled,revision)
  on public.habit_quests to authenticated;

create policy "Players manage their own quests" on public.habit_quests
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (card_id is null or exists (
      select 1 from public.user_cards c
      where c.id = habit_quests.card_id and c.user_id = (select auth.uid())
    ))
  );

-- Only this transition can write last_completed_at. Lock the occurrence before
-- calculating rewards so two submissions with the same revision cannot both win.
create function public.complete_habit_quest(p_id uuid, p_revision integer, p_zone text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  player uuid := auth.uid();
  q public.habit_quests%rowtype;
  owned public.user_cards%rowtype;
  stamp timestamptz := statement_timestamp();
  today date;
  last_day date;
  xp integer;
  coins_now integer;
  level_now integer;
  card_xp integer;
  card_level integer;
  bonus integer := 0;
  base_bonus integer;
begin
  if player is null or p_zone is null or length(p_zone) > 80 then
    raise exception 'invalid_player_or_zone';
  end if;
  today := (stamp at time zone p_zone)::date;
  select * into q from public.habit_quests
    where id = p_id and user_id = player for update;
  if not found or q.revision is distinct from p_revision then
    raise exception 'quest_changed';
  end if;
  last_day := (q.last_completed_at at time zone p_zone)::date;
  if (q.frequency = 'one_time' and
        (last_day is not null or (q.starts_at at time zone p_zone)::date < today))
     or (q.frequency <> 'one_time' and
        ((q.starts_at at time zone p_zone)::date > today or
         today < last_day + case when q.frequency = 'weekly' then 7 else 1 end)) then
    raise exception 'quest_unavailable';
  end if;

  if q.card_id is not null then
    select * into owned from public.user_cards
      where id = q.card_id and user_id = player for update;
    if not found then raise exception 'card_unavailable'; end if;
    select c.bonus_value into base_bonus from public.characters_cards c
      where c.id = owned.avatar_id and c.category = q.category and c.bonus_type = 'coins_boost';
    if found then
      bonus := greatest(0, coalesce(base_bonus,0)) + greatest(0, owned.level - 1);
      card_xp := greatest(owned.current_xp, 100 * greatest(0, owned.level-1)^2)::integer + 50;
      card_level := floor(sqrt(card_xp) / 10)::integer + 1;
      update public.user_cards set current_xp = card_xp, level = card_level
        where id = owned.id and user_id = player;
    end if;
  end if;

  update public.profiles p set
    coins = coalesce(p.coins,0) + 50 + bonus,
    total_xp = coalesce(p.total_xp,0) + 50,
    level = floor(sqrt(coalesce(p.total_xp,0) + 50) / 10)::integer + 1
  where p.user_id = player returning p.total_xp, p.coins, p.level into xp, coins_now, level_now;
  if not found then raise exception 'missing_profile'; end if;

  update public.habit_quests set last_completed_at = stamp, revision = q.revision + 1,
    card_id = case when q.frequency = 'one_time' then null else q.card_id end
  where id = q.id and user_id = player;

  return jsonb_build_object('total_xp',xp,'level',level_now,'coins',coins_now,
    'bonus',bonus,'card_xp',card_xp,'card_level',card_level,'completed_at',stamp);
end;
$$;
revoke all on function public.complete_habit_quest(uuid,integer,text) from public, anon, authenticated;
grant execute on function public.complete_habit_quest(uuid,integer,text) to authenticated;
