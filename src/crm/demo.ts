import { contactDetails, dateKey, paid, relativeDate, total, unitScale, type Command, type Customer, type Lead, type Member, type Workspace } from './model'

export const demoMembers: Member[] = [
  { id: 'super', name: 'Akash Gaurav', email: 'super-admin@example.com', role: 'super_admin' },
  { id: 'admin', name: 'Arjun Rana', email: 'admin@example.com', role: 'admin' },
  { id: 'admin2', name: 'Nisha Patel', email: 'admin2@example.com', role: 'admin' },
  { id: 'employee', name: 'Riya Sharma', email: 'employee@example.com', role: 'employee' },
  { id: 'agent1', name: 'Priya Mehta', email: 'priya@example.com', role: 'agent' },
  { id: 'agent2', name: 'Daniel Reed', email: 'daniel@example.com', role: 'agent' },
  { id: 'agent3', name: 'Samira Khan', email: 'samira@example.com', role: 'agent' },
]

const seedLeads: [string, string, string, Lead['stage'], string, number | null][] = [
  ['Northbridge Dental', 'Emily Carter', 'agent1', 'qualified', 'Referral', 0],
  ['Brightside Dental Studio', 'Maya Desai', 'agent2', 'contacted', 'Website', 0],
  ['Crown Point Dental', 'James Wilson', 'agent1', 'new', 'Website', 1],
  ['Harbour Dental Group', 'Amelia Brooks', 'agent3', 'qualified', 'Conference', 2],
  ['Oakfield Dental', 'Oscar Grant', 'agent1', 'contacted', 'Direct outreach', 4],
  ['Riverside Dental', 'Freya Turner', 'agent3', 'new', 'Referral', 5],
  ['Elm Park Dental', 'Liam Mills', 'agent2', 'new', 'Website', null],
  ['Willow Dental Care', 'Sofia Bennett', 'agent2', 'contacted', 'Website', null],
  ['The Crown Collective', 'Hugo Martin', 'agent3', 'qualified', 'Conference', null],
  ['Rosebank Dentistry', 'Alice Brown', 'agent1', 'new', 'Referral', null],
  ['West End Dental', 'Noah Clarke', 'agent2', 'won', 'Referral', null],
  ['Parkside Smiles', 'Isla Hughes', 'agent1', 'won', 'Website', null],
  ['Greenwood Dental Studio', 'Oliver Hall', 'agent3', 'won', 'Conference', null],
  ['The Implant Rooms', 'Ava Robinson', 'agent1', 'won', 'Direct outreach', null],
]

function initialData(): Workspace {
  const leads: Lead[] = seedLeads.map(([practice, contact, agent_id, stage, source, days], index) => ({
    id: `lead-${index}`, practice, contact, agent_id, stage, source,
    email: `${contact.split(' ')[0].toLowerCase()}@example.com`, phone: `+44 7700 900${120 + index}`,
    address: '', notes: index === 0 ? 'Interested in zirconia crowns. Follow up about turnaround times.' : '',
    follow_up: days === null ? null : relativeDate(days), created_at: relativeDate(-3 - index),
  }))
  const customers: Customer[] = leads.filter((lead) => lead.stage === 'won').map((lead, index) => ({
    ...contactDetails(lead), id: `customer-${index}`, lead_id: lead.id, agent_id: lead.agent_id, created_at: relativeDate(-1 - index),
  }))
  const documents: Workspace['documents'] = customers.map((customer, index) => ({
    id: `document-${index}`, number: 1004 - index, customer_id: customer.id, bill_to: contactDetails(customer),
    kind: index === 3 ? 'quote' : 'invoice', issued_on: relativeDate(-7 - index), due_on: relativeDate(index === 2 ? -2 : 12),
    items: [{ description: ['Zirconia crowns', 'Implant-supported bridge', 'Full-contour crowns', 'Custom implant abutments'][index], quantity: 4, rate: [450, 720, 560, 380][index] * unitScale }],
    notes: '', quote_id: null,
  }))
  return {
    members: demoMembers, leads, customers, documents,
    payments: [
      { id: 'payment-1', invoice_id: 'document-0', amount: 1800 * unitScale, received_on: relativeDate(-2), method: 'Bank transfer', reference: 'WEST-108' },
      { id: 'payment-2', invoice_id: 'document-1', amount: 960 * unitScale, received_on: relativeDate(-1), method: 'Card', reference: 'PARK-162' },
    ],
  }
}

const demoKey = `millingworks.crm.demo.v1.${unitScale}`

export function demoData() {
  const stored = localStorage.getItem(demoKey)
  return stored ? JSON.parse(stored) as Workspace : initialData()
}

