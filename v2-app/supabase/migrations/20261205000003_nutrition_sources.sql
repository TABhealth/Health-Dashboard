-- Existing manual snapshots remain valid. External products carry their source identity.
alter function public.health_os_v2_valid_food_items(jsonb) rename to health_os_v2_valid_food_values;
create function public.health_os_v2_valid_food_items(items jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare item jsonb; stripped jsonb := '[]';
begin
 if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) not between 1 and 100 then return false; end if;
 for item in select value from jsonb_array_elements(items) loop
  if item ? 'externalCode' or item ? 'importedAt' then
   if not item ?& array['externalCode','importedAt'] or coalesce(item->>'externalCode','') !~ '^[0-9]{4,24}$'
    or coalesce(item->>'importedAt','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z$' then return false; end if;
  end if;
  stripped := stripped || jsonb_build_array(item - array['externalCode','importedAt']);
 end loop;
 return public.health_os_v2_valid_food_values(stripped);
end $$;
revoke all on function public.health_os_v2_valid_food_items(jsonb) from public,anon,service_role;
grant execute on function public.health_os_v2_valid_food_items(jsonb) to authenticated;
alter table public.nutrition_records drop constraint nutrition_records_items_check,
 add check(public.health_os_v2_valid_food_items(items)),
 add check(kind <> 'estimate' or (jsonb_array_length(items)=1 and items->0->>'unit'='portion' and
 not (items->0 @> '{"kcal":null}' or items->0 @> '{"protein":null}' or items->0 @> '{"carbs":null}' or items->0 @> '{"fat":null}' or items->0 @> '{"sugar":null}' or items->0 @> '{"fibre":null}')));
