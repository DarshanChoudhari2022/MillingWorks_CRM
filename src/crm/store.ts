import { createClient, FunctionsHttpError } from '@supabase/supabase-js'
import { applyDemo, demoMembers, demoView } from './demo'
import { contactDetails, dateKey, openLead, total, type Command, type Customer, type Lead, type Member, type Stage, type Workspace } from './model'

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

export type WorkspaceSession = { member: Member; overview?: OverviewSummary; members?: Member[] }

export async function currentSession(includeOverview: boolean): Promise<WorkspaceSession | null> {
  if (isDemo) {
    const id = localStorage.getItem(demoSessionKey) ?? demoMembers[0].id
    const member = demoView(demoMembers[0]).members.find((member) => member.id === id)
    return member ? { member } : null
  }
  if (!supabase) throw new Error(configurationError)
  const response = await supabase.auth.getSession()
  ensureSuccess(response)
  const { session } = response.data
  if (!session) return null
  return enterWorkspace(session.user.id, includeOverview)
}

async function enterWorkspace(id: string, includeOverview: boolean): Promise<WorkspaceSession> {
  const client = supabase!
  const initial = includeOverview
    ? check(await client.rpc('crm_enter_workspace', { local_day: dateKey() })) as WorkspaceSession | null
    : null
  if (initial?.member.id === id) return initial
  if (!includeOverview) {
    const member = check(await client.from('crm_members').select('id,name,email,role').eq('id', id).maybeSingle()) as Member | null
    if (member) return { member }
  }
  await client.auth.signOut({ scope: 'local' })
  throw new Error('Your account needs a CRM role. Contact your administrator.')
}

export function onSessionChange(callback: (userId: string | null) => void) {
  const subscription = supabase?.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') callback(session?.user.id ?? null)
  }).data.subscription
  return () => subscription?.unsubscribe()
}

export async function demoLogin(id: string) {
  localStorage.setItem(demoSessionKey, id)
  return currentSession(false)
}

export async function login(email: string, password: string, includeOverview: boolean) {
  if (!supabase) throw new Error(configurationError)
  const response = await supabase.auth.signInWithPassword({ email, password })
  ensureSuccess(response)
  if (!response.data.user) throw new Error('Sign-in did not return an account.')
  return enterWorkspace(response.data.user.id, includeOverview)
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
const freshnessMs = 30_000
const screenTables: Record<string, readonly (keyof Workspace)[]> = {
  '/': ['members'],
  '/leads': ['members', 'leads'],
  '/customers': ['members', 'customers'],
  '/billing': ['customers', 'documents', 'payments'],
  '/reports': ['members', 'leads', 'customers', 'documents', 'payments'],
  '/team': ['members'],
}

function resource<T>(fetch: () => Promise<T>, initial?: T) {
  let value = initial
  let expires = initial === undefined ? 0 : Date.now() + freshnessMs
  let pending: Promise<T> | undefined
  return {
    peek: () => value,
    load() {
      if (value !== undefined && Date.now() < expires) return Promise.resolve(value)
      if (pending) return pending
      const shared = fetch().then((result) => {
        if (pending === shared) {
          value = result
          expires = Date.now() + freshnessMs
        }
        return result
      }).finally(() => {
        if (pending === shared) pending = undefined
      })
      pending = shared
      return shared
    },
    invalidate() {
      expires = 0
      pending = undefined
    },
  }
}

type OverviewSummary = Omit<Overview, 'data'> & Pick<Workspace, 'leads' | 'customers'>

export function createWorkspace(member: Member, initial?: WorkspaceSession) {
  const staff = member.role !== 'agent'
  const read = <K extends keyof Workspace>(table: K, records?: Workspace[K]) => resource(async () => {
    if (isDemo) return demoView(member)[table]
    if (!staff && table === 'members') return [member] as Workspace[K]
    if (!staff && (table === 'documents' || table === 'payments')) return [] as Workspace[K]
    return rows(table)
  }, records)
  const collections = {
    members: read('members', initial?.members), leads: read('leads'), customers: read('customers'),
    documents: read('documents'), payments: read('payments'),
  }
  const summary = resource<OverviewSummary>(async () => {
    const today = dateKey()
    if (!isDemo) return check(await supabase!.rpc('crm_overview', { local_day: today })) as OverviewSummary
    const data = demoView(member)
    return {
      pipeline: pipelineStages.map((stage) => data.leads.filter((lead) => lead.stage === stage).length),
      customerCount: data.customers.length,
      dueCount: data.leads.filter((lead) => openLead(lead) && lead.follow_up && lead.follow_up <= today).length,
      leads: data.leads,
      customers: data.customers,
    }
  }, initial?.overview)
  const finance = resource<Finance>(async () => {
    if (!staff) return { received: 0, outstanding: 0 }
    if (!isDemo) return check(await supabase!.rpc('crm_finance_summary')) as Finance
    const data = demoView(member)
    const received = data.payments.reduce((sum, payment) => sum + payment.amount, 0)
    const invoiced = data.documents.filter((doc) => doc.kind === 'invoice').reduce((sum, doc) => sum + total(doc), 0)
    return { received, outstanding: invoiced - received }
  })

  return {
    snapshot(screen: string): { data: Workspace; overview?: Overview } | undefined {
      const required = screenTables[screen] ?? []
      const data = { ...emptyWorkspace }
      for (const table of required) {
        const records = collections[table].peek()
        if (records === undefined) return
        Object.assign(data, { [table]: records })
      }
      if (screen !== '/') return { data }
      const overview = summary.peek()
      if (!overview) return
      data.leads = overview.leads
      data.customers = overview.customers
      return { data, overview: { ...overview, data } }
    },
    load(screen: string) {
      const required = screenTables[screen] ?? []
      const requests: Promise<unknown>[] = required.map((table) => collections[table].load())
      if (screen === '/') requests.push(summary.load())
      return Promise.all(requests)
    },
    finance,
    invalidate(command: Command) {
      switch (command.type) {
        case 'saveLead':
          collections.leads.invalidate()
          summary.invalidate()
          break
        case 'convertLead':
          collections.leads.invalidate()
          collections.customers.invalidate()
          summary.invalidate()
          break
        case 'saveCustomer':
          collections.customers.invalidate()
          summary.invalidate()
          break
        case 'createDocument':
        case 'invoiceQuote':
          collections.documents.invalidate()
          finance.invalidate()
          break
        case 'recordPayment':
          collections.payments.invalidate()
          finance.invalidate()
          break
        case 'setStaffRole':
        case 'setMemberName':
          collections.members.invalidate()
          break
      }
    },
  }
}

export async function loadLinkedCustomer(member: Member, lead: Lead): Promise<Customer | null> {
  if (isDemo) return demoView(member).customers.find((customer) => customer.lead_id === lead.id) ?? null
  return check(await supabase!.from(tables.customers).select('*').eq('lead_id', lead.id).maybeSingle()) as Customer | null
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
    case 'setMemberName':
      check(await client.rpc('crm_set_member_name', { member_key: command.id, new_name: command.name }))
      break
  }
}
