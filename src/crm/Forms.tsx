import { ArrowRight, CheckCircle, EnvelopeSimple, Phone, Plus, Printer, Trash, WhatsappLogo } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { MillingWorksLogo } from '../brand/MillingWorksLogo'
import { company } from '../content/company'
import { contactDetails, currency, dateKey, displayDate, documentNumber, documentStatus, money, paid, relativeDate, stages, total, unitScale, type BillingDocument, type Command, type Contact, type Customer, type Lead, type LeadInput, type Member, type Workspace } from './model'
import { LeadTag } from './Pages'
import { printDocument } from './print'
import { Empty, Tag } from './ui'

type Save = (command: Command, message: string) => Promise<void>
type Actions = { save: Save; busy: boolean; close: () => void }
const emptyContact: Contact = { practice: '', contact: '', email: '', phone: '', address: '' }
const sources = ['Website', 'Referral', 'Conference', 'Direct outreach', 'Phone', 'WhatsApp', 'Other']
const methods = ['Bank transfer', 'Card', 'Cash', 'Cheque', 'Other']
const precision = Math.log10(unitScale)

function formText(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim()
}

function readContact(form: FormData): Contact {
  return {
    practice: formText(form, 'practice'), contact: formText(form, 'contact'),
    email: formText(form, 'email'), phone: formText(form, 'phone'), address: formText(form, 'address'),
  }
}

function ContactFields({ contact }: { contact: Contact }) {
  return <div className="crm-form-grid">
    <label>Practice name<input name="practice" defaultValue={contact.practice} required pattern=".*\S.*" /></label>
    <label>Contact name<input name="contact" defaultValue={contact.contact} required pattern=".*\S.*" /></label>
    <label>Email<input name="email" type="email" autoComplete="email" defaultValue={contact.email} /></label>
    <label>Phone<input name="phone" type="tel" autoComplete="tel" defaultValue={contact.phone} /></label>
    <label className="crm-span">Practice address<textarea name="address" rows={2} defaultValue={contact.address} /></label>
  </div>
}

