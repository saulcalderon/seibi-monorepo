-- SEI-95, SEI-98, SEI-99, SEI-101, SEI-103: what the launch screens keep.
-- Only new columns, each with a default, so the PWA keeps working as it is.

-- «Uso estimado»: how far the person says they drive in a week, in the
-- Vehicle's Odometer measure. `weekly_distance_fixed` once they correct the
-- estimate by hand: it then wins over the Mileage readings.
alter table public.vehicles
  add column weekly_distance integer,
  add column weekly_distance_fixed boolean not null default false,
  add constraint vehicles_weekly_distance_range check (
    weekly_distance is null or (weekly_distance > 0 and weekly_distance <= 10000)
  );

grant update (weekly_distance, weekly_distance_fixed) on table public.vehicles to authenticated;

-- «Posponer 500 km», and «Lo has pospuesto N veces».
alter table public.reminder_states
  add column snoozed_until_reading integer,
  add column snooze_count integer not null default 0,
  add constraint reminder_states_snoozed_until_reading_non_negative check (
    snoozed_until_reading is null or snoozed_until_reading >= 0
  ),
  add constraint reminder_states_snooze_count_non_negative check (snooze_count >= 0);

-- «Repetir cada año».
alter table public.reminders
  add column repeats_yearly boolean not null default false;

-- What the person wants from Seibi (the first run), and how early it tells them.
alter table public.profiles
  add column goals text[] not null default '{}',
  add column notice_distance_km integer not null default 500,
  add column notify_appointments boolean not null default true,
  add constraint profiles_goals_count check (cardinality(goals) <= 10),
  add constraint profiles_notice_distance_km_values check (notice_distance_km in (300, 500, 1000));

grant update (goals, notice_distance_km, notify_appointments) on table public.profiles to authenticated;
