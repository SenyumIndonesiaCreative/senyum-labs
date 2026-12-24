-- 'friend' is shown as "Sahabat Lama": someone who used to look after the house.
alter table public.profiles
  drop constraint profiles_batch_check,
  add constraint profiles_batch_check check (batch ~ '^[1-9][0-9]{0,2}$' or batch in ('home', 'friend'));
