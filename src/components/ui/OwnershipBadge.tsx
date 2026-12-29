// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { isOfficialHost, ownership } from '@/lib/ownership'

/** Authorship watermark, visible on every route. */
export function OwnershipBadge() {
  return (
    <>
      {!isOfficialHost(window.location.hostname) && (
        <div
          role="note"
          className="fixed inset-x-0 bottom-0 z-[60] bg-amber-400 px-4 pt-2 pb-14 text-center text-sm font-semibold text-black"
        >
          This is not the official Nexus site. The original by {ownership.handle} is at{' '}
          <a href={ownership.siteUrl} className="underline">
            {ownership.siteUrl.replace('https://', '')}
          </a>
        </div>
      )}
      <a
        href={ownership.repoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed right-3 bottom-3 z-[60] rounded-full border border-violet-500/40 bg-nx-card/90 px-3 py-1.5 text-[11px] font-medium text-nx-text shadow-lg backdrop-blur transition-colors hover:border-violet-500"
      >
        © {ownership.year} Built by {ownership.handle}
      </a>
    </>
  )
}
