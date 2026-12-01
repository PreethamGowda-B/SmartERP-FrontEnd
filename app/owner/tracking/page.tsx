"use client"
import { getApiOrigin } from "@/lib/api-environment.mjs";

import { useEffect, useRef, useState, useCallback } from "react"
import { OwnerLayout } from "@/components/owner-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { MapPin, Users, Wifi, WifiOff, RefreshCw, Search, Crosshair, AlertCircle } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/apiClient"
import { logger } from "@/lib/logger"
import { LockedFeatureScreen } from "@/components/locked-feature-screen"
import { useSubscription } from "@/contexts/subscription-context"
import "leaflet/dist/leaflet.css"

interface EmployeeLocation {
    id: string
    name: string
    email: string
    position: string
    department: string | null
    is_active: boolean
    latitude: number | null
    longitude: number | null
    location_updated_at: string | null
    is_online: boolean
}

const POLL_INTERVAL_MS = 5_000
const API_URL = getApiOrigin()

function escapeHtml(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")
}

function formatLastSeen(ts: string | null): string {
    if (!ts) return "Never"
    const diff = Date.now() - new Date(ts).getTime()
    const secs = Math.floor(diff / 1000)
    if (secs < 60) return `${secs}s ago`
    const mins = Math.floor(secs / 60)
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    return new Date(ts).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })
}

