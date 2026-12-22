import { createClient, FunctionsHttpError } from '@supabase/supabase-js'
import { applyDemo, demoMembers, demoView } from './demo'
import { contactDetails, dateKey, openLead, type Command, type Line, type Member, type Stage, type Workspace } from './model'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const configurationError = Boolean(url) !== Boolean(key) ? 'Set both the Supabase URL and publishable key.' : ''
const supabase = url && key ? createClient(url, key, { auth: { detectSessionInUrl: false } }) : null
const demoSessionKey = 'millingworks.crm.demo.member'

export const isDemo = !url && !key

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  ensureSuccess({ error })
  return data
}

function ensureSuccess({ error }: { error: { message: string } | null }) {
  if (error) throw new Error(error.message)
}

export async function currentMember(): Promise<Member | null> {
  if (isDemo) {
    const id = localStorage.getItem(demoSessionKey) ?? demoMembers[0].id
    return demoView(demoMembers[0]).members.find((member) => member.id === id) ?? null
  }
  if (!supabase) throw new Error(configurationError)
  const response = await supabase.auth.getSession()
  ensureSuccess(response)
  const { session } = response.data
  if (!session) return null
  return readMember(session.user.id)
}

async function readMember(id: string): Promise<Member> {
  const member = check(await supabase!.from('crm_members').select('id,name,email,role').eq('id', id).maybeSingle())
  if (!member) {
    await supabase!.auth.signOut({ scope: 'local' })
    throw new Error('Your account needs a CRM role. Contact your administrator.')
  }
  return member as Member
}

export function onSessionEnded(callback: () => void) {
  const subscription = supabase?.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') callback()
  }).data.subscription
  return () => subscription?.unsubscribe()
}

export async function demoLogin(id: string) {
  localStorage.setItem(demoSessionKey, id)
  return currentMember()
}

export async function login(email: string, password: string) {
  if (!supabase) throw new Error(configurationError)
  const response = await supabase.auth.signInWithPassword({ email, password })
  ensureSuccess(response)
  if (!response.data.user) throw new Error('Sign-in did not return an account.')
  return readMember(response.data.user.id)
}

export async function logout() {
  if (isDemo) localStorage.setItem(demoSessionKey, 'signed-out')
  if (supabase) ensureSuccess(await supabase.auth.signOut({ scope: 'local' }))
}

export async function resetPassword(memberId: string, password: string) {
  if (isDemo) return
  const { error } = await supabase!.functions.invoke('crm-reset-password', { body: { memberId, password } })
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null)
    if (typeof body?.error === 'string') throw new Error(body.error)
  }
  ensureSuccess({ error })
}

const tables = {
  members: 'crm_members', leads: 'crm_leads', customers: 'crm_customers',
  documents: 'crm_documents', payments: 'crm_payments',
} as const

async function readPages<T extends { id: string }>(fetchPage: (cursor?: string) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const items: T[] = []
  let cursor: string | undefined
  for (;;) {
    const page = check(await fetchPage(cursor)) ?? []
    items.push(...page)
    if (page.length < 250) return items
    cursor = page[page.length - 1].id
  }
}

async function rows<K extends keyof Workspace>(kind: K): Promise<Workspace[K]> {
  return await readPages((cursor) => {
    const query = supabase!.from(tables[kind]).select('*').order('id').limit(250)
    return cursor ? query.gt('id', cursor) : query
  }) as Workspace[K]
}

export const pipelineStages = ['new', 'contacted', 'qualified'] as const satisfies readonly Stage[]
export type Overview = { pipeline: number[]; customerCount: number; dueCount: number; data: Workspace }
export type Finance = { received: number; outstanding: number }
const emptyWorkspace: Workspace = { members: [], leads: [], customers: [], documents: [], payments: [] }
const inFlight = new Map<string, Promise<Workspace | Overview | Finance>>()

function share<T extends Workspace | Overview | Finance>(key: string, load: () => Promise<T>): Promise<T> {
  const pending = inFlight.get(key)
  if (pending) return pending as Promise<T>
  const result = load().finally(() => {
    if (inFlight.get(key) === result) inFlight.delete(key)
  })
  inFlight.set(key, result)
  return result
}

