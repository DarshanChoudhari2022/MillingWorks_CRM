export const roles = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  employee: 'Employee',
  agent: 'Agent',
} as const
export type Role = keyof typeof roles
export type Member = { id: string; name: string; email: string; role: Role }

export const stages = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  won: 'Converted',
  lost: 'Lost',
} as const
export type Stage = keyof typeof stages

export type Contact = {
  practice: string
  contact: string
  email: string
  phone: string
  address: string
}

export type LeadInput = Contact & {
  agent_id: string
  source: string
  notes: string
  follow_up: string | null
  stage: Exclude<Stage, 'won'>
}
export type Lead = Omit<LeadInput, 'stage'> & { id: string; created_at: string; stage: Stage }
export type Customer = Contact & {
  id: string
  lead_id: string | null
  agent_id: string
  created_at: string
}
export type Line = { description: string; quantity: number; rate: number }
export type BillingInput = {
  customer_id: string
  kind: 'invoice' | 'quote'
  issued_on: string
  due_on: string | null
  items: Line[]
  notes: string
}
export type BillingDocument = BillingInput & {
  id: string
  number: number
  quote_id: string | null
  bill_to: Contact
}
export type PaymentInput = {
  invoice_id: string
  amount: number
  received_on: string
  method: string
  reference: string
}
export type Payment = PaymentInput & { id: string }

export type Workspace = {
  members: Member[]
  leads: Lead[]
  customers: Customer[]
  documents: BillingDocument[]
  payments: Payment[]
}

export type Command =
  | { type: 'saveLead'; id?: string; input: LeadInput }
  | { type: 'convertLead'; id: string }
  | { type: 'saveCustomer'; id?: string; input: Contact & { agent_id: string } }
  | { type: 'createDocument'; requestId: string; input: BillingInput }
  | { type: 'invoiceQuote'; id: string }
  | { type: 'recordPayment'; requestId: string; input: PaymentInput }
  | { type: 'setStaffRole'; id: string; role: 'admin' | 'employee' }
  | { type: 'setMemberName'; id: string; name: string }

export const canBill = (member: Member) => member.role !== 'agent'
export const canManageTeam = (member: Member) => member.role === 'admin' || member.role === 'super_admin'
export const openLead = (lead: Lead) => lead.stage !== 'won' && lead.stage !== 'lost'

export function dateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function relativeDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export function displayDate(value: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(value.slice(0, 10)))
}

export const currency = (import.meta.env.VITE_CRM_CURRENCY?.trim() || 'GBP').toUpperCase()
const moneyFormat = new Intl.NumberFormat('en-GB', { style: 'currency', currency })
export const unitScale = 10 ** (moneyFormat.resolvedOptions().maximumFractionDigits ?? 2)
export const money = (minorUnits: number) => moneyFormat.format(minorUnits / unitScale)
export const initials = (value: string) => value.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
export const total = (document: BillingDocument) => document.items.reduce((sum, item) => sum + item.quantity * item.rate, 0)
export const paid = (document: BillingDocument, payments: Payment[]) => payments.reduce((sum, payment) => sum + (payment.invoice_id === document.id ? payment.amount : 0), 0)
export const documentNumber = (doc: BillingDocument) => `${doc.kind === 'invoice' ? 'INV' : 'QT'}-${String(doc.number).padStart(4, '0')}`

export function documentStatus(doc: BillingDocument, data: Workspace) {
  if (doc.kind === 'quote') {
    if (data.documents.some((item) => item.quote_id === doc.id)) return 'Invoiced'
    return doc.due_on && doc.due_on < dateKey() ? 'Expired' : 'Open'
  }
  const received = paid(doc, data.payments)
  if (received === total(doc)) return 'Paid'
  if (doc.due_on && doc.due_on < dateKey()) return 'Overdue'
  return received ? 'Part paid' : 'Unpaid'
}

export function contactDetails(record: Contact): Contact {
  return { practice: record.practice, contact: record.contact, email: record.email, phone: record.phone, address: record.address }
}

export type ReportRow = { name: string; secondary: string; leads: number; customers: number; invoiced: number; received: number; outstanding: number }

export function reportRows(data: Workspace, mode: 'agent' | 'customer', from: string, through: string, selected: string): ReportRow[] {
  const within = (value: string) => (!from || value.slice(0, 10) >= from) && (!through || value.slice(0, 10) <= through)
  const subjects = mode === 'agent'
    ? data.members.filter((member) => member.role === 'agent').map((member) => ({ id: member.id, name: member.name, secondary: member.email }))
    : data.customers.map((customer) => ({ id: customer.id, name: customer.practice, secondary: customer.contact }))
  return subjects.filter((subject) => !selected || subject.id === selected).map((subject) => {
    const customers = data.customers.filter((customer) => (mode === 'agent' ? customer.agent_id : customer.id) === subject.id)
    const customerIds = new Set(customers.map((customer) => customer.id))
    const leadIds = new Set(customers.map((customer) => customer.lead_id))
    const invoices = data.documents.filter((doc) => doc.kind === 'invoice' && customerIds.has(doc.customer_id))
    const invoiceIds = new Set(invoices.map((doc) => doc.id))
    const issued = invoices.filter((doc) => within(doc.issued_on))
    return {
      name: subject.name,
      secondary: subject.secondary,
      leads: data.leads.filter((lead) => within(lead.created_at) && (mode === 'agent' ? lead.agent_id === subject.id : leadIds.has(lead.id))).length,
      customers: customers.filter((customer) => within(customer.created_at)).length,
      invoiced: issued.reduce((sum, doc) => sum + total(doc), 0),
      received: data.payments.filter((payment) => invoiceIds.has(payment.invoice_id) && within(payment.received_on)).reduce((sum, payment) => sum + payment.amount, 0),
      outstanding: issued.reduce((sum, doc) => sum + total(doc) - paid(doc, data.payments), 0),
    }
  })
}