export default function EmployeeTrackingPage() {
    const { plan } = useSubscription()
    const hasLocationTracking = plan.features?.location_tracking === true
    const mapRef = useRef<any>(null)        // L.Map
    const markersRef = useRef<Map<string, any>>(new Map()) // id → L.Marker
    const containerRef = useRef<HTMLDivElement>(null)
    const leafletRef = useRef<any>(null)        // L namespace
    const mapInitializedRef = useRef(false)

    const [employees, setEmployees] = useState<EmployeeLocation[]>([])
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [lastRefresh, setLastRefresh] = useState<Date | null>(null)
    const [loading, setLoading] = useState(true)
    const [fetchError, setFetchError] = useState<string | null>(null)
    const [searchQuery, setSearchQuery] = useState("")
    const [statusFilter, setStatusFilter] = useState<"all" | "online" | "offline" | "no_gps">("all")
    const [mapReady, setMapReady] = useState(false)

    // ─── Initialise Leaflet map ─────────────────────────────────────────────────
    useEffect(() => {
        if (!hasLocationTracking || mapInitializedRef.current || !containerRef.current) return

        import("leaflet").then((L) => {
            if (mapInitializedRef.current || !containerRef.current) return
            mapInitializedRef.current = true
            leafletRef.current = L

            // Fix default marker icon paths (Next.js / webpack issue)
            delete (L.Icon.Default.prototype as any)._getIconUrl
            L.Icon.Default.mergeOptions({
                iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
                iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
                shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
            })

            const map = L.map(containerRef.current!, {
                center: [20.5937, 78.9629], // Default: centre of India
                zoom: 5,
                zoomControl: true,
            })

            L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 19,
            }).addTo(map)

            mapRef.current = map
            setMapReady(true)

            setTimeout(() => {
                map.invalidateSize()
            }, 300)
        })

        const markers = markersRef.current
        return () => {
            if (mapRef.current) {
                mapRef.current.remove()
                mapRef.current = null
                mapInitializedRef.current = false
                markers.clear()
            }
        }
    }, [hasLocationTracking])

    // ─── Marker helpers ─────────────────────────────────────────────────────────
    const buildPopupHtml = (emp: EmployeeLocation) => {
        const safeName = escapeHtml(emp.name)
        const safePosition = escapeHtml(emp.position || "Field Technician")
        const lastSeen = escapeHtml(formatLastSeen(emp.location_updated_at))
        const onlineClr = emp.is_online ? "#22c55e" : "#9ca3af"
        const onlineTxt = emp.is_online ? "Online" : "Offline"
        return `
      <div style="min-width:160px;font-family:sans-serif;font-size:13px;">
        <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${safeName}</div>
        <div style="color:#6b7280;margin-bottom:6px;">${safePosition}</div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${onlineClr};"></span>
          <span style="font-weight:600;color:${onlineClr};">${onlineTxt}</span>
        </div>
        <div style="color:#9ca3af;margin-top:4px;font-size:11px;">Last seen: ${lastSeen}</div>
      </div>`
    }

    const upsertMarker = useCallback((emp: EmployeeLocation) => {
        const L = leafletRef.current
        const map = mapRef.current
        if (!L || !map || emp.latitude == null || emp.longitude == null) return

        const latlng: [number, number] = [emp.latitude, emp.longitude]

        if (markersRef.current.has(emp.id)) {
            // Smoothly move existing marker
            const marker = markersRef.current.get(emp.id)
            marker.setLatLng(latlng)
            marker.setPopupContent(buildPopupHtml(emp))
        } else {
            // Create new named marker with custom coloured icon for online/offline
            const safeInitial = escapeHtml((emp.name || "?").trim().charAt(0).toUpperCase() || "?")
            const iconHtml = `
        <div style="
          background:${emp.is_online ? "#3b82f6" : "#9ca3af"};
          color:#fff;
          border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          width:32px;height:32px;
          display:flex;align-items:center;justify-content:center;
          box-shadow:0 2px 6px rgba(0,0,0,.35);
          border:2px solid #fff;
        ">
          <span style="transform:rotate(45deg);font-size:13px;font-weight:700;">
            ${safeInitial}
          </span>
        </div>`

            const icon = L.divIcon({ html: iconHtml, className: "", iconSize: [32, 32], iconAnchor: [16, 32] })
            const marker = L.marker(latlng, { icon }).addTo(map)
            marker.bindPopup(buildPopupHtml(emp))
            markersRef.current.set(emp.id, marker)
        }
    }, [])

    const removeStaleMarkers = useCallback((currentIds: Set<string>) => {
        const map = mapRef.current
        if (!map) return
        markersRef.current.forEach((marker, id) => {
            if (!currentIds.has(id)) {
                map.removeLayer(marker)
                markersRef.current.delete(id)
            }
        })
    }, [])

    // ─── Fetch & update ─────────────────────────────────────────────────────────
    const fetchLocations = useCallback(async () => {
        try {
            const res = await apiClient("/api/location/all")
            const data: EmployeeLocation[] = Array.isArray(res) ? res : (res?.data ?? [])
            setEmployees(data)
            setLastRefresh(new Date())
            setFetchError(null)

            if (mapReady) {
                const ids = new Set(data.map(e => e.id))
                removeStaleMarkers(ids)
                data.forEach(emp => {
                    if (emp.latitude != null && emp.longitude != null) {
                        upsertMarker(emp)
                    }
                })
            }
        } catch (err) {
            logger.error("[Tracking] Failed to fetch locations:", err)
            setFetchError("Unable to refresh live locations. Check your connection and try again.")
        } finally {
            setLoading(false)
        }
    }, [mapReady, upsertMarker, removeStaleMarkers])

    // Initial fetch + visibility-aware 5 s polling (only when plan allows tracking)
    useEffect(() => {
        if (!hasLocationTracking) {
            setLoading(false)
            return
        }
        fetchLocations()
        const timer = setInterval(() => {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") return
            if (typeof navigator !== "undefined" && !navigator.onLine) return
            fetchLocations()
        }, POLL_INTERVAL_MS)
        const handleVisible = () => {
            if (typeof document !== "undefined" && document.visibilityState === "visible") {
                fetchLocations()
            }
        }
        document.addEventListener("visibilitychange", handleVisible)
        return () => {
            clearInterval(timer)
            document.removeEventListener("visibilitychange", handleVisible)
        }
    }, [hasLocationTracking, fetchLocations])

    // ─── Click employee in list → flyTo + open popup ────────────────────────────
    const handleEmployeeClick = (emp: EmployeeLocation) => {
        setSelectedId(emp.id)
        const map = mapRef.current
        if (!map || emp.latitude == null || emp.longitude == null) return
        map.flyTo([emp.latitude, emp.longitude], 15, { duration: 1.2 })
        const marker = markersRef.current.get(emp.id)
        if (marker) setTimeout(() => marker.openPopup(), 1300)
    }

    const handleFitAllPins = () => {
        const L = leafletRef.current
        const map = mapRef.current
        if (!L || !map || withLocation.length === 0) return
        const bounds = L.latLngBounds(withLocation.map(e => [e.latitude!, e.longitude!]))
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 })
    }

    const withLocation = employees.filter(e => e.latitude != null && e.longitude != null)
    const withoutLocation = employees.filter(e => e.latitude == null || e.longitude == null)
    const onlineCount = withLocation.filter(e => e.is_online).length

    const normalizedQuery = searchQuery.trim().toLowerCase()
    const matchesSearch = (emp: EmployeeLocation) =>
        !normalizedQuery ||
        emp.name.toLowerCase().includes(normalizedQuery) ||
        emp.position.toLowerCase().includes(normalizedQuery) ||
        (emp.department && emp.department.toLowerCase().includes(normalizedQuery))

    const filteredWithLocation = withLocation.filter(emp => {
        if (!matchesSearch(emp)) return false
        if (statusFilter === "online") return emp.is_online
        if (statusFilter === "offline") return !emp.is_online
        if (statusFilter === "no_gps") return false
        return true
    })

    const filteredWithoutLocation = withoutLocation.filter(emp => {
        if (!matchesSearch(emp)) return false
        if (statusFilter === "online" || statusFilter === "offline") return false
        return true
    })

    if (!hasLocationTracking) {
        return (
            <OwnerLayout>
                <LockedFeatureScreen
                    featureTitle="Live Employee GPS Tracking"
                    featureDescription="Real-time employee location tracking is not enabled for the current company plan."
                    requiredTier="basic"
                    featureKey="location_tracking"
                    isLocked={!hasLocationTracking}
                />
            </OwnerLayout>
        )
    }

    return (
        <OwnerLayout>
            <div className="space-y-5">

                {/* ── Header ─────────────────────────────────────────────────────── */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <MapPin className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Employee Tracking
                            </h1>
                            <p className="text-sm text-slate-500">
                                Live GPS location and availability of your field staff
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                        {lastRefresh && (
                            <span className="text-xs text-slate-500 hidden sm:inline">
                                Updated {formatLastSeen(lastRefresh.toISOString())}
                            </span>
                        )}
                        {withLocation.length > 0 && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleFitAllPins}
                                className="h-9 gap-1.5 text-xs bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                            >
                                <Crosshair className="h-3.5 w-3.5" />
                                Fit all pins
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={fetchLocations}
                            className="h-9 gap-1.5 text-xs bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                            title="Refresh now"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Refresh
                        </Button>
                    </div>
                </div>

                {fetchError && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-sm text-red-700">
                        <div className="flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>{fetchError}</span>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={fetchLocations}
                            className="h-7 text-xs border-red-200 bg-white text-red-700 hover:bg-red-50"
                        >
                            Retry
                        </Button>
                    </div>
                )}

                {/* ── Stats ──────────────────────────────────────────────────────── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    {[
                        { label: "Total Employees", value: employees.length, icon: Users, iconBg: "bg-slate-100 text-slate-700", valueCls: "text-slate-900" },
                        { label: "Sharing Location", value: withLocation.length, icon: MapPin, iconBg: "bg-blue-50 text-blue-600", valueCls: "text-blue-700" },
                        { label: "Online Now", value: onlineCount, icon: Wifi, iconBg: "bg-emerald-50 text-emerald-600", valueCls: "text-emerald-700" },
                    ].map(({ label, value, icon: Icon, iconBg, valueCls }) => (
                        <Card key={label} className="bg-white border border-slate-200/80 shadow-xs hover:shadow-sm transition-shadow">
                            <CardContent className="flex items-center gap-3.5 p-4">
                                <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                                    <Icon className="h-5 w-5" />
                                </div>
                                <div>
                                    <div className={`text-2xl font-bold tracking-tight ${valueCls}`}>{value}</div>
                                    <div className="text-xs font-medium text-slate-500">{label}</div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* ── Main content: employee list + map ──────────────────────────── */}
                <div className="flex flex-col lg:flex-row gap-4 h-auto lg:h-[620px]">

                    {/* Employee list */}
                    <Card className="w-full lg:w-80 shrink-0 max-h-[340px] lg:max-h-none flex flex-col overflow-hidden bg-white border border-slate-200/80 shadow-xs">
                        <CardHeader className="pb-2.5 pt-3.5 px-3.5 shrink-0 border-b border-slate-100 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    Field Staff ({filteredWithLocation.length + filteredWithoutLocation.length})
                                </CardTitle>
                            </div>
                            <div className="relative">
                                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <Input
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search name or role..."
                                    className="h-8 pl-8 text-xs bg-slate-50/70 border-slate-200"
                                />
                            </div>
                            <div className="flex flex-wrap gap-1">
                                {(
                                    [
                                        { id: "all", label: "All" },
                                        { id: "online", label: "Online" },
                                        { id: "offline", label: "Offline" },
                                        { id: "no_gps", label: "No GPS" },
                                    ] as const
                                ).map(tab => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setStatusFilter(tab.id)}
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                                            statusFilter === tab.id
                                                ? "bg-primary text-primary-foreground"
                                                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </CardHeader>
                        <CardContent className="flex-1 overflow-y-auto p-2 space-y-1">
                            {loading ? (
                                <div className="space-y-2 p-2">
                                    {Array.from({ length: 5 }).map((_, i) => (
                                        <div key={i} className="flex items-center gap-3 p-2">
                                            <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                                            <div className="flex-1 space-y-1.5">
                                                <Skeleton className="h-3.5 w-28" />
                                                <Skeleton className="h-3 w-20" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : filteredWithLocation.length === 0 && filteredWithoutLocation.length === 0 ? (
                                <div className="text-center py-10 px-3 text-slate-500 text-xs">
                                    {employees.length === 0 ? "No employees found" : "No employees match your filter"}
                                </div>
                            ) : (
                                <>
                                    {filteredWithLocation.map(emp => (
                                        <button
                                            key={emp.id}
                                            onClick={() => handleEmployeeClick(emp)}
                                            className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors ${selectedId === emp.id
                                                    ? "bg-primary/10 border border-primary/30"
                                                    : "hover:bg-slate-50 border border-transparent"
                                                }`}
                                        >
                                            {/* Avatar */}
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${emp.is_online ? "bg-blue-600" : "bg-slate-400"
                                                }`}>
                                                {emp.name.charAt(0).toUpperCase()}
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-slate-900 truncate">{emp.name}</p>
                                                <p className="text-xs text-slate-500 truncate">{emp.position}</p>
                                                <p className="text-[10px] text-slate-400">
                                                    {formatLastSeen(emp.location_updated_at)}
                                                </p>
                                            </div>

                                            <Badge
                                                variant="secondary"
                                                className={`text-[10px] px-1.5 py-0.5 shrink-0 font-medium ${emp.is_online
                                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                        : "bg-slate-100 text-slate-600 border border-slate-200"
                                                    }`}
                                            >
                                                {emp.is_online ? "Online" : "Offline"}
                                            </Badge>
                                        </button>
                                    ))}

                                    {filteredWithoutLocation.length > 0 && (
                                        <>
                                            <div className="px-2 py-1 text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-2">
                                                Location unavailable ({filteredWithoutLocation.length})
                                            </div>
                                            {filteredWithoutLocation.map(emp => (
                                                <div
                                                    key={emp.id}
                                                    className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50/60 border border-slate-100"
                                                >
                                                    <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-xs font-bold shrink-0">
                                                        {emp.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-sm font-medium text-slate-700 truncate">{emp.name}</p>
                                                        <p className="text-xs text-slate-400">Not sharing GPS</p>
                                                    </div>
                                                    <WifiOff className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                                </div>
                                            ))}
                                        </>
                                    )}
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* Map Container */}
                    <Card className="flex-1 overflow-hidden relative bg-white border border-slate-200/80 shadow-xs">
                        {/* Status notification banner when employees exist but haven't pushed GPS coordinates yet */}
                        {!loading && withLocation.length === 0 && (
                            <div className="absolute top-4 left-4 right-4 z-10 bg-white/95 backdrop-blur-md border border-slate-200 p-3.5 rounded-xl flex items-center gap-3 shadow-sm">
                                <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                                    <MapPin className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold text-slate-900">Waiting for live GPS coordinates</p>
                                    <p className="text-[11px] text-slate-500 truncate">
                                        Pins will appear automatically once staff enable location sharing on their devices.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Leaflet map mount point */}
                        <div
                            ref={containerRef}
                            className="w-full h-full min-h-[460px] lg:min-h-[580px] rounded-xl relative z-0"
                            style={{ width: "100%", height: "100%" }}
                        />
                    </Card>
                </div>
            </div>
        </OwnerLayout>
    )
}
