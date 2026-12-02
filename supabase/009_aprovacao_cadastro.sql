-- Leilão Oficial — migração 009: aprovação de cadastros pelo admin.
-- Execute no SQL Editor do Supabase DEPOIS das migrações anteriores.

-- 1) Coluna approved: novos cadastros exigem aprovação do admin.
alter table public.profiles add column if not exists approved boolean not null default false;

-- Usuários já existentes ficam aprovados automaticamente.
update public.profiles set approved = true where approved = false;

-- 2) Função para o admin aprovar ou reprovar um cadastro.
create or replace function public.admin_approve_user(p_user_id uuid, p_approved boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores.' using errcode = '42501';
  end if;
  update public.profiles set approved = p_approved where id = p_user_id;
end;
$$;
revoke all on function public.admin_approve_user(uuid, boolean) from public;
grant execute on function public.admin_approve_user(uuid, boolean) to authenticated;

-- 3) place_bid: exige que o cadastro esteja aprovado.
create or replace function public.place_bid(p_lot_id bigint, p_amount numeric)
returns public.bids
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lot public.lots;
  v_current numeric(14,2);
  v_min numeric(14,2);
  v_bid public.bids;
begin
  if auth.uid() is null then
    raise exception 'Faça login para dar lances.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and (approved or role = 'admin')) then
    raise exception 'Sua conta não está liberada para lances. Envie a foto do documento (RG ou CNH) na sua conta ou aguarde a aprovação do administrador.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Valor de lance inválido.' using errcode = '22023';
  end if;

  select * into v_lot from public.lots where id = p_lot_id for update;
  if not found then
    raise exception 'Lote não encontrado.' using errcode = 'P0002';
  end if;
  if v_lot.status <> 'published' then
    raise exception 'Este lote não está aberto para lances.' using errcode = '22023';
  end if;
  if v_lot.ends_at is not null and v_lot.ends_at <= now() then
    raise exception 'O prazo deste lote terminou.' using errcode = '22023';
  end if;

  select coalesce(max(amount), 0) into v_current
  from public.bids
  where lot_id = p_lot_id and status = 'active';

  v_min := greatest(v_lot.price, coalesce(v_lot.current_price, 0), v_current) + v_lot.increment;
  if round(p_amount, 2) < v_min then
    raise exception 'O lance mínimo é %.', v_min using errcode = '22023';
  end if;

  insert into public.bids (lot_id, user_id, amount)
  values (p_lot_id, auth.uid(), round(p_amount, 2))
  returning * into v_bid;

  update public.lots
  set current_price = v_bid.amount,
      bid_count = coalesce(bid_count, 0) + 1
  where id = p_lot_id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
  values (
    auth.uid(),
    'bid.created',
    'bids',
    v_bid.id::text,
    jsonb_build_object('lot_id', p_lot_id, 'amount', v_bid.amount)
  );

  return v_bid;
end;
$$;
revoke all on function public.place_bid(bigint, numeric) from public;
grant execute on function public.place_bid(bigint, numeric) to authenticated;

-- 4) user_set_doc_url: ao enviar o documento, o cadastro é aprovado automaticamente.
create or replace function public.user_set_doc_url(p_doc_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Faça login antes de enviar o documento.' using errcode = '42501';
  end if;
  update public.profiles
    set doc_url = nullif(left(btrim(p_doc_url), 500), ''),
        approved = true,
        updated_at = now()
  where id = auth.uid();
end;
$$;
revoke all on function public.user_set_doc_url(text) from public;
grant execute on function public.user_set_doc_url(text) to authenticated;

-- 5) admin_clients: inclui approved e doc_url no retorno.
--    A migração 005 já devolvia doc_url; agora acrescenta approved.
--    O tipo de retorno muda, então precisamos dropar e recriar.
drop function if exists public.admin_clients();
create or replace function public.admin_clients()
returns table (
  id uuid,
  name text,
  email text,
  cpf text,
  phone text,
  address text,
  doc_url text,
  role public.app_role,
  approved boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  bid_count bigint,
  max_bid numeric,
  last_bid_at timestamptz,
  leading_lots bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores.' using errcode = '42501';
  end if;
  return query
  select
    p.id, p.name, p.email, p.cpf, p.phone, p.address, p.doc_url, p.role, p.approved, p.created_at,
    u.last_sign_in_at,
    count(b.id) as bid_count,
    max(b.amount) as max_bid,
    max(b.created_at) as last_bid_at,
    (
      select count(*) from public.lots l
      where l.current_price is not null
        and exists (
          select 1 from public.bids b2
          where b2.lot_id = l.id and b2.user_id = p.id and b2.status = 'active' and b2.amount = l.current_price
        )
    ) as leading_lots
  from public.profiles p
  left join auth.users u on u.id = p.id
  left join public.bids b on b.user_id = p.id and b.status = 'active'
  group by p.id, u.last_sign_in_at
  order by p.created_at desc;
end;
$$;
revoke all on function public.admin_clients() from public;
grant execute on function public.admin_clients() to authenticated;

notify pgrst, 'reload schema';
