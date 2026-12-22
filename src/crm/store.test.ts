import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { Member } from './model'

const { from, rpc } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from, rpc }) }))

const staff: Member = { id: 'staff', role: 'admin', name: 'Admin', email: 'admin@example.test' }
let createWorkspace: typeof import('./store').createWorkspace

beforeAll(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.test')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key')
  createWorkspace = (await import('./store')).createWorkspace
})

afterAll(() => vi.unstubAllEnvs())

beforeEach(() => {
  from.mockReset()
  rpc.mockReset()
  from.mockImplementation((table: string) => ({
    select: () => ({
      order: () => ({ limit: () => Promise.resolve({ data: [{ id: table }], error: null }) }),
    }),
  }))
})

test('prefetched tabs render from shared collections and avoid repeat network work', async () => {
  const workspace = createWorkspace(staff)
  await Promise.all([workspace.load('/leads'), workspace.load('/customers')])
  expect(from.mock.calls.flat()).toEqual(['crm_members', 'crm_leads', 'crm_customers'])
  expect(workspace.snapshot('/leads')?.data.leads).toHaveLength(1)
  expect(workspace.snapshot('/customers')?.data.customers).toHaveLength(1)
  await workspace.load('/team')
  await workspace.load('/leads')
  await workspace.load('/customers')
  expect(from).toHaveBeenCalledTimes(3)

  workspace.invalidate({ type: 'convertLead', id: 'lead' })
  expect(workspace.snapshot('/customers')?.data.customers).toHaveLength(1)
  await workspace.load('/customers')
  expect(from.mock.calls.flat()).toEqual(['crm_members', 'crm_leads', 'crm_customers', 'crm_customers'])
  expect(createWorkspace({ ...staff, id: 'another-user' }).snapshot('/customers')).toBeUndefined()
})

test('a response started before a write cannot overwrite the refreshed overview', async () => {
  type Summary = { pipeline: number[]; dueCount: number; customerCount: number; leads: []; customers: [] }
  function summary(count: number): Summary {
    return { pipeline: [count, 0, 0], dueCount: 0, customerCount: 0, leads: [], customers: [] }
  }
  let resolveOld!: (result: { data: Summary; error: null }) => void
  rpc.mockReturnValueOnce(new Promise((resolve) => { resolveOld = resolve }))
    .mockResolvedValueOnce({ data: summary(2), error: null })
  const workspace = createWorkspace(staff)
  const oldLoad = workspace.load('/')
  workspace.invalidate({ type: 'convertLead', id: 'lead' })
  await workspace.load('/')
  resolveOld({ data: summary(1), error: null })
  await oldLoad
  expect(workspace.snapshot('/')?.overview?.pipeline).toEqual([2, 0, 0])
})
