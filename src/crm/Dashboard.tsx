import { ArrowRight, Phone, WhatsappLogo, CalendarBlank, CurrencyCircleDollar, HandCoins, Kanban, Plus, UsersThree } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { canBill, dateKey, displayDate, money, openLead, stages, type Customer, type Lead, type Member } from './model'
import { pipelineStages, type Finance, type Overview } from './store'
import { Avatar, Empty, PanelHeading, RowArrow, Tag } from './ui'

export function Dashboard({ overview, finance, member, newLead, showLead, showCustomer }: {
  overview: Overview; finance: Finance | null; member: Member; newLead: () => void; showLead: (lead: Lead) => void; showCustomer: (customer: Customer) => void
}) {
  const { data, dueCount, customerCount } = overview
  const activeCount = overview.pipeline.reduce((sum, count) => sum + count, 0)
  const today = dateKey()
  const followUps = data.leads.filter((lead) => openLead(lead) && lead.follow_up).sort((a, b) => a.follow_up!.localeCompare(b.follow_up!))
  const stats = [
    { label: 'Active leads', value: String(activeCount), icon: Kanban, path: '/leads', hue: 'blue' },
    { label: 'Customers', value: String(customerCount), icon: UsersThree, path: '/customers', hue: 'mint' },
    ...(canBill(member) ? [
      { label: 'Received', value: finance ? money(finance.received) : "—", icon: HandCoins, path: '/billing?tab=payments', hue: 'lime' },
      { label: 'Outstanding', value: finance ? money(finance.outstanding) : "—", icon: CurrencyCircleDollar, path: '/billing', hue: 'sky' },
    ] : [
      { label: 'Follow-ups due', value: String(dueCount), icon: CalendarBlank, path: '/leads?followups=1', hue: 'lime' },
    ]),
  ]
  const pipeline = pipelineStages.map((stage, index) => ({
    stage, count: overview.pipeline[index],
  }))
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const firstName = member.name.trim().split(' ')[0]
  const newEnd = 100 * pipeline[0].count / (activeCount || 1)
  const contactedEnd = newEnd + 100 * pipeline[1].count / (activeCount || 1)
  const chart = activeCount
    ? `conic-gradient(var(--new) ${newEnd}%, var(--contacted) ${newEnd}% ${contactedEnd}%, var(--qualified) ${contactedEnd}%)`
    : '#34516b'
  const customers = [...data.customers].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4)

  return <>
    <div className="crm-page-heading crm-overview-heading">
      <div>
        <h1>{firstName === 'CRM' ? 'Overview' : `${greeting}, ${firstName}`}</h1>
        <p>{displayDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>
      <button className="crm-button crm-button--lime" onClick={newLead}><Plus size={19} weight="bold" />New lead</button>
    </div>

    <div className={`crm-panel crm-stat-grid${canBill(member) ? '' : ' crm-stat-grid--three'}`}>
      {stats.map(({ label, value, icon: Icon, path, hue }) => <Link className="crm-stat" key={label} to={path}>
        <span className={`crm-stat-icon crm-stat-icon--${hue}`}><Icon size={23} weight="duotone" /></span>
        <div><div className="crm-stat-label">{label}</div><strong>{value}</strong></div>
      </Link>)}
    </div>

    <div className="crm-dashboard-grid">
      <section className="crm-panel">
        <PanelHeading title="Follow-ups" action={<Link className="crm-text-link" to="/leads?followups=1">View all <ArrowRight size={16} /></Link>} />
        {followUps.length ? <div className="crm-followups">{followUps.slice(0, 3).map((lead, index) => {
          const phone = lead.phone.replace(/[^\d+]/g, '')
          const date = lead.follow_up!
          return <div className="crm-followup" key={lead.id}>
            <Avatar name={lead.practice} hue={index} />
            <button className="crm-record-link" onClick={() => showLead(lead)}>
              <strong>{lead.practice}</strong><small>{lead.contact}</small>
              <Tag tone={date < today ? 'alert' : 'blue'}>{date === today ? 'Due today' : date < today ? 'Overdue' : displayDate(date)}</Tag>
            </button>
            {phone && <a className="crm-icon-button" aria-label={`Call ${lead.contact}`} href={`tel:${phone}`}><Phone size={20} /></a>}
            {/^\+[1-9]\d{7,14}$/.test(phone) && <a className="crm-icon-button" aria-label={`WhatsApp ${lead.contact}`} href={`https://wa.me/${phone.slice(1)}`} target="_blank" rel="noreferrer"><WhatsappLogo size={22} /></a>}
          </div>
        })}</div> : <Empty title="No follow-ups scheduled">Set a follow-up date from any open lead.</Empty>}
      </section>
      <section className="crm-panel crm-pipeline-panel">
        <PanelHeading title="Lead pipeline" />
        <div className="crm-pipeline">
          <div className="crm-ring" style={{ background: chart }}><div><strong>{activeCount}</strong>Active leads</div></div>
          <div>{pipeline.map(({ stage, count }) => <Link to={`/leads?stage=${stage}`} key={stage} className="crm-pipeline-row">
            <i style={{ background: `var(--${stage})` }} />{stages[stage]}<strong>{count}</strong>
          </Link>)}</div>
        </div>
      </section>
    </div>

    <section className="crm-panel crm-recent">
      <PanelHeading title="Recent customers" action={<Link className="crm-text-link" to="/customers">View customers <ArrowRight size={16} /></Link>} />
      {customers.length ? <div className="crm-table-wrap"><table className="crm-table">
        <thead><tr><th>Practice</th><th>Closed by</th><th>Added on</th><th><span className="crm-sr-only">Details</span></th></tr></thead>
        <tbody>{customers.map((customer, index) => <tr key={customer.id}>
          <td data-label="Practice"><div className="crm-record"><Avatar name={customer.practice} hue={index} /><button className="crm-record-link" onClick={() => showCustomer(customer)}><strong>{customer.practice}</strong><small>{customer.contact}</small></button></div></td>
          <td data-label="Closed by">{data.members.find((agent) => agent.id === customer.agent_id)?.name ?? '—'}</td>
          <td data-label="Added on">{displayDate(customer.created_at)}</td>
          <td><RowArrow label={`View ${customer.practice}`} onClick={() => showCustomer(customer)} /></td>
        </tr>)}</tbody>
      </table></div> : <Empty title="No customers yet">Convert a lead to add your first customer.</Empty>}
    </section>
  </>
}