export function loadOverview(member: Member): Promise<Overview> {
  return share(member.id + '/overview', async () => {
    const today = dateKey()
    if (isDemo) {
      const data = demoView(member)
      return {
        data, customerCount: data.customers.length,
        pipeline: pipelineStages.map((stage) => data.leads.filter((lead) => lead.stage === stage).length),
        dueCount: data.leads.filter((lead) => openLead(lead) && lead.follow_up && lead.follow_up <= today).length,
      }
    }
    const client = supabase!
    const leadCount = () => client.from(tables.leads).select('id', { count: 'exact', head: true })
    const count = async (request: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
      const response = await request
      ensureSuccess(response)
      return response.count ?? 0
    }
    const [pipeline, customerCount, dueCount, leads, customers, members] = await Promise.all([
      Promise.all(pipelineStages.map((stage) => count(leadCount().eq('stage', stage)))),
      count(client.from(tables.customers).select('id', { count: 'exact', head: true })),
      count(leadCount().in('stage', pipelineStages).lte('follow_up', today)),
      client.from(tables.leads).select('*').in('stage', pipelineStages).not('follow_up', 'is', null).order('follow_up').order('id').limit(3).then(check),
      client.from(tables.customers).select('*').order('created_at', { ascending: false }).order('id').limit(4).then(check),
      member.role === 'agent' ? [member] : rows('members'),
    ])
    return { pipeline, customerCount, dueCount, data: { ...emptyWorkspace, members, leads: leads ?? [], customers: customers ?? [] } }
  })
}

export function loadWorkspace(member: Member, screen: string): Promise<Workspace> {
  return share(member.id + '/screen' + screen, () => readWorkspace(member, screen))
}

async function readWorkspace(member: Member, screen: string): Promise<Workspace> {
  if (isDemo) return demoView(member)
  const staff = member.role !== 'agent'
  const reporting = screen === '/reports'
  const billing = staff && ['/billing', '/customers', '/reports'].includes(screen)
  const [members, leads, customers, documents, payments] = await Promise.all([
    staff ? rows('members') : [member],
    reporting || screen === '/leads' ? rows('leads') : [],
    ['/leads', '/customers', '/billing', '/reports'].includes(screen) ? rows('customers') : [],
    billing ? rows('documents') : [],
    billing ? rows('payments') : [],
  ])
  return { members, leads, customers, documents, payments }
}

export function loadFinance(member: Member): Promise<Finance> {
  return share(member.id + '/finance', async () => {
    const data = isDemo ? demoView(member) : null
    const [invoices, payments] = data ? [data.documents.filter((doc) => doc.kind === 'invoice'), data.payments] : await Promise.all([
      readPages<{ id: string; items: Line[] }>((cursor) => {
        const query = supabase!.from(tables.documents).select('id,items').eq('kind', 'invoice').order('id').limit(250)
        return cursor ? query.gt('id', cursor) : query
      }),
      readPages<{ id: string; amount: number }>((cursor) => {
        const query = supabase!.from(tables.payments).select('id,amount').order('id').limit(250)
        return cursor ? query.gt('id', cursor) : query
      }),
    ])
    const received = payments.reduce((sum, payment) => sum + payment.amount, 0)
    const invoiced = invoices.reduce((sum, doc) => sum + doc.items.reduce((amount, line) => amount + line.rate * line.quantity, 0), 0)
    return { received, outstanding: invoiced - received }
  })
}

export async function loadCustomerBilling(customer: string): Promise<Pick<Workspace, 'documents' | 'payments'>> {
  const client = supabase!
  const [documents, payments] = await Promise.all([
    readPages((cursor) => {
      const query = client.from(tables.documents).select('*').eq('customer_id', customer).order('id').limit(250)
      return cursor ? query.gt('id', cursor) : query
    }),
    readPages((cursor) => {
      const query = client.from(tables.payments).select('*,crm_documents!inner(customer_id)').eq('crm_documents.customer_id', customer).order('id').limit(250)
      return cursor ? query.gt('id', cursor) : query
    }),
  ])
  return { documents, payments }
}

export async function execute(member: Member, command: Command) {
  if (isDemo) return applyDemo(member, command)
  const client = supabase!
  switch (command.type) {
    case 'saveLead':
      if (command.id) check(await client.from('crm_leads').update(command.input).eq('id', command.id).select('id').single())
      else check(await client.from('crm_leads').insert(command.input))
      break
    case 'convertLead':
      check(await client.rpc('crm_convert_lead', { lead_key: command.id }))
      break
    case 'saveCustomer':
      if (command.id) check(await client.from('crm_customers').update(contactDetails(command.input)).eq('id', command.id).select('id').single())
      else check(await client.from('crm_customers').insert(command.input))
      break
    case 'createDocument':
      check(await client.rpc('crm_issue_document', { entry: command.input, request_key: command.requestId }))
      break
    case 'invoiceQuote':
      check(await client.rpc('crm_invoice_quote', { quote_key: command.id }))
      break
    case 'recordPayment':
      check(await client.rpc('crm_record_payment', { entry: command.input, request_key: command.requestId }))
      break
    case 'setStaffRole':
      check(await client.rpc('crm_set_staff_role', { member_key: command.id, new_role: command.role }))
      break
  }
  for (const key of inFlight.keys()) {
    if (key.startsWith(member.id + '/')) inFlight.delete(key)
  }
}