function AgentField({ members, agent, label }: { members: Member[]; agent?: string; label: string }) {
  return <label>{label}<select name="agent_id" defaultValue={agent ?? ''} required>
    <option value="" disabled>Choose an agent</option>
    {members.filter((member) => member.role === 'agent').map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
  </select></label>
}

function FormActions({ close, busy, label }: { close: () => void; busy: boolean; label: string }) {
  return <div className="crm-form-actions">
    <button type="button" className="crm-button crm-button--secondary" onClick={close}>Cancel</button>
    <button type="submit" className="crm-button" disabled={busy}>{busy ? 'Saving…' : label}</button>
  </div>
}

export function LeadEditor({ lead, data, member, save, busy, close }: Actions & { lead?: Lead; data: Workspace; member: Member }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input: LeadInput = {
      ...readContact(form), agent_id: member.role === 'agent' ? member.id : formText(form, 'agent_id'),
      stage: formText(form, 'stage') as LeadInput['stage'], source: formText(form, 'source'),
      follow_up: formText(form, 'follow_up') || null, notes: formText(form, 'notes'),
    }
    void save({ type: 'saveLead', id: lead?.id, input }, lead ? 'Lead updated.' : 'Lead added.')
  }
  return <form onSubmit={submit} className="crm-form">
    <ContactFields contact={lead ?? emptyContact} />
    <div className="crm-form-grid">
      {member.role !== 'agent' && <AgentField members={data.members} agent={lead?.agent_id} label="Assigned agent" />}
      <label>Stage<select name="stage" defaultValue={lead?.stage ?? 'new'}>{Object.entries(stages).filter(([key]) => key !== 'won').map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
      <label>Lead source<select name="source" defaultValue={lead?.source ?? ''}><option value="">Select source</option>{sources.map((source) => <option key={source}>{source}</option>)}</select></label>
      <label>Follow-up date<input name="follow_up" type="date" defaultValue={lead?.follow_up ?? ''} /></label>
      <label className="crm-span">Notes<textarea name="notes" rows={3} defaultValue={lead?.notes} /></label>
    </div>
    <FormActions close={close} busy={busy} label="Save lead" />
  </form>
}

function QuickContact({ contact }: { contact: Contact }) {
  const digits = contact.phone.replace(/[^\d+]/g, '')
  const international = /^\+[1-9]\d{7,14}$/.test(digits)
  if (!digits && !contact.email) return null
  return <div className="crm-actions crm-quick-contact">
    {digits && <a className="crm-button crm-button--secondary" href={`tel:${digits}`}><Phone size={18} /> Call</a>}
    {contact.email && <a className="crm-button crm-button--secondary" href={`mailto:${encodeURIComponent(contact.email)}`}><EnvelopeSimple size={18} /> Email</a>}
    {international && <a className="crm-button crm-button--secondary" href={`https://wa.me/${digits.slice(1)}`} target="_blank" rel="noreferrer"><WhatsappLogo size={18} /> WhatsApp</a>}
  </div>
}

function ContactSummary({ entry, agent, agentLabel }: { entry: Contact; agent?: string; agentLabel: string }) {
  return <dl className="crm-details">
    <div><dt>Contact</dt><dd>{entry.contact}</dd></div>
    <div><dt>{agentLabel}</dt><dd>{agent ?? '—'}</dd></div>
    <div><dt>Email</dt><dd>{entry.email || '—'}</dd></div>
    <div><dt>Phone</dt><dd>{entry.phone || '—'}</dd></div>
    {entry.address && <div className="crm-span"><dt>Practice address</dt><dd>{entry.address}</dd></div>}
  </dl>
}

export function LeadDetails({ lead, data, linkedCustomer, edit, save, busy, showCustomer }: Actions & { lead: Lead; data: Workspace; linkedCustomer: Customer | null; edit: () => void; showCustomer: (customer: Customer) => void }) {
  const [confirm, setConfirm] = useState(false)
  const customer = linkedCustomer ?? data.customers.find((item) => item.lead_id === lead.id)
  return <>
    <LeadTag stage={lead.stage} />
    <ContactSummary entry={lead} agent={data.members.find((item) => item.id === lead.agent_id)?.name} agentLabel="Assigned agent" />
    <QuickContact contact={lead} />
    <dl className="crm-details">
      <div><dt>Source</dt><dd>{lead.source || '—'}</dd></div>
      <div><dt>Next follow-up</dt><dd>{lead.follow_up ? displayDate(lead.follow_up, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</dd></div>
      {lead.notes && <div className="crm-span"><dt>Notes</dt><dd>{lead.notes}</dd></div>}
    </dl>
    {confirm && <p className="crm-confirm"><CheckCircle size={21} /> The practice details will be copied to Customers and attributed to the assigned agent.</p>}
    <div className="crm-form-actions">
      {lead.stage !== 'won' && <button type="button" className="crm-button crm-button--secondary" onClick={confirm ? () => setConfirm(false) : edit}>{confirm ? 'Back' : 'Edit lead'}</button>}
      {customer && <button className="crm-button" onClick={() => showCustomer(customer)}>View customer <ArrowRight size={18} /></button>}
      {lead.stage !== 'lost' && lead.stage !== 'won' && <button type="button" disabled={busy} className="crm-button" onClick={() => confirm
        ? void save({ type: 'convertLead', id: lead.id }, 'Lead converted to a customer.')
        : setConfirm(true)}>{confirm ? 'Confirm conversion' : 'Convert to customer'}</button>}
    </div>
  </>
}

export function CustomerEditor({ customer, data, close, save, busy }: Actions & { customer?: Customer; data: Workspace }) {
  return <form className="crm-form" onSubmit={(event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void save({ type: 'saveCustomer', id: customer?.id, input: { ...readContact(form), agent_id: customer?.agent_id ?? formText(form, 'agent_id') } }, customer ? 'Customer updated.' : 'Customer added.')
  }}>
    <ContactFields contact={customer ?? emptyContact} />
    {!customer && <AgentField members={data.members} label="Closing agent" />}
    <FormActions close={close} busy={busy} label="Save customer" />
  </form>
}

export function CustomerDetails({ customer, data, edit, showDocument }: { customer: Customer; data: Workspace; edit: () => void; showDocument: (doc: BillingDocument) => void }) {
  const documents = data.documents.filter((doc) => doc.customer_id === customer.id).sort((a, b) => b.number - a.number)
  return <>
    <ContactSummary entry={customer} agent={data.members.find((item) => item.id === customer.agent_id)?.name} agentLabel="Closed by" />
    <QuickContact contact={customer} />
    {!!documents.length && <div className="crm-related"><h3>Billing documents</h3>{documents.map((doc) => <button key={doc.id} className="crm-document-link" onClick={() => showDocument(doc)}><strong>{documentNumber(doc)}</strong><span>{money(total(doc))}</span><ArrowRight size={17} /></button>)}</div>}
    <div className="crm-form-actions"><button className="crm-button" onClick={edit}>Edit customer</button></div>
  </>
}

type DraftLine = { id: number; description: string; quantity: string; rate: string }

export function DocumentEditor({ kind, data, save, close, busy }: Actions & { kind: BillingDocument['kind']; data: Workspace }) {
  const [requestId] = useState(() => crypto.randomUUID())
  const [lines, setLines] = useState<DraftLine[]>([{ id: 1, description: '', quantity: '1', rate: '' }])
  const [nextLine, setNextLine] = useState(2)
  const [issued, setIssued] = useState(dateKey())
  const change = (id: number, field: keyof Omit<DraftLine, 'id'>, value: string) => {
    setLines((items) => items.map((item) => item.id === id ? { ...item, [field]: value } : item))
  }
  const sum = lines.reduce((amount, item) => amount + Number(item.quantity) * Math.round(Number(item.rate) * unitScale), 0)
  if (!data.customers.length) return <Empty title="Add a customer first">Create a customer or convert a lead before issuing billing documents.</Empty>
  return <form className="crm-form" onSubmit={(event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void save({
      type: 'createDocument', requestId,
      input: {
        customer_id: formText(form, 'customer_id'), kind, issued_on: issued, due_on: formText(form, 'due_on') || null,
        items: lines.map((item) => ({ description: item.description.trim(), quantity: Number(item.quantity), rate: Math.round(Number(item.rate) * unitScale) })),
        notes: formText(form, 'notes'),
      },
    }, kind === 'invoice' ? 'Invoice created.' : 'Quotation created.')
  }}>
    <div className="crm-form-grid">
      <label className="crm-span">Customer<select name="customer_id" defaultValue="" required><option value="" disabled>Choose a customer</option>{[...data.customers].sort((a, b) => a.practice.localeCompare(b.practice)).map((item) => <option value={item.id} key={item.id}>{item.practice} · {item.contact}</option>)}</select></label>
      <label>Issue date<input type="date" value={issued} onChange={(event) => setIssued(event.target.value)} required /></label>
      <label>{kind === 'invoice' ? 'Due date' : 'Valid until'}<input name="due_on" type="date" min={issued} defaultValue={relativeDate(kind === 'invoice' ? 30 : 14)} /></label>
    </div>
    <div className="crm-line-items">
      {lines.map((item, index) => <div className="crm-line-item" key={item.id}>
        <label>Description<input aria-label={`Item ${index + 1} description`} value={item.description} required pattern=".*\S.*" onChange={(event) => change(item.id, 'description', event.target.value)} /></label>
        <label>Quantity<input aria-label={`Item ${index + 1} quantity`} type="number" inputMode="numeric" min={1} max={9999} step={1} value={item.quantity} required onChange={(event) => change(item.id, 'quantity', event.target.value)} /></label>
        <label>Rate ({currency})<input aria-label={`Item ${index + 1} rate`} type="number" inputMode="decimal" min={1 / unitScale} max={999999999 / unitScale} step={1 / unitScale} value={item.rate} required onChange={(event) => change(item.id, 'rate', event.target.value)} /></label>
        <button type="button" className="crm-icon-button" aria-label={`Remove item ${index + 1}`} disabled={lines.length < 2} onClick={() => setLines((items) => items.filter((line) => line.id !== item.id))}><Trash size={18} /></button>
      </div>)}
      <button type="button" className="crm-button crm-button--secondary" disabled={lines.length >= 100} onClick={() => { setLines([...lines, { id: nextLine, description: '', quantity: '1', rate: '' }]); setNextLine(nextLine + 1) }}><Plus size={17} /> Add line item</button>
    </div>
    <label>Notes or terms<textarea name="notes" rows={2} /></label>
    <div className="crm-billing-total"><span>Total</span><strong>{money(sum)}</strong></div>
    <FormActions close={close} busy={busy} label={kind === 'invoice' ? 'Create invoice' : 'Create quotation'} />
  </form>
}

export function PaymentEditor({ doc, data, close, save, busy }: Actions & { doc: BillingDocument; data: Workspace }) {
  const [requestId] = useState(() => crypto.randomUUID())
  const balance = total(doc) - paid(doc, data.payments)
  return <form className="crm-form" onSubmit={(event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void save({ type: 'recordPayment', requestId, input: {
      invoice_id: doc.id, amount: Math.round(Number(formText(form, 'amount')) * unitScale),
      received_on: formText(form, 'received_on'), method: formText(form, 'method'), reference: formText(form, 'reference'),
    } }, 'Payment recorded.')
  }}>
    <div className="crm-billing-total"><span>Invoice balance</span><strong>{money(balance)}</strong></div>
    <div className="crm-form-grid">
      <label>Amount ({currency})<input name="amount" type="number" inputMode="decimal" min={1 / unitScale} max={balance / unitScale} step={1 / unitScale} defaultValue={(balance / unitScale).toFixed(precision)} required /></label>
      <label>Date received<input name="received_on" type="date" defaultValue={dateKey()} max={dateKey()} required /></label>
      <label>Payment method<select name="method">{methods.map((method) => <option key={method}>{method}</option>)}</select></label>
      <label>Reference<input name="reference" /></label>
    </div>
    <FormActions close={close} busy={busy} label="Record payment" />
  </form>
}

export function DocumentDetails({ doc, data, payment, save, busy }: Actions & { doc: BillingDocument; data: Workspace; payment: () => void }) {
  const [printError, setPrintError] = useState('')
  const payments = data.payments.filter((item) => item.invoice_id === doc.id)
  const status = documentStatus(doc, data)
  const billTo = contactDetails(doc.bill_to)
  const [confirm, setConfirm] = useState(false)
  return <>
    <article className="crm-print-document">
      <div className="crm-invoice-heading">
        <MillingWorksLogo />
        <div><h3>{doc.kind === 'invoice' ? 'Invoice' : 'Quotation'}</h3><strong>{documentNumber(doc)}</strong></div>
      </div>
      <div className="crm-invoice-address">
        <div><strong>From</strong><span>{company.name}</span><span>{company.address}</span><span>{company.email}</span></div>
        <div><strong>Bill to</strong><span>{billTo.practice}</span><span>{billTo.contact}</span><span>{billTo.address}</span><span>{billTo.email}</span></div>
      </div>
      <dl className="crm-details">
        <div><dt>Issued</dt><dd>{displayDate(doc.issued_on, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
        <div><dt>{doc.kind === 'invoice' ? 'Due' : 'Valid until'}</dt><dd>{doc.due_on ? displayDate(doc.due_on, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</dd></div>
      </dl>
      <table className="crm-invoice-table"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>
        {doc.items.map((item, index) => <tr key={index}><td>{item.description}</td><td>{item.quantity}</td><td>{money(item.rate)}</td><td>{money(item.quantity * item.rate)}</td></tr>)}
      </tbody></table>
      <div className="crm-billing-total"><span>Total ({currency})</span><strong>{money(total(doc))}</strong></div>
      {doc.kind === 'invoice' && <div className="crm-billing-total"><span>Balance due</span><strong>{money(total(doc) - paid(doc, payments))}</strong></div>}
      {doc.notes && <p className="crm-document-notes">{doc.notes}</p>}
    </article>
    <div className="crm-document-meta"><Tag tone={status === 'Paid' || status === 'Invoiced' ? 'mint' : 'blue'}>{status}</Tag></div>
    {printError && <p className="crm-error" role="alert">{printError}</p>}
    {!!payments.length && <div className="crm-related"><h3>Payments received</h3>{payments.map((item) => <div className="crm-document-link" key={item.id}><strong>{displayDate(item.received_on)} · {item.method}{item.reference ? ` · ${item.reference}` : ''}</strong><span>{money(item.amount)}</span></div>)}</div>}
    {confirm && <p className="crm-confirm">Create a numbered invoice from this quotation with a 30-day payment term?</p>}
    <div className="crm-form-actions">
      <button className="crm-button crm-button--secondary" onClick={() => {
        setPrintError('')
        void printDocument().catch(() => setPrintError('Could not open printing. Try again.'))
      }}><Printer size={18} /> Print / PDF</button>
      {doc.kind === 'invoice' && status !== 'Paid' && <button className="crm-button" onClick={payment}>Record payment</button>}
      {doc.kind === 'quote' && status === 'Open' && <button className="crm-button" disabled={busy} onClick={() => confirm ? void save({ type: 'invoiceQuote', id: doc.id }, 'Invoice created from quotation.') : setConfirm(true)}>{confirm ? 'Confirm invoice' : 'Create invoice'}</button>}
    </div>
  </>
}
