begin;

create table public.crm_members (
  id uuid primary key references auth.users(id) on delete restrict,
  name text not null check (length(btrim(name)) > 0),
  email text not null,
  role text not null check (role in ('super_admin', 'admin', 'employee', 'agent'))
);

create table public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  practice text not null check (length(btrim(practice)) > 0),
  contact text not null check (length(btrim(contact)) > 0),
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  agent_id uuid not null references public.crm_members(id),
  stage text not null default 'new' check (stage in ('new', 'contacted', 'qualified', 'won', 'lost')),
  source text not null default '',
  notes text not null default '',
  follow_up date,
  created_at timestamptz not null default now()
);

create table public.crm_customers (
  id uuid primary key default gen_random_uuid(),
  practice text not null check (length(btrim(practice)) > 0),
  contact text not null check (length(btrim(contact)) > 0),
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  agent_id uuid not null references public.crm_members(id),
  lead_id uuid unique references public.crm_leads(id),
  created_at timestamptz not null default now()
);

create table public.crm_documents (
  id uuid primary key default gen_random_uuid(),
  number integer generated always as identity (start with 1001) unique,
  customer_id uuid not null references public.crm_customers(id),
  kind text not null check (kind in ('invoice', 'quote')),
  issued_on date not null,
  due_on date check (due_on >= issued_on),
  items jsonb not null,
  notes text not null default '',
  quote_id uuid unique references public.crm_documents(id),
  bill_to jsonb not null
);

create table public.crm_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.crm_documents(id),
  amount bigint not null check (amount > 0),
  received_on date not null,
  method text not null check (method in ('Bank transfer', 'Card', 'Cash', 'Cheque', 'Other')),
  reference text not null default ''
);

create index on public.crm_leads (agent_id);
create index on public.crm_customers (agent_id);
create index on public.crm_documents (customer_id);
create index on public.crm_payments (invoice_id);

alter table public.crm_members enable row level security;
alter table public.crm_leads enable row level security;
alter table public.crm_customers enable row level security;
alter table public.crm_documents enable row level security;
alter table public.crm_payments enable row level security;

create function public.crm_role() returns text
language sql stable security definer set search_path = ''
as $$ select role from public.crm_members where id = (select auth.uid()) $$;

create function public.crm_is_staff() returns boolean
language sql stable set search_path = ''
as $$ select coalesce(public.crm_role() in ('super_admin', 'admin', 'employee'), false) $$;

create function public.crm_can_access(agent uuid) returns boolean
language sql stable set search_path = ''
as $$ select public.crm_is_staff() or (public.crm_role() = 'agent' and agent = (select auth.uid())) $$;

create function public.crm_is_agent(agent uuid) returns boolean
language sql stable set search_path = ''
as $$ select exists(select 1 from public.crm_members where id = agent and role = 'agent') $$;

create policy crm_members_read on public.crm_members for select to authenticated
  using (id = (select auth.uid()) or (select public.crm_is_staff()));
create policy crm_leads_read on public.crm_leads for select to authenticated using (public.crm_can_access(agent_id));
create policy crm_leads_create on public.crm_leads for insert to authenticated
  with check (stage <> 'won' and public.crm_is_agent(agent_id) and public.crm_can_access(agent_id));
create policy crm_leads_edit on public.crm_leads for update to authenticated
  using (stage <> 'won' and public.crm_can_access(agent_id))
  with check (stage <> 'won' and public.crm_is_agent(agent_id) and public.crm_can_access(agent_id));
create policy crm_customers_read on public.crm_customers for select to authenticated using (public.crm_can_access(agent_id));
create policy crm_customers_create on public.crm_customers for insert to authenticated
  with check ((select public.crm_is_staff()) and lead_id is null and public.crm_is_agent(agent_id));
create policy crm_customers_edit on public.crm_customers for update to authenticated
  using (public.crm_can_access(agent_id)) with check (public.crm_can_access(agent_id));
create policy crm_documents_read on public.crm_documents for select to authenticated using ((select public.crm_is_staff()));
create policy crm_payments_read on public.crm_payments for select to authenticated using ((select public.crm_is_staff()));

revoke all on public.crm_members, public.crm_leads, public.crm_customers, public.crm_documents, public.crm_payments
  from public, anon, authenticated;
grant select on public.crm_members, public.crm_leads, public.crm_customers, public.crm_documents, public.crm_payments to authenticated;
grant insert (practice, contact, email, phone, address, agent_id, stage, source, notes, follow_up),
      update (practice, contact, email, phone, address, agent_id, stage, source, notes, follow_up)
  on public.crm_leads to authenticated;
grant insert (practice, contact, email, phone, address, agent_id),
      update (practice, contact, email, phone, address)
  on public.crm_customers to authenticated;

