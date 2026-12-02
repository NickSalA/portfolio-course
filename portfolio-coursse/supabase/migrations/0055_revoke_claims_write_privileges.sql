-- REC-01 / REC-07 QA finding: 0050_claims_model_and_rls.sql revoked table privileges
-- from public and anon, leaving default UPDATE/DELETE/TRUNCATE privileges on
-- authenticated intact. Revoke write privileges explicitly and keep only SELECT/INSERT.
begin;

revoke all on table public.claims from public, anon, authenticated;
grant select, insert on table public.claims to authenticated;

commit;
