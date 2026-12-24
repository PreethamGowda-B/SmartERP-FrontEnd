"use client"
import { useEffect, useRef, useState } from "react"
import { CustomerSignaturePad } from "@/components/customer-signature-pad"
import customerApi from "@/lib/customerApi"

type Closeout = { completionVersion: number; jobStatus: string; jobState: string | null; currentSignoffRecorded: boolean; legacySignoffPresent: boolean }

export function CustomerServiceAcknowledgment({ jobId }: { jobId: string }) {
  const [record, setRecord] = useState<Closeout | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [signature, setSignature] = useState("")
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const attempt = useRef<{ signature: string; version: number } | null>(null)
  const version = useRef<number | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError("")
    void customerApi.get<{ closeout: Closeout }>("/api/customer/jobs/" + encodeURIComponent(jobId) + "/signoff-status", { signal: controller.signal })
      .then(response => {
        if (controller.signal.aborted) return
        const next = response.data?.closeout
        if (!next) throw new Error("Service status could not be confirmed.")
        if (version.current !== null && version.current !== next.completionVersion) { attempt.current = null; setSignature(""); setConfirmed(false) }
        version.current = next.completionVersion
        setRecord(next)
      })
      .catch(() => { if (!controller.signal.aborted) { setError("Could not load acknowledgment status."); setRecord(null) } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [jobId, refresh])

  const eligible = record?.jobStatus === "completed" && !["invoiced","paid","archived","cancelled"].includes(record.jobState || "")

  async function acknowledge() {
    if (lock.current || !record || !eligible || !confirmed || !signature) return
    lock.current = true; setBusy(true); setError("")
    const payload = attempt.current || { signature, version: record.completionVersion }
    attempt.current = payload
    try {
      const result = await customerApi.post<{ success: boolean; signoff: { id: string } }>("/api/customer/jobs/" + encodeURIComponent(jobId) + "/customer-signoff", { signature_url: payload.signature, expected_completion_version: payload.version })
      if (!result.data?.success || !result.data.signoff?.id) throw new Error("Acknowledgment could not be confirmed.")
      setRecord(previous => previous ? { ...previous, currentSignoffRecorded: true } : previous)
      setSignature(""); setConfirmed(false); attempt.current = null
    } catch (err: any) {
      setError(err?.response?.data?.message || "Unable to confirm acknowledgment. Retry the same signature or refresh status.")
    } finally { setBusy(false); lock.current = false }
  }

  return <section className="rounded-xl border border-gray-200 bg-white shadow-sm p-5 space-y-3">
    <h2 className="font-semibold text-gray-900">Service acknowledgment</h2>
    {loading ? <p role="status" className="text-sm text-gray-500">Checking acknowledgment status…</p> : record?.currentSignoffRecorded ?
      <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Acknowledgment recorded for completion V{record.completionVersion}.</p> :
      eligible ? <>
        <p className="text-sm text-gray-600">Acknowledge the service only if you have reviewed the completed work. This does not pay or approve an invoice. If something is wrong, contact your service company before signing.</p>
        {record?.legacySignoffPresent && <p className="text-xs text-gray-500">A historical signature exists, but is not linked to this completion version.</p>}
        {signature ? <p className="text-sm text-gray-700">Signature captured. Confirm below to submit.</p> : <CustomerSignaturePad disabled={busy} onSaveSignature={setSignature} />}
        {signature && <div className="space-y-2"><label className="flex items-start gap-2 text-sm text-gray-700"><input type="checkbox" checked={confirmed} disabled={busy || Boolean(attempt.current)} onChange={e=>setConfirmed(e.target.checked)} className="mt-1" />I acknowledge completion of this service.</label><div className="flex flex-wrap gap-2"><button type="button" disabled={busy || Boolean(attempt.current)} onClick={()=>{setSignature("");setConfirmed(false)}} className="rounded-md border px-3 py-2 text-sm disabled:opacity-50">Redraw</button><button type="button" disabled={!confirmed || busy} onClick={acknowledge} className="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm disabled:opacity-50">{busy ? "Submitting…" : attempt.current ? "Retry acknowledgment" : "Submit acknowledgment"}</button></div></div>}
      </> : record ? <p className="text-sm text-gray-500">No acknowledgment is recorded for the current completion; ask your service company if you need assistance.</p> : null}
    {error && <div role="alert" className="rounded-md border border-amber-200 p-3 text-sm text-amber-800">{error} <button type="button" className="underline" disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Refresh status</button></div>}
  </section>
}
