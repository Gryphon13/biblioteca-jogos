-- Somente para o PostgreSQL descartável dos testes. Sem contas ou serviços externos.
create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    grant usage on schema auth to anon, authenticated;
    create schema storage; create table storage.objects(bucket_id text,name text);
    create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
    create schema vault;create view vault.decrypted_secrets as select null::text name,null::text decrypted_secret where false;
    create schema net;create table net._http_response(id bigint,status_code int,content text,timed_out boolean,error_msg text);
    create function net.http_post(url text,body jsonb default null,params jsonb default null,headers jsonb default null,timeout_milliseconds int default 0) returns bigint language plpgsql as $$begin raise exception 'HTTP indisponível';end$$;
    create schema cron;
    create table cron.job(jobid bigint generated always as identity, jobname text unique,schedule text,command text,active boolean default true);
    create function cron.schedule(text,text,text) returns bigint language sql as $$insert into cron.job(jobname,schedule,command) values($1,$2,$3) returning jobid$$;
    create function cron.alter_job(bigint,active boolean) returns void language sql as $$update cron.job set active=$2 where jobid=$1$$;
    create function cron.alter_job(bigint,command text) returns void language sql as $$update cron.job set command=$2 where jobid=$1$$;

create table storage.buckets(id text primary key,name text, public boolean,file_size_limit bigint,allowed_mime_types text[]);

create function cron.alter_job(bigint,schedule text,command text default null,active boolean default null) returns void language sql as $$update cron.job set schedule=$2 where jobid=$1$$;
