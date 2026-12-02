-- Leilão Oficial — migração 010: declaração do arrematante vencedor pelo admin.
-- Execute no SQL Editor do Supabase DEPOIS das migrações anteriores.

-- 1) Colunas na tabela lots para registrar o vencedor confirmado.
alter table public.lots add column if not exists winner_id uuid references public.profiles(id);
alter table public.lots add column if not exists winner_amount numeric(14,2);
alter table public.lots add column if not exists winner_at timestamptz;

-- 2) Função para o admin declarar o vencedor de um lote.
--    Aceita qualquer user_id que tenha dado lance ativo no lote.
--    Se já houver vencedor, substitui (caso de desistência).
create or replace function public.admin_set_winner(p_lot_id bigint, p_user_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bid public.bids;
  v_lot public.lots;
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores.' using errcode = '42501';
  end if;

  select * into v_lot from public.lots where id = p_lot_id;
  if not found then
    raise exception 'Lote não encontrado.' using errcode = 'P0002';
  end if;

  select * into v_bid from public.bids
    where lot_id = p_lot_id and user_id = p_user_id and status = 'active'
    order by amount desc limit 1;
  if not found then
    raise exception 'Este usuário não tem lance ativo neste lote.' using errcode = '22023';
  end if;

  update public.lots
    set winner_id = p_user_id,
        winner_amount = v_bid.amount,
        winner_at = now()
  where id = p_lot_id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
  values (
    auth.uid(),
    'lot.winner_set',
    'lots',
    p_lot_id::text,
    jsonb_build_object('winner_id', p_user_id, 'amount', v_bid.amount, 'previous_winner', v_lot.winner_id)
  );

  return json_build_object('winner_id', p_user_id, 'amount', v_bid.amount);
end;
$$;
revoke all on function public.admin_set_winner(bigint, uuid) from public;
grant execute on function public.admin_set_winner(bigint, uuid) to authenticated;

-- 3) Função para o admin remover o vencedor (desfazer a confirmação).
create or replace function public.admin_clear_winner(p_lot_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores.' using errcode = '42501';
  end if;
  update public.lots set winner_id = null, winner_amount = null, winner_at = null where id = p_lot_id;
end;
$$;
revoke all on function public.admin_clear_winner(bigint) from public;
grant execute on function public.admin_clear_winner(bigint) to authenticated;

-- 4) Função pública para o arrematante ver seus lotes ganhos.
create or replace function public.my_wins()
returns table (
  lot_id bigint,
  lot_n text,
  lot_title text,
  auction_label text,
  amount numeric,
  won_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Faça login.' using errcode = '42501';
  end if;
  return query
    select l.id, l.n, l.title, l.auction_label, l.winner_amount, l.winner_at
    from public.lots l
    where l.winner_id = auth.uid()
    order by l.winner_at desc;
end;
$$;
revoke all on function public.my_wins() from public;
grant execute on function public.my_wins() to authenticated;

-- 5) Histórico de lances de um lote (para o admin escolher outro vencedor).
--    Retorna todos os lances ativos do lote, do maior para o menor.
create or replace function public.admin_lot_bids(p_lot_id bigint)
returns table (
  bid_id bigint,
  user_id uuid,
  amount numeric,
  created_at timestamptz,
  user_name text,
  user_email text,
  user_cpf text,
  user_phone text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores.' using errcode = '42501';
  end if;
  return query
    select b.id, b.user_id, b.amount, b.created_at,
           p.name, p.email, p.cpf, p.phone
    from public.bids b
    join public.profiles p on p.id = b.user_id
    where b.lot_id = p_lot_id and b.status = 'active'
    order by b.amount desc, b.created_at asc;
end;
$$;
revoke all on function public.admin_lot_bids(bigint) from public;
grant execute on function public.admin_lot_bids(bigint) to authenticated;

notify pgrst, 'reload schema';
