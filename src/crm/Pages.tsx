import { FileArrowDown, Plus, Receipt } from '@phosphor-icons/react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { canBill, currency, dateKey, displayDate, documentNumber, documentStatus, money, openLead, paid, reportRows, roles, stages, total, unitScale, type BillingDocument, type Customer, type Lead, type Member, type Workspace } from './model'
import { Avatar, Empty, PageHeading, RowArrow, Search, Tag } from './ui'
import { exportCsv } from './export'

export function AddButton({ label, action }: { label: string; action: () => void }) {
  return <button className="crm-button" onClick={action}><Plus size={18} weight="bold" />{label}</button>
}

const stageTones = { new: 'blue', contacted: 'sky', qualified: 'lime', won: 'mint', lost: 'neutral' }
export const LeadTag = ({ stage }: { stage: Lead['stage'] }) => <Tag tone={stageTones[stage]}>{stages[stage]}</Tag>

function matches(query: string, ...values: string[]) {
  return values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
}

function Record({ name, subtitle, index, show }: { name: string; subtitle: string; index: number; show?: () => void }) {
  const label = <><strong>{name}</strong><small>{subtitle}</small></>
  return <div className="crm-record"><Avatar name={name} hue={index} />{show
    ? <button className="crm-record-link" onClick={show}>{label}</button>
    : <span className="crm-record-link">{label}</span>}</div>
}

