import type { JSX } from 'react'

import { Accordion } from '../components/ui/Accordion'
import { faqs } from '../content/faqs'
import type { FaqGroup } from '../content/faqs'
import { PageHero } from '../components/ui/PageHero'

const groupOrder: FaqGroup[] = [
  'About Our Lab',
  'Delivery & Communication',
  'Case Submission',
  'Payments',
  'Replacements & Sampling',
]

const groupDescriptions: Record<FaqGroup, string> = {
  'About Our Lab': 'Learn more about MillingWorks, our history, scale and quality accreditations.',
  'Delivery & Communication': 'Turnaround times, courier arrangements and communication channels.',
  'Case Submission': 'Submitting digital scans, case prescriptions and reviewing digital wax-ups.',
  'Payments': 'Credit terms, invoicing procedures and payment methods.',
  'Replacements & Sampling': 'Our remake policy and trial terms for new clinical partners.',
}

export function FaqPage(): JSX.Element {
  const grouped = groupOrder.map((group) => ({
    group,
    description: groupDescriptions[group],
    items: faqs.filter((f) => f.group === group),
  })).filter((g) => g.items.length > 0)

  return (
    <>
      <PageHero
        className="page-hero--faq"
        eyebrow="Useful answers"
        title="Frequently Asked Questions"
        summary="Straightforward information about laboratory services, turnaround times, case submission, delivery and pricing."
      />
      {grouped.map(({ group, description, items }) => (
        <section key={group} className="section shell faq-layout">
          <div>
            <p className="eyebrow">{group}</p>
            <h2>{group}</h2>
            <p>{description}</p>
          </div>
          <Accordion items={items} />
        </section>
      ))}
    </>
  )
}
