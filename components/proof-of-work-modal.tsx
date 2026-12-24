"use client"

import { useState, useRef, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { apiClient } from "@/lib/apiClient"
import { useClockInGatekeeper } from "@/contexts/clock-in-gatekeeper-context"
import { Camera, MapPin, CheckCircle2, Loader2, UploadCloud, Signature } from "lucide-react"
import { CustomerSignaturePad } from "@/components/customer-signature-pad"
import { MAX_FILE_SIZE, FILE_SIZE_ERROR_MESSAGE } from "@/lib/uploadConfig"

interface ProofOfWorkModalProps {
  jobId: string
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export function ProofOfWorkModal({ jobId, isOpen, onClose, onSuccess }: ProofOfWorkModalProps) {
  const { toast } = useToast()
  const { withClockInCheck } = useClockInGatekeeper()
  const [photoUrl, setPhotoUrl] = useState("")
  const [notes, setNotes] = useState("")
  const [stage, setStage] = useState("in_progress")
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [isCapturingGps, setIsCapturingGps] = useState(false)
  const [signatureUrl, setSignatureUrl] = useState("")
  const [showSignaturePad, setShowSignaturePad] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submissionLockRef = useRef(false)
  const proofSubmittedRef = useRef(false)
  const submissionIdRef = useRef<string | null>(null)
  const savedVersionRef = useRef<number | null>(null)
  const [proofSaved, setProofSaved] = useState(false)
  const gpsRequestRef = useRef(0)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Reset modal state on close, and pre-warm location silently when modal opens if permission is granted
  useEffect(() => {
    if (!isOpen) {
      setPhotoUrl("")
      setNotes("")
      setStage("in_progress")
      setGpsLocation(null)
      setIsCapturingGps(false)
      setSignatureUrl("")
      setShowSignaturePad(false)
      gpsRequestRef.current++
      setProofSaved(false)
      savedVersionRef.current = null
      proofSubmittedRef.current = false
      submissionIdRef.current = null
      return
    }

  }, [isOpen, jobId])

  const compressImage = (dataUrl: string, maxWidth = 1200, quality = 0.7): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement("canvas")
        let width = img.width
        let height = img.height

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width)
          width = maxWidth
        }

        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext("2d")
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height)
          const compressed = canvas.toDataURL("image/jpeg", quality)
          resolve(compressed)
        } else {
          resolve(dataUrl)
        }
      }
      img.onerror = () => resolve(dataUrl)
      img.src = dataUrl
    })
  }

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0]
      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"]
      if (!allowedTypes.includes(selectedFile.type)) {
        toast({ title: "Unsupported photo", description: "Choose a JPEG, PNG, WebP, or GIF image.", variant: "destructive" })
        e.target.value = ""
        return
      }
      if (selectedFile.size > MAX_FILE_SIZE) {
        toast({ title: "Photo is too large", description: FILE_SIZE_ERROR_MESSAGE, variant: "destructive" })
        e.target.value = ""
        return
      }
      const reader = new FileReader()
      reader.onload = async (event) => {
        if (event.target?.result) {
          const rawData = event.target.result as string
          const compressed = await compressImage(rawData, 1200, 0.7)
          setPhotoUrl(compressed)
          toast({ title: "Photo attached", description: "Site progress photo compressed & ready." })
        }
      }
      reader.readAsDataURL(selectedFile)
    }
  }

  const handleCaptureGps = () => {
    if (typeof window === "undefined" || !navigator?.geolocation) {
      setGpsLocation(null)
      toast({ title: "GPS unavailable", description: "No location was recorded.", variant: "destructive" })
      return
    }
    const request = ++gpsRequestRef.current
    setIsCapturingGps(true)
    setGpsLocation(null)
    const fail = () => {
      if (gpsRequestRef.current !== request) return
      setIsCapturingGps(false)
      toast({ title: "GPS unavailable", description: "No coordinates were recorded. You can retry or submit without location.", variant: "destructive" })
    }
    const success = (pos: GeolocationPosition) => {
      if (gpsRequestRef.current !== request) return
      setGpsLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      setIsCapturingGps(false)
      toast({ title: "Location captured", description: "Browser location recorded; accuracy approximately " + Math.round(pos.coords.accuracy) + " m." })
    }
    navigator.geolocation.getCurrentPosition(success, () => {
      if (gpsRequestRef.current !== request) return
      navigator.geolocation.getCurrentPosition(success, fail, { enableHighAccuracy: false, timeout: 3000, maximumAge: 0 })
    }, { enableHighAccuracy: true, timeout: 4000, maximumAge: 0 })
  }

  const doSubmit = async () => {
    if (submissionLockRef.current) return
    if (!photoUrl && !notes) {
      toast({ title: "Missing details", description: "Please take/upload a photo or enter site notes.", variant: "destructive" })
      return
    }

    submissionLockRef.current = true
    try {
      setSubmitting(true)
      if (!submissionIdRef.current) submissionIdRef.current = crypto.randomUUID()
      // Keep a successful proof upload when a later signature request fails,
      // so retrying the signature does not create duplicate proof records.
      if (!proofSubmittedRef.current) {
        const response = await apiClient<any>(`/api/jobs/${jobId}/proof-of-work`, {
          method: "POST",
          body: JSON.stringify({
            photo_url: photoUrl,
            notes,
            gps_latitude: gpsLocation?.lat,
            gps_longitude: gpsLocation?.lng,
            stage,
            client_submission_id: submissionIdRef.current,
          }),
        })
        if (!response?.success || !response?.proof?.id) {
          throw new Error(response?.message || "The server did not confirm that the site proof was saved.")
        }
        proofSubmittedRef.current = true
        setProofSaved(true)
        savedVersionRef.current = Number.isInteger(response.completionVersion) ? response.completionVersion : null
      }

      // If customer signature was collected directly
      if (signatureUrl) {
        if (stage !== 'completed' || savedVersionRef.current === null) throw new Error('Complete the current job before saving a customer acknowledgment.')
        const acknowledgment = await apiClient<{ success: boolean; signoff?: { id: string | number } }>(`/api/jobs/${jobId}/customer-signoff`, {
          method: "POST",
          body: JSON.stringify({
            signature_url: signatureUrl,
            customer_notes: notes,
            expected_completion_version: savedVersionRef.current,
          }),
        }, 0)
        if (!acknowledgment?.success || !acknowledgment?.signoff?.id) throw new Error('Customer acknowledgment was not confirmed.')
      }

      toast({
        title: "Site Proof Submitted",
        description: signatureUrl ? "Site proof and customer acknowledgment recorded. Invoice issuance is a separate review." : "Your site evidence was saved.",
      })

      proofSubmittedRef.current = false
      setProofSaved(false)
      savedVersionRef.current = null
      submissionIdRef.current = null
      if (onSuccess) onSuccess()
      onClose()
    } catch (err: any) {
      toast({
        title: "Submission Error",
        description: proofSubmittedRef.current && signatureUrl
          ? "The site proof was saved, but customer sign-off failed. Submit again to retry sign-off without duplicating the proof."
          : err.message || "Failed to submit field proof.",
        variant: "destructive",
      })
    } finally {
      submissionLockRef.current = false
      setSubmitting(false)
    }
  }

  const handleSubmit = async () => {
    withClockInCheck(() => doSubmit())
  }

  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open && !submitting) onClose() }}>
      <DialogContent className="max-w-lg rounded-2xl p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold">Field Proof-of-Work Submission</DialogTitle>
              <DialogDescription className="text-xs">
                Log site progress, location check-in, & customer sign-off for job #{jobId.substring(0, 8)}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Site Photo Capture / File Selection */}
          <div className="space-y-2">
            <Label className="text-xs font-bold">Site Progress Photo</Label>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp,image/gif"
              capture="environment"
              className="hidden"
              onChange={handleImageSelect}
              disabled={submitting || proofSaved}
            />

            {photoUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-border/60 bg-muted/30 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl}
                  alt="Site proof preview"
                  className="w-full h-44 object-cover rounded-lg shadow-sm"
                />
                <div className="mt-2 flex items-center justify-between px-1">
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Photo Attached
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={submitting || proofSaved}
                    className="h-7 text-xs rounded-lg"
                  >
                    Retake / Change Photo
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                    disabled={submitting || proofSaved}
                className="w-full border-2 border-dashed border-primary/30 hover:border-primary/60 bg-primary/5 hover:bg-primary/10 transition-all rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-center group cursor-pointer"
              >
                <div className="p-3 rounded-full bg-primary/10 group-hover:scale-110 transition-transform">
                  <Camera className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">Take Photo / Upload Image</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Click to open mobile camera or select image file from your device
                  </p>
                </div>
              </button>
            )}
          </div>

          {/* Progress Notes */}
          <div className="space-y-2">
            <Label className="text-xs font-bold">Site Progress & Task Notes</Label>
            <Textarea
              placeholder="Describe work completed, materials installed, or inspection observations..."
              value={notes}
              disabled={submitting || proofSaved}
              onChange={(e) => setNotes(e.target.value)}
              className="text-xs rounded-xl min-h-17.5"
            />
          </div>

          {/* Job Stage & GPS Check-in */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Updated Job Stage</Label>
              <Select value={stage} disabled={submitting || proofSaved} onValueChange={value => { setStage(value); if (value !== 'completed') { setSignatureUrl(''); setShowSignaturePad(false) } }}>
                <SelectTrigger className="h-9 text-xs rounded-xl">
                  <SelectValue placeholder="Select stage" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="testing">Quality Testing</SelectItem>
                  <SelectItem value="completed">Completed & Ready for Sign-off</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">GPS Location Check-in</Label>
              <Button
                type="button"
                variant="outline"
                onClick={handleCaptureGps}
                disabled={isCapturingGps || submitting || proofSaved}
                className="w-full h-9 text-xs font-bold rounded-xl border-primary/20 hover:bg-primary/5 text-primary justify-start"
              >
                {isCapturingGps ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                ) : gpsLocation ? (
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 mr-1.5" />
                )}
                {isCapturingGps
                  ? "Locating Site..."
                  : gpsLocation
                  ? `${gpsLocation.lat.toFixed(2)}, ${gpsLocation.lng.toFixed(2)}`
                  : "Capture GPS (optional)"}
              </Button>
            </div>
          </div>

          {/* Customer acknowledgment is separate from field completion. */}
          {proofSaved && <p role="status" className="rounded-md border p-2 text-xs">Site proof is saved. You can retry the acknowledgment without duplicating it.</p>}
          {stage === 'completed' && <div className="pt-2 border-t">
            {!showSignaturePad && !signatureUrl ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowSignaturePad(true)}
                className="w-full h-9 text-xs font-bold rounded-xl border border-dashed text-primary hover:bg-primary/5"
              >
                <Signature className="h-4 w-4 mr-2" /> Capture Customer Acknowledgment On-Site
              </Button>
            ) : signatureUrl ? (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Customer signature captured (not yet submitted)
                </span>
                <Button type="button" variant="ghost" size="sm" onClick={() => setSignatureUrl("")} className="h-7 text-xs text-rose-600">
                  Reset
                </Button>
              </div>
            ) : (
              <CustomerSignaturePad
                onSaveSignature={(dataUrl) => {
                  setSignatureUrl(dataUrl)
                  setShowSignaturePad(false)
                  toast({ title: "Signature captured", description: "Submit to record the acknowledgment on the completed job." })
                }}
              />
            )}
          </div>}
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="h-9 text-xs font-bold rounded-xl">
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || isCapturingGps}
            className="h-9 text-xs font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
          >
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
            {submitting ? "Submitting Proof..." : proofSaved ? "Retry acknowledgment" : "Submit Site Proof"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