export function demoView(member: Member): Workspace {
  const data = demoData()
  if (member.role !== 'agent') return data
  return {
    members: [member],
    leads: data.leads.filter((lead) => lead.agent_id === member.id),
    customers: data.customers.filter((customer) => customer.agent_id === member.id),
    documents: [],
    payments: [],
  }
}

export function applyDemo(member: Member, command: Command) {
  const data = demoData()
  const visible = demoView(member)
  const agent = (id: string) => {
    if (!visible.members.some((item) => item.id === id && item.role === 'agent')) throw new Error('Choose an available agent.')
    return id
  }
  const requireBilling = () => {
    if (member.role === 'agent') throw new Error('Billing requires a staff account.')
  }
  const id = () => crypto.randomUUID()
  switch (command.type) {
    case 'saveLead': {
      agent(command.input.agent_id)
      if (!command.id) {
        data.leads.unshift({ ...command.input, id: id(), created_at: new Date().toISOString() })
        break
      }
      const lead = visible.leads.find((item) => item.id === command.id)
      if (!lead || lead.stage === 'won') throw new Error('This lead can no longer be edited.')
      data.leads = data.leads.map((item) => item.id === lead.id ? { ...lead, ...command.input } : item)
      break
    }
    case 'convertLead': {
      const lead = visible.leads.find((item) => item.id === command.id)
      if (!lead || lead.stage === 'lost') throw new Error('Reopen this lead before converting it.')
      if (lead.stage === 'won') return
      data.customers.unshift({ ...contactDetails(lead), id: id(), agent_id: lead.agent_id, lead_id: lead.id, created_at: new Date().toISOString() })
      data.leads = data.leads.map((item) => item.id === lead.id ? { ...item, stage: 'won', follow_up: null } : item)
      break
    }
    case 'saveCustomer': {
      if (!command.id) {
        requireBilling()
        agent(command.input.agent_id)
        data.customers.unshift({ ...command.input, id: id(), lead_id: null, created_at: new Date().toISOString() })
        break
      }
      const customer = visible.customers.find((item) => item.id === command.id)
      if (!customer) throw new Error('Customer not found.')
      data.customers = data.customers.map((item) => item.id === customer.id ? { ...item, ...contactDetails(command.input) } : item)
      break
    }
    case 'createDocument': {
      requireBilling()
      if (data.documents.some((doc) => doc.id === command.requestId)) return
      const customer = data.customers.find((item) => item.id === command.input.customer_id)
      if (!customer) throw new Error('Customer not found.')
      data.documents.unshift({ ...command.input, id: command.requestId, number: 1 + Math.max(1000, ...data.documents.map((doc) => doc.number)), bill_to: contactDetails(customer), quote_id: null })
      break
    }
    case 'invoiceQuote': {
      requireBilling()
      const quote = data.documents.find((doc) => doc.id === command.id && doc.kind === 'quote')
      if (!quote || (quote.due_on && quote.due_on < dateKey())) throw new Error('Only an open quotation can be invoiced.')
      if (data.documents.some((doc) => doc.quote_id === quote.id)) return
      const customer = data.customers.find((item) => item.id === quote.customer_id)!
      data.documents.unshift({
        ...quote, id: id(), kind: 'invoice', number: 1 + Math.max(...data.documents.map((doc) => doc.number)),
        quote_id: quote.id, bill_to: contactDetails(customer), issued_on: dateKey(), due_on: relativeDate(30),
      })
      break
    }
    case 'recordPayment': {
      requireBilling()
      if (data.payments.some((payment) => payment.id === command.requestId)) return
      const invoice = data.documents.find((doc) => doc.id === command.input.invoice_id && doc.kind === 'invoice')
      if (!invoice || command.input.amount <= 0 || command.input.amount > total(invoice) - paid(invoice, data.payments)) {
        throw new Error('Enter an amount within the invoice balance.')
      }
      data.payments.unshift({ ...command.input, id: command.requestId })
      break
    }
    case 'setStaffRole': {
      if (member.role !== 'super_admin') throw new Error('Only a Super Admin can change staff roles.')
      data.members = data.members.map((item) => item.id === command.id && (item.role === 'admin' || item.role === 'employee')
        ? { ...item, role: command.role }
        : item)
      break
    }
    case 'setMemberName': {
      if (member.role !== 'super_admin') throw new Error('Only a Super Admin can update team names.')
      const name = command.name.trim()
      if (!name || name.length > 100) throw new Error('Enter a name between 1 and 100 characters.')
      data.members = data.members.map((item) => item.id === command.id ? { ...item, name } : item)
      break
    }
  }
  localStorage.setItem(demoKey, JSON.stringify(data))
}
