import { company } from './company'

export const siteUrl = 'https://www.millingworks.com'
export const shareImage = siteUrl + '/og-image.png'

export interface PageMetadata {
  title: string
  description: string
  serviceType?: string
}

export const publicPages: Record<string, PageMetadata> = {
  '/': {
    title: 'Milling Works | Digital Dental Lab & CAD/CAM Milling',
    description: 'Milling Works is a digital dental laboratory in Pune, India, supporting UK and European dental teams with CAD/CAM milling, crowns, bridges and implant restorations.',
  },
  '/about': {
    title: 'About Milling Works | Digital Dental Laboratory in Pune',
    description: 'Meet Milling Works, a Pune-based dental laboratory supporting dental practices and laboratory partners through digital case intake and restorative production.',
  },
  '/crowns-bridges': {
    title: 'Dental Crowns & Bridges | Milling Works Dental Lab',
    description: 'Discuss CAD/CAM crowns and bridges with Milling Works, including material selection and laboratory support for restorative cases.',
    serviceType: 'Dental crowns and bridges',
  },
  '/dental-implants': {
    title: 'Dental Implant Restorations | Milling Works Dental Lab',
    description: 'Milling Works supports implant restoration cases from digital case review through production, including single-unit and multi-unit restorations.',
    serviceType: 'Dental implant restoration laboratory services',
  },
  '/full-service-dental-lab': {
    title: 'Full-Service Dental Lab for UK & Europe | Milling Works',
    description: 'Milling Works supports UK and European dental partners with digital dental laboratory workflows, custom restorations and implant production.',
    serviceType: 'Full-service dental laboratory production',
  },
  '/faqs': {
    title: 'Dental Lab FAQs | Milling Works',
    description: 'Find answers about working with Milling Works, from sending digital dental cases to materials, production and communication.',
  },
  '/contact': {
    title: 'Contact Milling Works | Dental Lab Enquiries',
    description: 'Contact Milling Works in Hinjawadi, Pune, to discuss a dental laboratory case, implant restoration or production enquiry.',
  },
}

export function getPageSeo(pathname: string) {
  const path = pathname.replace(/\/+$/, '').toLowerCase() || '/'
  const page = Object.hasOwn(publicPages, path) ? publicPages[path] : undefined
  if (!page) {
    return {
      title: 'Page not found | Milling Works',
      tags: { 'name="robots"': 'noindex, follow' },
    }
  }

  const canonical = siteUrl + path
  const organization = {
    '@type': 'Organization',
    '@id': siteUrl + '/#organization',
    name: company.name,
    url: siteUrl + '/',
    email: company.email,
    telephone: '+' + company.phoneDigits,
    address: company.address,
    sameAs: [company.linkedIn],
  }
  const schema = {
    '@context': 'https://schema.org',
    ...(page.serviceType ? {
      '@type': 'Service',
      name: page.serviceType,
      description: page.description,
      url: canonical,
      provider: organization,
      areaServed: ['United Kingdom', 'Europe'],
    } : organization),
  }

  return {
    title: page.title,
    canonical,
    schema,
    tags: {
      'name="description"': page.description,
      'name="robots"': 'index, follow',
      'property="og:type"': 'website',
      'property="og:site_name"': company.name,
      'property="og:title"': page.title,
      'property="og:description"': page.description,
      'property="og:url"': canonical,
      'property="og:image"': shareImage,
      'property="og:image:type"': 'image/png',
      'property="og:image:width"': '1024',
      'property="og:image:height"': '1024',
      'property="og:image:alt"': 'Milling Works Digital Dental Production logo',
      'property="og:locale"': 'en_GB',
      'name="twitter:card"': 'summary_large_image',
      'name="twitter:title"': page.title,
      'name="twitter:description"': page.description,
      'name="twitter:image"': shareImage,
      'name="twitter:image:alt"': 'Milling Works Digital Dental Production logo',
    },
  }
}
