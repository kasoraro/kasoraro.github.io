-- Design room na nuvem (Supabase)
-- Cole tudo no "SQL Editor" do projeto e clique em Run. Pode rodar de novo sem estragar nada.

-- 1. quem pode usar: só quem estiver nesta lista
create table if not exists public.donos (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.donos enable row level security;
drop policy if exists "ver a si mesmo" on public.donos;
create policy "ver a si mesmo" on public.donos for select to authenticated using (user_id = auth.uid());

create or replace function public.e_dono() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.donos where user_id = auth.uid()) $$;

-- 2. dados do design room: uma linha por chave do navegador (dr.boards, dr.board.<id>, dr.lang, dr.guarda, dr.autoral)
--    valor = o texto exato guardado no navegador; null = apagado
create table if not exists public.dados (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  chave text not null,
  valor text,
  atualizado timestamptz not null default now(),
  primary key (user_id, chave)
);
create index if not exists dados_atualizado on public.dados (user_id, atualizado);
alter table public.dados enable row level security;
drop policy if exists "dono lê e grava" on public.dados;
create policy "dono lê e grava" on public.dados for all to authenticated
  using (user_id = auth.uid() and public.e_dono())
  with check (user_id = auth.uid() and public.e_dono());

create or replace function public.dados_hora() returns trigger language plpgsql as
$$ begin new.atualizado := clock_timestamp(); return new; end $$;
drop trigger if exists dados_hora on public.dados;
create trigger dados_hora before insert or update on public.dados
  for each row execute function public.dados_hora();

-- 3. pasta privada de arquivos: imagens importadas (img/), acervo (acervo/), backups (backup/)
insert into storage.buckets (id, name, public)
values ('design-room', 'design-room', false)
on conflict (id) do update set public = false;

drop policy if exists "design room: dono" on storage.objects;
create policy "design room: dono" on storage.objects for all to authenticated
  using (bucket_id = 'design-room' and public.e_dono())
  with check (bucket_id = 'design-room' and public.e_dono());

-- 4. porta fechada: a PRIMEIRA conta que entrar fica sendo a conta do design room; qualquer conta nova depois disso é recusada.
--    (Por isso o primeiro login tem que ser o seu, logo depois de ligar a nuvem.)
create or replace function public.so_um_dono() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  if exists (select 1 from public.donos) then
    raise exception 'design room: cadastro fechado';
  end if;
  return new;
end $$;
create or replace function public.primeiro_dono() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  insert into public.donos (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists so_um_dono on auth.users;
create trigger so_um_dono before insert on auth.users for each row execute function public.so_um_dono();
drop trigger if exists primeiro_dono on auth.users;
create trigger primeiro_dono after insert on auth.users for each row execute function public.primeiro_dono();

-- Se algum dia precisar trocar de conta do Google, rode no SQL Editor:
--   delete from public.donos;   -- e entre com a conta nova
