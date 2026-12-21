create table public.ug_story_captions(
  post text primary key references public.ug_divulgacao(id) on delete cascade,
  caption text not null check (length(btrim(caption)) between 1 and 90 and caption !~ '[[:cntrl:]]')
);
alter table public.ug_story_captions enable row level security;
revoke all on public.ug_story_captions from public,anon,authenticated;
grant select,insert(post,caption),update(caption,post) on public.ug_story_captions to authenticated;
create policy ug_owner_story_text on public.ug_story_captions for all to authenticated
  using ((select private.is_library_owner(auth.uid()))) with check ((select private.is_library_owner(auth.uid())));
