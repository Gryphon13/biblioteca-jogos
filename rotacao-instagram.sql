-- A chave de abertura permanece fora do banco, nos segredos da função.
alter table public.ug_ig_access
  add column sealed text,
  add column rotation text,
  add column attempted_at timestamptz,
  add column renewed_at timestamptz;
