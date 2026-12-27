-- Só na instalação vazia, após 04-agenda. Nunca substituir configurações existentes.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('ug-posts','ug-posts',false,2097152,array['image/jpeg']),
 ('covers','covers',true,5242880,array['image/jpeg','image/png','image/webp'])
 on conflict (id) do nothing;
insert into private.cp_health(singleton,heartbeat) values(true,null) on conflict do nothing;
insert into private.ug_letter_health(singleton,ready) values(true,false) on conflict do nothing;
insert into private.ug_letter_sender(singleton,email,authenticated) values(true,'carta@universogryphon.com.br',false) on conflict do nothing;
insert into public.ug_link_service(id,ready) values(true,false) on conflict do nothing;
insert into public.ug_price_runs(id) values(true) on conflict do nothing;
insert into public.ug_ig_access(profile) values ('universo.gryphon'),('fabiosouza.psi') on conflict do nothing;
commit;
