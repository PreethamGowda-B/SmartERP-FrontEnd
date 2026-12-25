import { BarChart3, UsersRound, BriefcaseBusiness, ClipboardCheck, ShieldCheck } from "lucide-react"

export type PortalKind = "owner" | "hr" | "employee" | "customer" | "superadmin"

const portalIcons = {
  owner: BarChart3,
  hr: UsersRound,
  employee: BriefcaseBusiness,
  customer: ClipboardCheck,
  superadmin: ShieldCheck,
}

// Purely decorative CSS geometry: no WebGL, network requests, or client JS.
export function PortalHeroArt({ portal }: { portal: PortalKind }) {
  const Icon = portalIcons[portal]
  return (
    <div className="erp-hero-art" aria-hidden="true" data-art={portal}>
      <div className="erp-art-scene">
        <div className="erp-art-orbit" />
        <div className="erp-art-ground" />
        <div className="erp-art-slab erp-art-slab-back" />
        <div className="erp-art-slab erp-art-slab-middle" />
        <div className="erp-art-slab erp-art-slab-front">
          <Icon className="erp-art-icon" strokeWidth={1.7} />
        </div>
        <div className="erp-art-spark erp-art-spark-one" />
        <div className="erp-art-spark erp-art-spark-two" />
        <div className="erp-art-bar erp-art-bar-one" />
        <div className="erp-art-bar erp-art-bar-two" />
      </div>
    </div>
  )
}
