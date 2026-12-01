"use client"

import { useState, useEffect } from "react"
import { OwnerLayout } from "@/components/owner-layout"
import { apiClient } from "@/lib/apiClient"
import { logger } from "@/lib/logger"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Megaphone, 
  Calendar, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Info,
  AlertCircle,
  User,
  Filter
} from "lucide-react"
import { format } from "date-fns"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

export default function OwnerHRHub() {
  const [announcements, setAnnouncements] = useState<any[]>([])
  const [leaves, setLeaves] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false)
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: "",
    content: "",
    priority: "medium",
    target_role: "all"
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [annRes, leaveRes] = await Promise.all([
        apiClient("/api/hr/announcements"),
        apiClient("/api/hr/leaves")
      ])
      setAnnouncements(annRes || [])
      setLeaves(leaveRes || [])
    } catch (error) {
      logger.error("Failed to fetch HR data:", error)
      toast.error("Failed to load HR data")
    } finally {
      setLoading(false)
    }
  }

  const handleCreateAnnouncement = async () => {
    if (!newAnnouncement.title || !newAnnouncement.content) {
      toast.error("Please fill in all fields")
      return
    }

    try {
      const res = await apiClient("/api/hr/announcements", {
        method: "POST",
        body: JSON.stringify(newAnnouncement)
      })
      setAnnouncements([res, ...announcements])
      setIsAnnouncementModalOpen(false)
      setNewAnnouncement({ title: "", content: "", priority: "medium", target_role: "all" })
      toast.success("Announcement broadcasted successfully!")
    } catch (error) {
      toast.error("Failed to create announcement")
    }
  }

  const handleDeleteAnnouncement = async (id: number) => {
    try {
      await apiClient(`/api/hr/announcements/${id}`, { method: "DELETE" })
      setAnnouncements(announcements.filter(a => a.id !== id))
      toast.success("Announcement deleted")
    } catch (error) {
      toast.error("Failed to delete announcement")
    }
  }

  const handleUpdateLeaveStatus = async (id: number, status: "approved" | "rejected") => {
    try {
      const res = await apiClient(`/api/hr/leaves/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      })
      setLeaves(leaves.map(l => l.id === id ? res : l))
      toast.success(`Leave request ${status}`)
    } catch (error) {
      toast.error("Failed to update leave status")
    }
  }

  return (
    <OwnerLayout>
      <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              HR Hub
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Broadcast announcements and manage team leave requests.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Dialog open={isAnnouncementModalOpen} onOpenChange={setIsAnnouncementModalOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  New Announcement
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px] bg-white">
                <DialogHeader>
                  <DialogTitle>Broadcast Announcement</DialogTitle>
                  <DialogDescription>
                    Post an update that will be visible to your team.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Title</label>
                    <Input 
                      placeholder="e.g., Office Picnic this Saturday!" 
                      value={newAnnouncement.title}
                      onChange={(e) => setNewAnnouncement({...newAnnouncement, title: e.target.value})}
                    />
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Content</label>
                    <Textarea 
                      placeholder="Share the details here..." 
                      className="min-h-[120px]"
                      value={newAnnouncement.content}
                      onChange={(e) => setNewAnnouncement({...newAnnouncement, content: e.target.value})}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <label className="text-sm font-medium">Priority</label>
                      <Select 
                        value={newAnnouncement.priority} 
                        onValueChange={(v) => setNewAnnouncement({...newAnnouncement, priority: v})}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select priority" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <label className="text-sm font-medium">Target Audience</label>
                      <Select 
                        value={newAnnouncement.target_role} 
                        onValueChange={(v) => setNewAnnouncement({...newAnnouncement, target_role: v})}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select audience" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Everyone</SelectItem>
                          <SelectItem value="employee">Employees Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsAnnouncementModalOpen(false)}>Cancel</Button>
                  <Button onClick={handleCreateAnnouncement} className="gap-2">
                    <Megaphone className="h-4 w-4" />
                    Broadcast Now
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-slate-900">{announcements.length}</p>
              <p className="text-xs font-medium text-slate-500">Active Announcements</p>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-slate-900">{leaves.filter(l => l.status === 'pending').length}</p>
              <p className="text-xs font-medium text-slate-500">Pending Leave Requests</p>
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-slate-900">{leaves.filter(l => l.status === 'approved').length}</p>
              <p className="text-xs font-medium text-slate-500">Approved Leaves</p>
            </div>
          </div>
        </div>

        {/* Content Tabs */}
        <Tabs defaultValue="announcements" className="space-y-6">
          <TabsList className="bg-slate-100/80 border border-slate-200/70 p-1 rounded-xl">
            <TabsTrigger value="announcements" className="rounded-lg gap-2">
              <Megaphone className="h-4 w-4" />
              Announcements
            </TabsTrigger>
            <TabsTrigger value="leaves" className="rounded-lg gap-2">
              <Calendar className="h-4 w-4" />
              Leave Management
              {leaves.filter(l => l.status === 'pending').length > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5 py-0.5 text-[10px] scale-90">
                  {leaves.filter(l => l.status === 'pending').length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="announcements" className="space-y-4">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map(i => <div key={i} className="h-48 bg-muted animate-pulse rounded-xl" />)}
              </div>
            ) : announcements.length === 0 ? (
              <Card className="border-dashed flex flex-col items-center justify-center p-12 text-center bg-muted/20">
                <Megaphone className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                <h3 className="text-lg font-medium">No announcements yet</h3>
                <p className="text-muted-foreground">Keep your team informed by creating your first post.</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <AnimatePresence mode="popLayout">
                  {announcements.map((ann) => (
                    <motion.div
                      key={ann.id}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Card className="group overflow-hidden bg-white border border-slate-200/80 hover:border-primary/40 transition-all duration-200 shadow-xs hover:shadow-sm">
                        <CardHeader className="pb-3">
                          <div className="flex justify-between items-start">
                            <Badge variant={
                              ann.priority === 'high' ? 'destructive' : 
                              ann.priority === 'medium' ? 'default' : 'secondary'
                            } className="capitalize mb-2">
                              {ann.priority}
                            </Badge>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
                              onClick={() => handleDeleteAnnouncement(ann.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          <CardTitle className="text-xl leading-tight">{ann.title}</CardTitle>
                          <CardDescription className="flex items-center gap-2 mt-2">
                            <User className="h-3 w-3" />
                            By {ann.creator_name} • {format(new Date(ann.created_at), "MMM d, yyyy")}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-muted-foreground line-clamp-4 whitespace-pre-wrap">
                            {ann.content}
                          </p>
                        </CardContent>
                        <CardFooter className="pt-0 pb-4">
                           <Badge variant="outline" className="text-[10px] opacity-60">
                             Audience: {ann.target_role === 'all' ? 'Everyone' : 'Employees Only'}
                           </Badge>
                        </CardFooter>
                      </Card>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </TabsContent>

          <TabsContent value="leaves" className="space-y-6">
            <div className="grid gap-6">
              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-32 bg-muted animate-pulse rounded-xl" />)}
                </div>
              ) : leaves.length === 0 ? (
                <Card className="border-dashed flex flex-col items-center justify-center p-12 text-center bg-muted/20">
                  <Calendar className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                  <h3 className="text-lg font-medium">No leave requests</h3>
                  <p className="text-muted-foreground">Requests from your team will appear here.</p>
                </Card>
              ) : (
                <div className="space-y-4">
                  {/* Separate Pending and Others */}
                  {['pending', 'approved', 'rejected'].map(statusType => {
                     const filtered = leaves.filter(l => l.status === statusType)
                     if (filtered.length === 0) return null
                     
                     return (
                       <div key={statusType} className="space-y-4">
                         <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                           {statusType === 'pending' ? <Clock className="h-4 w-4 text-orange-500" /> : 
                            statusType === 'approved' ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : 
                            <XCircle className="h-4 w-4 text-red-500" />}
                           {statusType} Requests
                         </h3>
                         <div className="grid gap-4">
                           {filtered.map((leave) => (
                             <Card key={leave.id} className="overflow-hidden bg-white border border-slate-200/80 rounded-2xl shadow-xs hover:shadow-sm transition-shadow">
                               <div className="flex flex-col md:flex-row md:items-center justify-between p-5 gap-5">
                                 <div className="flex items-center gap-4">
                                   <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary shrink-0">
                                     <User className="h-5 w-5" />
                                   </div>
                                   <div>
                                     <h4 className="font-semibold text-base text-slate-900">{leave.employee_name}</h4>
                                     <p className="text-xs text-slate-500">{leave.employee_position}</p>
                                     <div className="flex items-center gap-2 mt-1.5">
                                       <Badge variant="outline" className="text-[10px] px-2 py-0.5 bg-slate-50 border-slate-200 text-slate-700">
                                         {leave.leave_type}
                                       </Badge>
                                       <span className="text-xs text-slate-500 border-l pl-2 border-slate-200">
                                         {format(new Date(leave.start_date), "MMM d")} - {format(new Date(leave.end_date), "MMM d, yyyy")}
                                       </span>
                                     </div>
                                   </div>
                                 </div>

                                 <div className="flex-1 max-w-md px-4 border-l border-slate-200/80 hidden md:block">
                                    <p className="text-sm text-slate-600 line-clamp-2 italic">
                                      &ldquo;{leave.reason}&rdquo;
                                    </p>
                                 </div>

                                 <div className="flex items-center gap-2 shrink-0">
                                   {leave.status === 'pending' ? (
                                     <>
                                       <Button 
                                         variant="outline" 
                                         size="sm"
                                         className="h-9 px-3.5 rounded-xl bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white transition-colors"
                                         onClick={() => handleUpdateLeaveStatus(leave.id, 'approved')}
                                       >
                                         Approve
                                       </Button>
                                       <Button 
                                         variant="outline" 
                                         size="sm"
                                         className="h-9 px-3.5 rounded-xl bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-600 hover:text-white transition-colors"
                                         onClick={() => handleUpdateLeaveStatus(leave.id, 'rejected')}
                                       >
                                         Reject
                                       </Button>
                                     </>
                                   ) : (
                                     <Badge variant="outline" className={`uppercase text-[10px] font-semibold px-2.5 py-1 ${leave.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                       {leave.status}
                                     </Badge>
                                   )}
                                 </div>
                               </div>
                             </Card>
                           ))}
                         </div>
                       </div>
                     )
                  })}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </OwnerLayout>
  )
}
