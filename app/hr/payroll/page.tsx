"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { DollarSign, Loader2, Search, Calendar, Lock } from "lucide-react"
import { HRLayout } from "@/components/hr-layout"
import { apiClient } from "@/lib/apiClient"
import { ExportButton } from "@/components/export-button"
import { logger } from "@/lib/logger"

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
]

export default function HRPayrollPage() {
  const [payrolls, setPayrolls] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [monthFilter, setMonthFilter] = useState("all")

  useEffect(() => {
    fetchPayrolls()
  }, [])

  const fetchPayrolls = async () => {
    setLoading(true)
    try {
      const data = await apiClient("/api/payroll")
      setPayrolls(Array.isArray(data) ? data : [])
    } catch (err) {
      logger.error("Error fetching payrolls:", err)
    } finally {
      setLoading(false)
    }
  }

  const filtered = payrolls.filter((p) =>
    (p.employee_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.employee_email?.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (monthFilter === "all" || p.payroll_month === parseInt(monthFilter))
  )

  return (
    <HRLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold">Generated Payroll</h1>
              <Badge variant="secondary" className="gap-1 text-xs">
                <Lock className="h-3 w-3" /> Read-Only
              </Badge>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              View generated salary slips for all employees and yourself. Only Owners can create or modify payroll runs.
            </p>
          </div>
          <div className="flex gap-3">
            <ExportButton
              filename="Payroll_HR"
              title="HR Payroll Report"
              onExport={async () => filtered}
              columns={[
                { header: "Employee", dataKey: "employee_name" },
                { header: "Email", dataKey: "employee_email" },
                { header: "Month", dataKey: "payroll_month" },
                { header: "Year", dataKey: "payroll_year" },
                { header: "Total", dataKey: "total_salary" },
              ]}
            />
          </div>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base">Payroll Records ({filtered.length})</CardTitle>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search employee name or email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 h-9"
                  />
                </div>
                <Select value={monthFilter} onValueChange={setMonthFilter}>
                  <SelectTrigger className="w-full sm:w-40 h-9">
                    <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                    <SelectValue placeholder="All Months" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Months</SelectItem>
                    {MONTHS.map((m, i) => (
                      <SelectItem key={i} value={(i + 1).toString()}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading generated payroll...
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <DollarSign className="h-10 w-10 mx-auto mb-2 opacity-40" />
                <p className="text-sm font-medium">No generated payroll records found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2.5 pr-4">Employee</th>
                      <th className="py-2.5 pr-4">Period</th>
                      <th className="py-2.5 pr-4">Base</th>
                      <th className="py-2.5 pr-4">Extra / Inc.</th>
                      <th className="py-2.5 pr-4">Deduction</th>
                      <th className="py-2.5 text-right">Net Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filtered.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/30">
                        <td className="py-3 pr-4">
                          <div className="font-semibold">{p.employee_name || p.employee_email}</div>
                          <div className="text-xs text-muted-foreground">{p.employee_email}</div>
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          {MONTHS[(Number(p.payroll_month) || 1) - 1]} {p.payroll_year}
                        </td>
                        <td className="py-3 pr-4 font-mono">₹{Number(p.base_salary || 0).toLocaleString("en-IN")}</td>
                        <td className="py-3 pr-4 font-mono text-emerald-600">
                          +₹{(Number(p.extra_amount || 0) + Number(p.salary_increment || 0)).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 pr-4 font-mono text-rose-600">
                          -₹{Number(p.deduction || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 text-right font-mono font-bold">
                          ₹{Number(p.total_salary || 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </HRLayout>
  )
}
