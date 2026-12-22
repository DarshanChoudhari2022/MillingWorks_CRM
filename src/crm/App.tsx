import { Buildings, CaretDown, ChartBar, CheckCircle, House, Kanban, Receipt, SignOut, UsersThree, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { MillingWorksLogo } from '../brand/MillingWorksLogo'
import { siteUrl } from '../content/routeMetadata'
import { Dashboard } from './Dashboard'
import { InstallApp } from './InstallApp'
import { demoMembers } from './demo'
import { CustomerDetails, CustomerEditor, DocumentDetails, DocumentEditor, LeadDetails, LeadEditor, PaymentEditor } from './Forms'
import { Billing, Customers, Leads, Reports, Team } from './Pages'
import { canBill, canManageTeam, documentNumber, roles, type BillingDocument, type Command, type Customer, type Lead, type Member, type Workspace } from './model'
import { createWorkspace, currentSession, demoLogin, execute, isDemo, loadCustomerBilling, loadLinkedCustomer, login, logout, onSessionChange, resetPassword, type WorkspaceSession } from './store'
import { Avatar, Modal } from './ui'

const sections = [
  { name: 'Overview', mobile: 'Home', path: '/', icon: House },
  { name: 'Leads', mobile: 'Leads', path: '/leads', icon: Kanban },
  { name: 'Customers', mobile: 'Customers', path: '/customers', icon: Buildings },
  { name: 'Billing', mobile: 'Billing', path: '/billing', icon: Receipt, staff: true },
  { name: 'Reports', mobile: 'Reports', path: '/reports', icon: ChartBar },
]

type Dialog =
  | { type: 'lead'; entry: Lead }
  | { type: 'editLead'; entry?: Lead }
  | { type: 'customer'; entry: Customer }
  | { type: 'editCustomer'; entry?: Customer }
  | { type: 'createDocument'; kind: BillingDocument['kind'] }
  | { type: 'document' | 'payment'; entry: BillingDocument }
  | { type: 'staffRole'; entry: Member }
  | { type: 'password'; entry: Member }
  | { type: 'name'; entry: Member }
  | { type: 'account' }

const errorText = (cause: unknown) => cause instanceof Error ? cause.message : 'Something went wrong. Try again.'

function LoginScreen({ enter, error }: { enter: (session: WorkspaceSession) => void; error: string }) {
  const { pathname } = useLocation()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  return <main className="crm-login">
    <div className="crm-login-card">
      <a href={siteUrl + '/'} aria-label="Milling Works website"><MillingWorksLogo decorative /></a>
      <h1>Sign in to CRM</h1>
      <p>{isDemo ? 'Choose a role to explore the demo workspace.' : 'Use your Milling Works workspace account.'}</p>
      {(notice || error) && <div className="crm-error" role="alert">{notice || error}</div>}
      <form className="crm-form" onSubmit={async (event) => {
        event.preventDefault()
        setNotice('')
        setBusy(true)
        const fields = new FormData(event.currentTarget)
        try {
          const session = isDemo
            ? await demoLogin(String(fields.get('role')))
            : await login(String(fields.get('email')).trim(), String(fields.get('password')), pathname === '/')
          if (session) enter(session)
        } catch (cause) {
          setNotice(errorText(cause))
        } finally {
          setBusy(false)
        }
      }}>
        {isDemo ? <label>Demo account<select name="role">{demoMembers.map((member) => <option key={member.id} value={member.id}>{roles[member.role]} · {member.name}</option>)}</select></label>
          : <><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label></>}
        <button className="crm-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  </main>
}

export function CrmApp() {
  const [session, setSession] = useState<WorkspaceSession | null>(null)
  const { pathname } = useLocation()
  const openOverview = useRef(pathname === '/')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const unsubscribe = onSessionChange((userId) => {
      if (active) setSession((current) => current?.member.id === userId ? current : null)
    })
    currentSession(openOverview.current).then((user) => { if (active) setSession(user) })
      .catch((cause) => { if (active) setError(errorText(cause)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false; unsubscribe() }
  }, [])
  if (loading) return <main className="crm-loading" role="status">Opening workspace…</main>
  if (!session) return <LoginScreen enter={(user) => { setError(''); setSession(user) }} error={error} />
  return <WorkspaceView key={session.member.id} session={session} setSession={setSession} />
}

function WorkspaceView({ session, setSession }: { session: WorkspaceSession; setSession: (session: WorkspaceSession | null) => void }) {
  const { member } = session
  const [workspace] = useState(() => createWorkspace(member, session))
  const [, renderWorkspace] = useState(0)
  const [linkedCustomer, setLinkedCustomer] = useState<Customer | null>(null)
  const [customerBilling, setCustomerBilling] = useState<Pick<Workspace, 'documents' | 'payments'> | null>(null)
  const [reload, setReload] = useState(0)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [busy, setBusy] = useState(false)
  const mutating = useRef(false)
  const [dialogError, setDialogError] = useState('')
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const screen = location.pathname
  const current = workspace.snapshot(screen)
  const data = current?.data
  const ready = Boolean(current)
  const finance = workspace.finance.peek() ?? null
  const refresh = () => setReload((value) => value + 1)

  useEffect(() => {
    let active = true
    setError('')
    workspace.load(screen).then(() => { if (active) renderWorkspace((value) => value + 1) })
      .catch((cause) => { if (active) setError(errorText(cause)) })
    return () => { active = false }
  }, [reload, screen, workspace])

  useEffect(() => {
    if (!ready || screen !== '/' || !canBill(member)) return
    let active = true
    workspace.finance.load().then(() => { if (active) renderWorkspace((value) => value + 1) })
      .catch((cause) => { if (active) setError(errorText(cause)) })
    return () => { active = false }
  }, [member, ready, reload, screen, workspace])

  useEffect(() => {
    if (!ready || screen !== '/') return
    const timer = window.setTimeout(() => {
      for (const path of ['/leads', '/customers']) void workspace.load(path).catch(() => {})
    }, 120)
    return () => window.clearTimeout(timer)
  }, [ready, screen, workspace])

  useEffect(() => {
    function refreshVisibleWorkspace() {
      if (document.visibilityState === 'visible') setReload((value) => value + 1)
    }
    document.addEventListener('visibilitychange', refreshVisibleWorkspace)
    return () => document.removeEventListener('visibilitychange', refreshVisibleWorkspace)
  }, [])

  useEffect(() => {
    if (isDemo || !canBill(member) || dialog?.type !== 'customer') return
    let active = true
    loadCustomerBilling(dialog.entry.id).then((result) => { if (active) setCustomerBilling(result) })
      .catch((cause) => { if (active) setDialogError(errorText(cause)) })
    return () => { active = false }
  }, [dialog, member])

  useEffect(() => {
    if (dialog?.type !== 'lead' || dialog.entry.stage !== 'won') return
    let active = true
    loadLinkedCustomer(member, dialog.entry).then((result) => { if (active) setLinkedCustomer(result) })
      .catch((cause) => { if (active) setDialogError(errorText(cause)) })
    return () => { active = false }
  }, [dialog, member])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 4400)
    return () => window.clearTimeout(timer)
  }, [toast])

  function open(next: Dialog | null) {
    if (mutating.current) return
    setDialogError('')
    if (!next) setCustomerBilling(null)
    setDialog(next)
  }

  async function save(command: Command, message: string) {
    if (mutating.current) return
    mutating.current = true
    setBusy(true)
    setDialogError('')
    try {
      await execute(member, command)
      workspace.invalidate(command)
      if (command.type === 'setMemberName' && command.id === member.id) {
        setSession({ member: { ...member, name: command.name.trim() } })
      }
      setDialog(null)
      setCustomerBilling(null)
      setToast(message)
      refresh()
    } catch (cause) {
      setDialogError(errorText(cause))
    } finally {
      mutating.current = false
      setBusy(false)
    }
  }

  const addLead = () => open({ type: 'editLead' })
  const showLead = (entry: Lead) => {
    setLinkedCustomer(null)
    open({ type: 'lead', entry })
  }
  const showCustomer = (entry: Customer) => {
    setCustomerBilling(null)
    open({ type: 'customer', entry })
  }
  const showDocument = (entry: BillingDocument) => open({ type: 'document', entry })
  const allowed = sections.filter((item) => !item.staff || canBill(member))
  const account = (
          <button className="crm-account" onClick={() => open({ type: 'account' })} aria-label="Your account" disabled={!data}>
            <Avatar name={member.name} /><span><strong>{member.name}</strong><small>{roles[member.role]}</small></span><CaretDown size={14} />
          </button>
  )
  const actions = { save, busy, close: () => open(null) }
  function warm(path: string) {
    return {
      onPointerEnter: () => { void workspace.load(path).catch(() => {}) },
      onFocus: () => { void workspace.load(path).catch(() => {}) },
    }
  }
  let dialogContent
  let dialogTitle = ''
  if (dialog && data) {
    const relatedBilling = dialog.type === 'customer' || (
      (dialog.type === 'document' || dialog.type === 'payment') &&
      customerBilling?.documents.some((item) => item.id === dialog.entry.id)
    )
    const detailData = relatedBilling && customerBilling ? { ...data, ...customerBilling } : data
    switch (dialog.type) {
      case 'account':
        dialogTitle = 'Your account'
        dialogContent = <div className="crm-form">
          <div className="crm-record"><Avatar name={member.name} /><span className="crm-record-link"><strong>{member.name}</strong><small>{roles[member.role]} · {member.email}</small></span></div>
          {isDemo && <label>Switch demo account<select value={member.id} onChange={async (event) => {
            try {
              const user = await demoLogin(event.target.value)
              navigate('/')
              setSession(user)
            } catch (cause) { setDialogError(errorText(cause)) }
          }}>{data.members.length > 1 ? data.members.map((item) => <option key={item.id} value={item.id}>{roles[item.role]} · {item.name}</option>)
            : demoMembers.map((item) => <option key={item.id} value={item.id}>{roles[item.role]} · {item.name}</option>)}</select></label>}
          {canManageTeam(member) && <Link className="crm-button crm-button--secondary" to="/team" onClick={actions.close}><UsersThree size={19} /> View team</Link>}
          <InstallApp />
          <button className="crm-button crm-button--secondary" onClick={async () => {
            try { await logout(); setSession(null); navigate('/') } catch (cause) { setDialogError(errorText(cause)) }
          }}><SignOut size={19} /> Sign out</button>
        </div>
        break
      case 'lead':
        dialogTitle = dialog.entry.practice
        dialogContent = <LeadDetails {...actions} data={data} lead={dialog.entry} linkedCustomer={linkedCustomer} edit={() => open({ type: 'editLead', entry: dialog.entry })} showCustomer={showCustomer} />
        break
      case 'editLead':
        dialogTitle = dialog.entry ? 'Edit lead' : 'New lead'
        dialogContent = <LeadEditor {...actions} data={data} member={member} lead={dialog.entry} />
        break
      case 'customer':
        dialogTitle = dialog.entry.practice
        dialogContent = <>
          {!isDemo && canBill(member) && !customerBilling && !dialogError && <p role="status">Loading billing documents…</p>}
          <CustomerDetails data={detailData} customer={dialog.entry} edit={() => open({ type: 'editCustomer', entry: dialog.entry })} showDocument={showDocument} />
        </>
        break
      case 'editCustomer':
        dialogTitle = dialog.entry ? 'Edit customer' : 'New customer'
        dialogContent = <CustomerEditor {...actions} data={data} customer={dialog.entry} />
        break
      case 'createDocument':
        dialogTitle = dialog.kind === 'invoice' ? 'New invoice' : 'New quotation'
        dialogContent = <DocumentEditor {...actions} data={data} kind={dialog.kind} />
        break
      case 'document':
        dialogTitle = documentNumber(dialog.entry)
        dialogContent = <DocumentDetails {...actions} data={detailData} doc={dialog.entry} payment={() => open({ type: 'payment', entry: dialog.entry })} />
        break
      case 'payment':
        dialogTitle = `Record payment · ${documentNumber(dialog.entry)}`
        dialogContent = <PaymentEditor {...actions} data={detailData} doc={dialog.entry} />
        break
      case 'staffRole':
        dialogTitle = `Change role · ${dialog.entry.name}`
        dialogContent = <form className="crm-form" onSubmit={(event) => {
          event.preventDefault()
          const role = new FormData(event.currentTarget).get('role') as 'admin' | 'employee'
          void save({ type: 'setStaffRole', id: dialog.entry.id, role }, 'Staff role updated.')
        }}>
          <label>Role<select name="role" defaultValue={dialog.entry.role}><option value="admin">Admin</option><option value="employee">Employee</option></select></label>
          <div className="crm-form-actions"><button className="crm-button" disabled={busy}>Save role</button></div>
        </form>
        break
      case 'name':
        dialogTitle = 'Edit team member name'
        dialogContent = <form className="crm-form" onSubmit={(event) => {
          event.preventDefault()
          const name = String(new FormData(event.currentTarget).get('name')).trim()
          if (!name) {
            setDialogError('Enter a name.')
            return
          }
          void save({ type: 'setMemberName', id: dialog.entry.id, name }, 'Name updated.')
        }}>
          <label>Name<input name="name" defaultValue={dialog.entry.name} autoComplete="name" maxLength={100} required /></label>
          <div className="crm-form-actions">
            <button type="button" className="crm-button crm-button--secondary" onClick={actions.close}>Cancel</button>
            <button className="crm-button" disabled={busy}>{busy ? 'Saving…' : 'Save name'}</button>
          </div>
        </form>
        break
      case 'password':
        dialogTitle = `Reset password · ${dialog.entry.name}`
        dialogContent = <form className="crm-form" onSubmit={async (event) => {
          event.preventDefault()
          if (mutating.current) return
          const fields = new FormData(event.currentTarget)
          const password = String(fields.get('password'))
          if (password !== fields.get('confirmation')) {
            setDialogError('The passwords do not match.')
            return
          }
          mutating.current = true
          setBusy(true)
          setDialogError('')
          try {
            await resetPassword(dialog.entry.id, password)
            setDialog(null)
            setToast(isDemo ? 'Demo password reset completed.' : 'Password updated.')
          } catch (cause) {
            setDialogError(errorText(cause))
          } finally {
            mutating.current = false
            setBusy(false)
          }
        }}>
          <p>Choose a unique passphrase with at least 12 characters.</p>
          <label>New password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
          <label>Confirm new password<input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
          <div className="crm-form-actions"><button className="crm-button" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button></div>
        </form>
        break
    }
  }

  return <div className="crm-shell">
    <a className="skip-link" href="#crm-main" onClick={(event) => { event.preventDefault(); document.getElementById('crm-main')?.focus() }}>Skip to content</a>
    <aside className="crm-sidebar">
      <a className="crm-brand" aria-label="Milling Works website" href={siteUrl + '/'}><MillingWorksLogo decorative /><span>CRM workspace</span></a>
      <nav className="crm-sidebar-nav" aria-label="Workspace">
        <div className="crm-nav-caption">Workspace</div>
        {allowed.map(({ path, name: label, icon: Icon }) => <NavLink to={path} end key={path} {...warm(path)}><Icon size={21} />{label}</NavLink>)}
        {canManageTeam(member) && <><div className="crm-nav-caption crm-nav-caption--spaced">Administration</div><NavLink to="/team" {...warm('/team')}><UsersThree size={21} /> Team</NavLink></>}
      </nav>
      <div className="crm-sidebar-bottom">
        {account}
        {isDemo && <span className="crm-demo-status"><i /> Demo workspace</span>}
      </div>
    </aside>
    <div className="crm-workspace">
      <header className="crm-topbar">
        <a className="crm-mobile-brand" href={siteUrl + '/'} aria-label="Milling Works website"><MillingWorksLogo decorative /></a>
        <div className="crm-header-actions">
          {isDemo && <span className="crm-mobile-demo">Demo</span>}
          {account}
        </div>
      </header>
      <main className="crm-main" id="crm-main" tabIndex={-1}>
        {error && <div className="crm-error" role="alert">{error} <button className="crm-text-link" onClick={() => void refresh()}>Retry</button></div>}
        {!data && !error && <section>
          <div className="crm-page-heading"><h1>{screen === '/team' ? 'Team' : allowed.find((item) => item.path === screen)?.name ?? 'Overview'}</h1></div>
          <div className="crm-panel crm-empty" role="status">Loading records…</div>
        </section>}
        {data && <Routes>
          <Route index element={current?.overview && <Dashboard overview={current.overview} finance={finance} member={member} newLead={addLead} showLead={showLead} showCustomer={showCustomer} />} />
          <Route path="leads" element={<Leads data={data} member={member} show={showLead} add={addLead} />} />
          <Route path="customers" element={<Customers data={data} member={member} show={showCustomer} add={() => open({ type: 'editCustomer' })} />} />
          {canBill(member) && <Route path="billing" element={<Billing data={data} add={(kind) => open({ type: 'createDocument', kind })} show={showDocument} />} />}
          <Route path="reports" element={<Reports data={data} member={member} />} />
          {canManageTeam(member) && <Route path="team" element={<Team data={data} member={member} manage={(entry) => open({ type: 'staffRole', entry })} reset={(entry) => open({ type: 'password', entry })} rename={(entry) => open({ type: 'name', entry })} />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>}
      </main>
    </div>
    <nav className="crm-bottom-nav" aria-label="Workspace">{allowed.map(({ path, mobile, icon: Icon }) => <NavLink key={path} to={path} end {...warm(path)}><Icon size={22} />{mobile}</NavLink>)}</nav>
    {toast && <div className="crm-toast" role="status"><CheckCircle size={22} /><span>{toast}</span><button className="crm-icon-button" aria-label="Dismiss message" onClick={() => setToast('')}><X size={16} /></button></div>}
    {dialog && dialogContent && <Modal key={dialog.type} title={dialogTitle} close={actions.close}>
      {dialogError && <div className="crm-error" role="alert">{dialogError}</div>}
      {dialogContent}
    </Modal>}
  </div>
}
