alter table hae_private.tokens drop constraint tokens_kind_check;
alter table hae_private.tokens add check(kind in ('sample','aggregate','aggregate:minute','aggregate:hour','aggregate:week','aggregate:month'));
