// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
/** Single source of truth for authorship details shown across the site. */
export const ownership = {
  handle: 'balasriram807-afk',
  profileUrl: 'https://github.com/balasriram807-afk',
  repoUrl: 'https://github.com/balasriram807-afk/nexus',
  siteUrl: 'https://nexus-gold-nu.vercel.app',
  year: 2026,
} as const

/** Hosts allowed to run Nexus without the "not the official site" notice. Add custom domains here. */
const OFFICIAL_HOSTS = ['nexus-gold-nu.vercel.app', 'localhost', '127.0.0.1']

/** This project's own Vercel preview and branch URLs. */
const OWN_VERCEL_HOST = /^nexus-([a-z0-9-]+-)?no-name-b1cd\.vercel\.app$/

export function isOfficialHost(hostname: string) {
  return OFFICIAL_HOSTS.includes(hostname) || OWN_VERCEL_HOST.test(hostname)
}

export function logOwnership() {
  console.info(
    `%cNexus%c\n© ${ownership.year} ${ownership.handle}. All rights reserved.\nOriginal source: ${ownership.repoUrl}`,
    'font-size:20px;font-weight:700;color:#8B5CF6',
    'font-size:12px'
  )
}