create function public.crm_convert_lead(lead_key uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare lead public.crm_leads;
begin
  select * into lead from public.crm_leads
    where id = lead_key and public.crm_can_access(agent_id) for update;
  if not found then raise exception 'Lead not found.'; end if;
  if lead.stage = 'won' then return; end if;
  if lead.stage = 'lost' then raise exception 'Reopen this lead before converting it.'; end if;
  insert into public.crm_customers (practice, contact, email, phone, address, agent_id, lead_id)
    values (lead.practice, lead.contact, lead.email, lead.phone, lead.address, lead.agent_id, lead.id);
  update public.crm_leads set stage = 'won', follow_up = null where id = lead.id;
end;
$$;

create function public.crm_issue_document(entry jsonb, request_key uuid default gen_random_uuid()) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  customer public.crm_customers;
  item jsonb;
begin
  if not public.crm_is_staff() then raise exception 'Billing requires a staff account.'; end if;
  select * into customer from public.crm_customers where id = (entry->>'customer_id')::uuid;
  if not found then raise exception 'Customer not found.'; end if;
  if jsonb_typeof(entry->'items') is distinct from 'array' then raise exception 'Add at least one line item.'; end if;
  if jsonb_array_length(entry->'items') not between 1 and 100 then raise exception 'Add between 1 and 100 line items.'; end if;
  for item in select value from jsonb_array_elements(entry->'items') loop
    if coalesce(btrim(item->>'description'), '') = ''
       or not coalesce((item->>'quantity') ~ '^[1-9][0-9]{0,3}$', false)
       or not coalesce((item->>'rate') ~ '^[1-9][0-9]{0,8}$', false) then
      raise exception 'Enter a description, whole quantity and positive rate for each item.';
    end if;
  end loop;
  insert into public.crm_documents (id, customer_id, kind, issued_on, due_on, items, notes, bill_to)
    values (request_key, customer.id, entry->>'kind', (entry->>'issued_on')::date, (entry->>'due_on')::date,
      entry->'items', coalesce(entry->>'notes', ''), to_jsonb(customer) - array['id', 'agent_id', 'lead_id', 'created_at'])
    on conflict (id) do nothing;
end;
$$;

create function public.crm_invoice_quote(quote_key uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  quote public.crm_documents;
  customer public.crm_customers;
begin
  if not public.crm_is_staff() then raise exception 'Billing requires a staff account.'; end if;
  select * into quote from public.crm_documents where id = quote_key and kind = 'quote' for update;
  if exists(select 1 from public.crm_documents where quote_id = quote_key) then return; end if;
  if quote.id is null or quote.due_on < current_date then raise exception 'Only an open quotation can be invoiced.'; end if;
  select * into customer from public.crm_customers where id = quote.customer_id;
  insert into public.crm_documents (customer_id, kind, issued_on, due_on, items, notes, quote_id, bill_to)
    values (quote.customer_id, 'invoice', current_date, current_date + 30, quote.items, quote.notes, quote.id,
      to_jsonb(customer) - array['id', 'agent_id', 'lead_id', 'created_at']);
end;
$$;

create function public.crm_record_payment(entry jsonb, request_key uuid default gen_random_uuid()) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  invoice public.crm_documents;
  balance bigint;
  received bigint := (entry->>'amount')::bigint;
begin
  if not public.crm_is_staff() then raise exception 'Billing requires a staff account.'; end if;
  select * into invoice from public.crm_documents where id = (entry->>'invoice_id')::uuid and kind = 'invoice' for update;
  if not found then raise exception 'Invoice not found.'; end if;
  if exists(select 1 from public.crm_payments where id = request_key and invoice_id = invoice.id) then return; end if;
  select sum((item->>'quantity')::bigint * (item->>'rate')::bigint)
       - coalesce((select sum(amount) from public.crm_payments where invoice_id = invoice.id), 0)
    into balance from jsonb_array_elements(invoice.items) item;
  if received is null or received <= 0 or received > balance then raise exception 'Enter an amount within the invoice balance.'; end if;
  insert into public.crm_payments (id, invoice_id, amount, received_on, method, reference)
    values (request_key, invoice.id, received, (entry->>'received_on')::date, entry->>'method', coalesce(entry->>'reference', ''));
end;
$$;

create function public.crm_set_staff_role(member_key uuid, new_role text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.crm_role() is distinct from 'super_admin' then raise exception 'Only a Super Admin can change staff roles.'; end if;
  if new_role is null or new_role not in ('admin', 'employee') then raise exception 'Choose Admin or Employee.'; end if;
  update public.crm_members set role = new_role where id = member_key and role in ('admin', 'employee');
  if not found then raise exception 'This account cannot be changed here.'; end if;
end;
$$;

revoke execute on function public.crm_role(), public.crm_is_staff(), public.crm_can_access(uuid), public.crm_is_agent(uuid),
  public.crm_convert_lead(uuid), public.crm_issue_document(jsonb, uuid), public.crm_invoice_quote(uuid), public.crm_record_payment(jsonb, uuid),
  public.crm_set_staff_role(uuid, text) from public, anon;
grant execute on function public.crm_role(), public.crm_is_staff(), public.crm_can_access(uuid), public.crm_is_agent(uuid),
  public.crm_convert_lead(uuid), public.crm_issue_document(jsonb, uuid), public.crm_invoice_quote(uuid), public.crm_record_payment(jsonb, uuid),
  public.crm_set_staff_role(uuid, text) to authenticated;

commit;
