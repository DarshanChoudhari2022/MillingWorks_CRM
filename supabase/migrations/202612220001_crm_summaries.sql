begin;

create index if not exists crm_leads_open_follow_up_idx on public.crm_leads (follow_up, id)
  where follow_up is not null and stage in ('new', 'contacted', 'qualified');
create index if not exists crm_customers_recent_idx on public.crm_customers (created_at desc, id);

create or replace function public.crm_overview(local_day date) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'pipeline', jsonb_build_array(count(*) filter (where stage = 'new'),
                                 count(*) filter (where stage = 'contacted'),
                                 count(*) filter (where stage = 'qualified')),
    'dueCount', count(*) filter (where follow_up <= local_day),
    'customerCount', (select count(*) from public.crm_customers),
    'leads', coalesce((
      select jsonb_agg(to_jsonb(lead) order by follow_up, id)
      from (
        select * from public.crm_leads
        where stage in ('new', 'contacted', 'qualified') and follow_up is not null
        order by follow_up, id limit 3
      ) lead
    ), '[]'::jsonb),
    'customers', coalesce((
      select jsonb_agg(to_jsonb(customer) order by created_at desc, id)
      from (select * from public.crm_customers order by created_at desc, id limit 4) customer
    ), '[]'::jsonb)
  )
  from public.crm_leads
  where stage in ('new', 'contacted', 'qualified')
$$;

create or replace function public.crm_finance_summary() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with payments as (
    select coalesce(sum(amount), 0) as received from public.crm_payments
  ), invoices as (
    select coalesce(sum((line->>'quantity')::bigint * (line->>'rate')::bigint), 0) as invoiced
    from public.crm_documents document
    cross join lateral jsonb_array_elements(document.items) line
    where document.kind = 'invoice'
  )
  select jsonb_build_object('received', received, 'outstanding', invoiced - received)
  from payments cross join invoices
$$;

create or replace function public.crm_enter_workspace(local_day date) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'member', to_jsonb(member),
    'members', (select jsonb_agg(to_jsonb(directory) order by id) from public.crm_members directory),
    'overview', public.crm_overview(local_day)
  )
  from public.crm_members member
  where member.id = (select auth.uid())
$$;

revoke execute on function public.crm_overview(date), public.crm_finance_summary(), public.crm_enter_workspace(date) from public, anon;
grant execute on function public.crm_overview(date), public.crm_finance_summary(), public.crm_enter_workspace(date) to authenticated;

commit;
