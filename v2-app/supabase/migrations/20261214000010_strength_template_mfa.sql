-- Match the global restrictive MFA invariant even if future policies are added.
do $migration$
begin
 create policy health_mfa on public.strength_templates as restrictive for all to authenticated
 using ((select public.health_os_mfa_ok())) with check ((select public.health_os_mfa_ok()));
 create policy health_mfa on public.strength_template_sets as restrictive for all to authenticated
 using ((select public.health_os_mfa_ok())) with check ((select public.health_os_mfa_ok()));
 alter policy template_read on public.strength_templates using(user_id=(select auth.uid()));
 alter policy template_sets_read on public.strength_template_sets using(user_id=(select auth.uid()));
end $migration$;
