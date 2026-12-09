alter table public.strength_exercises add column device text not null default 'Sonstige'
check(device in ('Maschine','Kabelzug','Kurzhantel','Langhantel','Körpergewicht','Sonstige'));
grant insert(device),update(device) on public.strength_exercises to authenticated;
