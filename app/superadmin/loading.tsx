import { Loader2 } from "lucide-react"

export default function SuperAdminLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex items-center gap-2.5 rounded-2xl bg-white border border-slate-200 px-5 py-3 shadow-sm text-sm font-semibold text-slate-700">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        <span>Loading Super Admin section...</span>
      </div>
    </div>
  )
}