export function Leads({ data, member, add, show }: { data: Workspace; member: Member; add: () => void; show: (lead: Lead) => void }) {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [agent, setAgent] = useState('')
  const stage = params.get('stage') ?? ''
  const followups = params.has('followups')
  const leadList = data.leads.filter((lead) =>
    (!stage || lead.stage === stage) && (!agent || lead.agent_id === agent) &&
    (!followups || (openLead(lead) && lead.follow_up)) &&
    matches(search, lead.practice, lead.contact, lead.email, lead.phone),
  ).sort((a, b) => followups ? a.follow_up!.localeCompare(b.follow_up!) : b.created_at.localeCompare(a.created_at))

  return <>
    <PageHeading title="Leads" description="Manage enquiries, agent assignments and follow-ups." action={<AddButton label="New lead" action={add} />} />
    <div className="crm-panel">
      <div className="crm-filters">
        <Search value={search} change={setSearch} label="Search leads" />
        <select aria-label="Lead stage" value={stage} onChange={(event) => setParams((old) => {
          const next = new URLSearchParams(old)
          if (event.target.value) next.set('stage', event.target.value)
          else next.delete('stage')
          return next
        })}><option value="">All stages</option>{Object.entries(stages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        {member.role !== 'agent' && <select aria-label="Assigned agent" value={agent} onChange={(event) => setAgent(event.target.value)}>
          <option value="">All agents</option>{data.members.filter((item) => item.role === 'agent').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}
        <label className="crm-check"><input type="checkbox" checked={followups} onChange={(event) => setParams((old) => {
          const next = new URLSearchParams(old)
          if (event.target.checked) next.set('followups', '1')
          else next.delete('followups')
          return next
        })} /> With follow-ups</label>
      </div>
      {leadList.length ? <div className="crm-table-wrap"><table className="crm-table">
        <thead><tr><th>Practice</th><th>Stage</th><th>Assigned agent</th><th>Follow-up</th><th><span className="crm-sr-only">Details</span></th></tr></thead>
        <tbody>{leadList.map((lead, index) => <tr key={lead.id}>
          <td data-label="Practice"><Record name={lead.practice} subtitle={lead.contact} index={index} show={() => show(lead)} /></td>
          <td data-label="Stage"><LeadTag stage={lead.stage} /></td>
          <td data-label="Assigned agent">{data.members.find((item) => item.id === lead.agent_id)?.name ?? '—'}</td>
          <td data-label="Follow-up">{lead.follow_up ? <span className={lead.follow_up < dateKey() && openLead(lead) ? 'crm-overdue' : undefined}>{displayDate(lead.follow_up)}</span> : '—'}</td>
          <td><RowArrow label={`View ${lead.practice}`} onClick={() => show(lead)} /></td>
        </tr>)}</tbody>
      </table></div> : <Empty title="No leads found">Try changing the filters or add a lead.</Empty>}
    </div>
  </>
}

export function Customers({ data, member, add, show }: { data: Workspace; member: Member; add: () => void; show: (customer: Customer) => void }) {
  const [query, setQuery] = useState('')
  const [agent, setAgent] = useState('')
  const customers = data.customers.filter((customer) => (!agent || customer.agent_id === agent) && matches(query, customer.practice, customer.contact, customer.email, customer.phone))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  return <>
    <PageHeading title="Customers" description="Practice contacts and the agents who closed them." action={canBill(member) && <AddButton label="New customer" action={add} />} />
    <div className="crm-panel">
      <div className="crm-filters">
        <Search value={query} change={setQuery} label="Search customers" />
        {member.role !== 'agent' && <select aria-label="Closing agent" value={agent} onChange={(event) => setAgent(event.target.value)}>
          <option value="">All agents</option>{data.members.filter((item) => item.role === 'agent').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}
      </div>
      {customers.length ? <div className="crm-table-wrap"><table className="crm-table">
        <thead><tr><th>Practice</th><th>Email</th><th>Closed by</th><th>Added on</th><th><span className="crm-sr-only">Details</span></th></tr></thead>
        <tbody>{customers.map((customer, index) => <tr key={customer.id}>
          <td data-label="Practice"><Record name={customer.practice} subtitle={customer.contact} index={index} show={() => show(customer)} /></td>
          <td data-label="Email">{customer.email || '—'}</td><td data-label="Closed by">{data.members.find((item) => item.id === customer.agent_id)?.name ?? '—'}</td>
          <td data-label="Added on">{displayDate(customer.created_at)}</td>
          <td><RowArrow label={`View ${customer.practice}`} onClick={() => show(customer)} /></td>
        </tr>)}</tbody>
      </table></div> : <Empty title="No customers found">Try changing the filters or convert an open lead.</Empty>}
    </div>
  </>
}

export function Billing({ data, add, show }: { data: Workspace; add: (kind: BillingDocument['kind']) => void; show: (doc: BillingDocument) => void }) {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const tab = params.get('tab') ?? 'invoices'
  const documents = data.documents.filter((doc) => doc.kind === (tab === 'quotes' ? 'quote' : 'invoice') && matches(query, documentNumber(doc), doc.bill_to.practice, doc.bill_to.contact))
    .sort((a, b) => b.number - a.number)
  const payments = data.payments.map((payment) => ({ ...payment, doc: data.documents.find((doc) => doc.id === payment.invoice_id) }))
    .filter(({ doc, reference }) => doc && matches(query, documentNumber(doc), doc.bill_to.practice, reference))
    .sort((a, b) => b.received_on.localeCompare(a.received_on))
  return <>
    <PageHeading title="Billing" description="Create quotations and invoices, and track payments received." action={<div className="crm-actions">
      <button className="crm-button crm-button--secondary" onClick={() => add('quote')}><Plus size={18} /> New quotation</button>
      <AddButton label="New invoice" action={() => add('invoice')} />
    </div>} />
    <section className="crm-panel">
      <div className="crm-tabs" aria-label="Billing views">
        {[['invoices', 'Invoices'], ['quotes', 'Quotations'], ['payments', 'Payments']].map(([key, label]) => <button key={key} aria-pressed={tab === key} onClick={() => setParams(key === 'invoices' ? {} : { tab: key })}>{label}</button>)}
      </div>
      <div className="crm-filters"><Search value={query} change={setQuery} label={tab === 'payments' ? 'Search payments' : 'Search by practice or number'} /></div>
      {tab === 'payments'
        ? payments.length ? <div className="crm-table-wrap"><table className="crm-table">
          <thead><tr><th>Invoice</th><th>Received</th><th>Method</th><th>Reference</th><th>Amount</th></tr></thead>
          <tbody>{payments.map(({ id, doc, received_on, method, reference, amount }) => <tr key={id}>
            <td data-label="Invoice"><Record name={documentNumber(doc!)} subtitle={doc!.bill_to.practice} index={1} show={() => show(doc!)} /></td>
            <td data-label="Received">{displayDate(received_on)}</td><td data-label="Method">{method}</td><td data-label="Reference">{reference || '—'}</td><td data-label="Amount">{money(amount)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title="No payments found">Open an invoice to record a payment.</Empty>
        : documents.length ? <div className="crm-table-wrap"><table className="crm-table">
          <thead><tr><th>Document</th><th>Status</th><th>Issued</th><th>{tab === 'quotes' ? 'Valid until' : 'Due'}</th><th>Total</th>{tab !== 'quotes' && <th>Balance</th>}<th><span className="crm-sr-only">Details</span></th></tr></thead>
          <tbody>{documents.map((doc) => {
            const status = documentStatus(doc, data)
            return <tr key={doc.id}>
              <td data-label="Document"><Record name={documentNumber(doc)} subtitle={doc.bill_to.practice} index={doc.kind === 'invoice' ? 0 : 1} show={() => show(doc)} /></td>
              <td data-label="Status"><Tag tone={['Paid', 'Invoiced'].includes(status) ? 'mint' : status === 'Overdue' ? 'alert' : status === 'Part paid' ? 'lime' : 'blue'}>{status}</Tag></td>
              <td data-label="Issued">{displayDate(doc.issued_on)}</td><td data-label={tab === 'quotes' ? 'Valid until' : 'Due'}>{doc.due_on ? displayDate(doc.due_on) : '—'}</td>
              <td data-label="Total">{money(total(doc))}</td>{tab !== 'quotes' && <td data-label="Balance">{money(total(doc) - paid(doc, data.payments))}</td>}
              <td><RowArrow label={`View ${documentNumber(doc)}`} onClick={() => show(doc)} /></td>
            </tr>
          })}</tbody>
        </table></div> : <Empty title={tab === 'quotes' ? 'No quotations found' : 'No invoices found'} />}
    </section>
  </>
}

function csvCell(value: string | number) {
  const text = String(value)
  const safe = typeof value === 'string' && /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function Reports({ data, member }: { data: Workspace; member: Member }) {
  const [exportError, setExportError] = useState('')
  const [mode, setMode] = useState<'agent' | 'customer'>('agent')
  const [selection, setSelection] = useState('')
  const [from, setFrom] = useState('')
  const [through, setThrough] = useState('')
  const scoped = canBill(member)
  const invalid = Boolean(from && through && from > through)
  const rows = invalid ? [] : reportRows(data, mode, from, through, selection)
  const subjects = mode === 'agent' ? data.members.filter((item) => item.role === 'agent') : data.customers.map((item) => ({ id: item.id, name: item.practice }))
  const headings = [mode === 'agent' ? 'Agent' : 'Customer', 'Leads', 'Customers', ...(scoped ? ['Invoiced', 'Received', 'Outstanding'] : [])]

  function download() {
    const lines = [
      headings.map((heading, index) => index >= 3 ? `${heading} (${currency})` : heading),
      ...rows.map((row) => [row.name, row.leads, row.customers, ...(scoped ? [row.invoiced / unitScale, row.received / unitScale, row.outstanding / unitScale] : [])]),
    ]
    setExportError('')
    void exportCsv(
      `milling-works-${mode}-report-${dateKey()}.csv`,
      '\uFEFF' + lines.map((line) => line.map(csvCell).join(',')).join('\r\n'),
    ).catch(() => setExportError('Could not export the report. Try again.'))
  }

  return <>
    <PageHeading title="Reports" description="Review activity by agent or customer and export the results." action={<button className="crm-button" disabled={!rows.length} onClick={download}><FileArrowDown size={19} /> Export CSV</button>} />
    {exportError && <p role="alert" className="crm-error">{exportError}</p>}
    <section className="crm-panel">
      <div className="crm-tabs" aria-label="Report grouping">{(['agent', 'customer'] as const).map((type) => <button key={type} aria-pressed={mode === type} onClick={() => { setMode(type); setSelection('') }}>{type === 'agent' ? 'By agent' : 'By customer'}</button>)}</div>
      <div className="crm-filters crm-report-filters">
        <label>{mode === 'agent' ? 'Agent' : 'Customer'}<select value={selection} onChange={(event) => setSelection(event.target.value)}><option value="">All {mode}s</option>{subjects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>From<input aria-label="Report from" type="date" value={from} max={through || undefined} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>Through<input aria-label="Report through" type="date" value={through} min={from || undefined} onChange={(event) => setThrough(event.target.value)} /></label>
      </div>
      {invalid ? <Empty title="Choose a valid date range" /> : rows.length ? <div className="crm-table-wrap"><table className="crm-table">
        <thead><tr>{headings.map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>
          <td data-label={headings[0]}><Record name={row.name} subtitle={row.secondary} index={index} /></td>
          <td data-label="Leads">{row.leads}</td><td data-label="Customers">{row.customers}</td>
          {scoped && <><td data-label="Invoiced">{money(row.invoiced)}</td><td data-label="Received">{money(row.received)}</td><td data-label="Outstanding">{money(row.outstanding)}</td></>}
        </tr>)}</tbody>
      </table></div> : <Empty title="No records to report" />}
      {scoped && <p className="crm-panel-note"><Receipt size={18} /> Received is filtered by payment date. Outstanding shows today’s balance on invoices issued in the selected period.</p>}
    </section>
  </>
}

export function Team({ data, member, manage, reset, rename }: { data: Workspace; member: Member; manage: (member: Member) => void; reset: (member: Member) => void; rename: (member: Member) => void }) {
  return <>
    <PageHeading title="Team" description="View the accounts and roles in your workspace." />
    <div className="crm-panel crm-table-wrap"><table className="crm-table">
      <thead><tr><th>Name</th><th>Email</th><th>Role</th>{member.role === 'super_admin' && <th><span className="crm-sr-only">Edit</span></th>}</tr></thead>
      <tbody>{data.members.map((item, index) => <tr key={item.id}>
        <td data-label="Name"><Record name={item.name} subtitle={item.id === member.id ? 'Your account' : ''} index={index} /></td>
        <td data-label="Email">{item.email}</td><td data-label="Role"><Tag tone={item.role === 'agent' ? 'mint' : 'blue'}>{roles[item.role]}</Tag></td>
        {member.role === 'super_admin' && <td><div className="crm-actions">
          <button className="crm-text-link" onClick={() => rename(item)}>Edit name</button>
          <button className="crm-text-link" onClick={() => reset(item)}>Reset password</button>
          {(item.role === 'admin' || item.role === 'employee') && <button className="crm-text-link" onClick={() => manage(item)}>Change role</button>}
        </div></td>}
      </tr>)}</tbody>
    </table></div>
  </>
}
