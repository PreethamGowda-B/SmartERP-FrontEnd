import { getCompanyBranding } from "@/lib/export-utils"

export interface PayslipPdfInput {
  id: number | string
  employee_name?: string | null
  employee_email?: string | null
  company_name?: string | null
  company_address?: string | null
  company_phone?: string | null
  company_email?: string | null
  payroll_month: number
  payroll_year: number
  base_salary: number | string
  extra_amount?: number | string | null
  salary_increment?: number | string | null
  deduction?: number | string | null
  total_salary: number | string
  remarks?: string | null
  created_at?: string | null
  position?: string | null
  department?: string | null
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

/**
 * Formats INR amounts using strictly ASCII "Rs." so jsPDF built-in Helvetica
 * fonts never render the unsupported Unicode Rupee glyph (U+20B9) as "¹" or
 * miscompute right-aligned text widths.
 */
export function formatPayslipCurrency(val: number): string {
  const num = Number.isFinite(val) ? val : 0
  const formatted = Math.abs(num)
    .toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .replace(/[\u00a0\u202f\s]+/g, " ")
  return `${num < 0 ? "-" : ""}Rs. ${formatted}`
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
]
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

function twoDigitsToWords(n: number): string {
  if (n === 0) return ""
  if (n < 20) return ONES[n]
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`
}

function threeDigitsToWords(n: number): string {
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  const parts: string[] = []
  if (hundreds > 0) parts.push(`${ONES[hundreds]} Hundred`)
  if (rest > 0) parts.push(twoDigitsToWords(rest))
  return parts.join(" ")
}

export function amountToIndianWords(amount: number): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0)
  const rupees = Math.floor(safe)
  const paise = Math.round((safe - rupees) * 100)

  if (rupees === 0 && paise === 0) return "INR Zero Rupees Only"

  let rem = rupees
  const crore = Math.floor(rem / 10000000)
  rem %= 10000000
  const lakh = Math.floor(rem / 100000)
  rem %= 100000
  const thousand = Math.floor(rem / 1000)
  rem %= 1000

  const parts: string[] = []
  if (crore > 0) parts.push(`${twoDigitsToWords(crore) || threeDigitsToWords(crore)} Crore`)
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`)
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`)
  if (rem > 0) parts.push(threeDigitsToWords(rem))

  const rupeeText = parts.length ? `${parts.join(" ")} Rupees` : "Zero Rupees"
  const paiseText = paise > 0 ? ` and ${twoDigitsToWords(paise)} Paise` : ""
  return `INR ${rupeeText}${paiseText} Only`
}

export async function downloadPayslipPdf(payroll: PayslipPdfInput): Promise<void> {
  const { default: jsPDF } = await import("jspdf")
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const pageW = doc.internal.pageSize.getWidth() // 210mm
  const marginX = 14
  const contentW = pageW - marginX * 2 // 182mm
  const innerLeft = marginX + 6 // 20mm
  const innerRight = pageW - marginX - 6 // 190mm

  const branding = getCompanyBranding(payroll.company_name || undefined)
  const companyName =
    payroll.company_name?.trim() ||
    (branding.name && branding.name !== "COMPANY REPORT" && branding.name !== "OFFICIAL COMPANY REPORT"
      ? branding.name
      : "EMPLOYER COMPANY")
  const companyAddress = payroll.company_address?.trim() || branding.address || ""
  const companyPhone = payroll.company_phone?.trim() || branding.phone || ""
  const companyEmail = payroll.company_email?.trim() || branding.contact_email || ""
  const companyMetaLine = [companyAddress, companyPhone, companyEmail].filter(Boolean).join(" | ")

  const NAVY: [number, number, number] = [15, 36, 74]
  const ACCENT_BLUE: [number, number, number] = [37, 99, 235]
  const BG_LIGHT: [number, number, number] = [248, 250, 252]
  const TEXT_DARK: [number, number, number] = [15, 23, 42]
  const TEXT_MUTED: [number, number, number] = [100, 116, 139]
  const GREEN_DARK: [number, number, number] = [21, 128, 61]
  const GREEN_BG: [number, number, number] = [236, 253, 245]
  const GREEN_BORDER: [number, number, number] = [134, 239, 172]
  const RED: [number, number, number] = [185, 28, 28]
  const BORDER: [number, number, number] = [226, 232, 240]

  const monthIdx = Math.max(0, Math.min(11, Number(payroll.payroll_month || 1) - 1))
  const monthName = MONTHS[monthIdx] || "Month"
  const periodText = `${monthName.toUpperCase()} ${payroll.payroll_year}`
  const payslipNo = `SLIP-PAY-${payroll.payroll_year}${String(payroll.payroll_month).padStart(2, "0")}-${payroll.id}`

  const baseSalary = Number(payroll.base_salary || 0)
  const extraAmount = Number(payroll.extra_amount || 0)
  const salaryIncrement = Number(payroll.salary_increment || 0)
  const deduction = Number(payroll.deduction || 0)
  const grossEarnings = baseSalary + extraAmount + salaryIncrement
  const netSalary = Number(payroll.total_salary ?? Math.max(0, grossEarnings - deduction))

  doc.setCharSpace(0)

  // ── 1. Top Executive Header Banner ────────────────────────────────────────
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, pageW, 38, "F")
  doc.setFillColor(...ACCENT_BLUE)
  doc.rect(0, 0, pageW, 3.5, "F")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(16)
  doc.setTextColor(255, 255, 255)
  const companyLines = doc.splitTextToSize(companyName.toUpperCase(), 116)
  doc.text(companyLines[0] || "EMPLOYER COMPANY", marginX, 15.5)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(203, 213, 225)
  doc.text("SALARY PAYSLIP & EARNINGS STATEMENT", marginX, 23)
  doc.setFontSize(7.5)
  doc.setTextColor(148, 163, 184)
  const metaText = doc.splitTextToSize(companyMetaLine || "Official Compensation & Disbursement Statement", 118)
  doc.text(metaText[0] || "Official Compensation & Disbursement Statement", marginX, 29.5)

  // Pay Period Pill Box (strictly inside right margin)
  const periodBoxW = 54
  const periodBoxX = pageW - marginX - periodBoxW // 142mm
  doc.setFillColor(28, 54, 102)
  doc.setDrawColor(59, 91, 152)
  doc.roundedRect(periodBoxX, 10, periodBoxW, 19, 2.5, 2.5, "FD")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  doc.text("PAY PERIOD", periodBoxX + periodBoxW / 2, 16.5, { align: "center" })
  doc.setFontSize(9.5)
  doc.setTextColor(255, 255, 255)
  doc.text(periodText, periodBoxX + periodBoxW / 2, 24, { align: "center" })

  // ── 2. Employee & Statement Details Card ──────────────────────────────────
  let y = 46
  const metaH = 40
  doc.setFillColor(...BG_LIGHT)
  doc.setDrawColor(...BORDER)
  doc.setLineWidth(0.3)
  doc.roundedRect(marginX, y, contentW, metaH, 2.5, 2.5, "FD")

  // Vertical divider
  const midX = marginX + contentW / 2 + 2 // 107mm
  doc.line(midX - 5, y + 6, midX - 5, y + metaH - 6)

  // Left Col: Employee Details
  doc.setFont("helvetica", "bold")
  doc.setFontSize(7.5)
  doc.setTextColor(...TEXT_MUTED)
  doc.text("EMPLOYEE DETAILS", innerLeft, y + 8.5)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.setTextColor(...TEXT_DARK)
  const empNameLines = doc.splitTextToSize(String(payroll.employee_name || "Employee"), 76)
  doc.text(empNameLines[0], innerLeft, y + 16.5)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(...TEXT_MUTED)
  doc.text(String(payroll.employee_email || "N/A"), innerLeft, y + 23)

  const roleInfo = [payroll.position, payroll.department].filter(Boolean).join(" | ")
  doc.setFontSize(8)
  doc.text(roleInfo || "Staff Member", innerLeft, y + 29.5)

  // Right Col: Statement Metadata
  const col2X = midX
  doc.setFont("helvetica", "bold")
  doc.setFontSize(7.5)
  doc.setTextColor(...TEXT_MUTED)
  doc.text("STATEMENT DETAILS", col2X, y + 8.5)

  doc.setFontSize(8.5)
  doc.setFont("helvetica", "normal")
  doc.setTextColor(...TEXT_MUTED)
  doc.text("Payslip Ref:", col2X, y + 16.5)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(...TEXT_DARK)
  doc.text(payslipNo, innerRight, y + 16.5, { align: "right" })

  doc.setFont("helvetica", "normal")
  doc.setTextColor(...TEXT_MUTED)
  doc.text("Disbursement:", col2X, y + 23)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(...GREEN_DARK)
  doc.text("PAID & DISBURSED", innerRight, y + 23, { align: "right" })

  doc.setFont("helvetica", "normal")
  doc.setTextColor(...TEXT_MUTED)
  doc.text("Issued Date:", col2X, y + 29.5)
  doc.setFont("helvetica", "normal")
  doc.setTextColor(...TEXT_DARK)
  const issuedDate = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  doc.text(issuedDate, innerRight, y + 29.5, { align: "right" })

  // ── 3. Compensation KPI Summary Strip ─────────────────────────────────────
  y += metaH + 7 // 93mm
  const kpiGap = 4
  const kpiW = (contentW - kpiGap * 2) / 3
  const kpis: { label: string; value: string; bg: [number, number, number]; border: [number, number, number]; color: [number, number, number] }[] = [
    { label: "GROSS EARNINGS", value: formatPayslipCurrency(grossEarnings), bg: [239, 246, 255], border: [191, 219, 254], color: [30, 64, 175] },
    { label: "TOTAL DEDUCTIONS", value: formatPayslipCurrency(deduction), bg: [254, 242, 242], border: [254, 202, 202], color: [185, 28, 28] },
    { label: "NET TAKE-HOME", value: formatPayslipCurrency(netSalary), bg: GREEN_BG, border: GREEN_BORDER, color: GREEN_DARK },
  ]

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (kpiW + kpiGap)
    doc.setFillColor(...kpi.bg)
    doc.setDrawColor(...kpi.border)
    doc.roundedRect(x, y, kpiW, 17, 2, 2, "FD")
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7)
    doc.setTextColor(...TEXT_MUTED)
    doc.text(kpi.label, x + 5, y + 6)
    doc.setFontSize(10.5)
    doc.setTextColor(...kpi.color)
    doc.text(kpi.value, x + 5, y + 13)
  })

  // ── 4. Earnings & Deductions Table ────────────────────────────────────────
  y += 24 // 117mm
  doc.setFillColor(...NAVY)
  doc.rect(marginX, y, contentW, 10, "F")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(8.5)
  doc.setTextColor(255, 255, 255)
  doc.text("EARNINGS & DEDUCTIONS BREAKDOWN", innerLeft, y + 6.5)
  doc.text("TYPE", marginX + 124, y + 6.5, { align: "center" })
  doc.text("AMOUNT (INR)", innerRight, y + 6.5, { align: "right" })

  y += 10

  const rows: { label: string; kind: string; amount: number; isDeduction?: boolean }[] = [
    { label: "Base Salary (Basic + HRA + Allowances)", kind: "Earning", amount: baseSalary },
  ]
  if (extraAmount > 0) {
    rows.push({ label: "Performance Bonus / Field Incentive", kind: "Earning", amount: extraAmount })
  }
  if (salaryIncrement > 0) {
    rows.push({ label: "Salary Increment Adjustment", kind: "Earning", amount: salaryIncrement })
  }
  if (deduction > 0) {
    rows.push({ label: "Deductions (TDS / Advance / Statutory)", kind: "Deduction", amount: deduction, isDeduction: true })
  }

  rows.forEach((row, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252)
      doc.rect(marginX, y, contentW, 10, "F")
    }
    doc.setDrawColor(...BORDER)
    doc.line(marginX, y + 10, pageW - marginX, y + 10)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(...(row.isDeduction ? RED : TEXT_DARK))
    doc.text(row.label, innerLeft, y + 6.5)

    doc.setFontSize(8)
    doc.setTextColor(...TEXT_MUTED)
    doc.text(row.kind, marginX + 124, y + 6.5, { align: "center" })

    doc.setFont("helvetica", "bold")
    doc.setFontSize(9)
    doc.setTextColor(...(row.isDeduction ? RED : TEXT_DARK))
    doc.text(
      row.isDeduction ? `- ${formatPayslipCurrency(row.amount)}` : formatPayslipCurrency(row.amount),
      innerRight,
      y + 6.5,
      { align: "right" }
    )
    y += 10
  })

  // ── 5. Net Take-Home Banner ───────────────────────────────────────────────
  y += 6
  const netBoxH = 22
  doc.setFillColor(...GREEN_BG)
  doc.setDrawColor(...GREEN_BORDER)
  doc.setLineWidth(0.4)
  doc.roundedRect(marginX, y, contentW, netBoxH, 2.5, 2.5, "FD")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(9.5)
  doc.setTextColor(22, 101, 52)
  doc.text("NET TAKE-HOME SALARY", innerLeft, y + 8.5)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(21, 128, 61)
  const wordLines = doc.splitTextToSize(amountToIndianWords(netSalary), 108)
  doc.text(wordLines.slice(0, 2), innerLeft, y + 14.5)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  doc.setTextColor(...GREEN_DARK)
  doc.text(formatPayslipCurrency(netSalary), innerRight, y + 13, { align: "right" })

  y += netBoxH + 8

  // ── 6. Remarks Section ────────────────────────────────────────────────────
  if (payroll.remarks && String(payroll.remarks).trim()) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(8)
    doc.setTextColor(...TEXT_MUTED)
    doc.text("PAYROLL REMARKS & NOTES", marginX, y)
    y += 4.5

    const remarkLines = doc.splitTextToSize(String(payroll.remarks).trim(), contentW - 8)
    const remarkH = Math.max(12, remarkLines.length * 4.5 + 6)
    doc.setFillColor(...BG_LIGHT)
    doc.setDrawColor(...BORDER)
    doc.roundedRect(marginX, y, contentW, remarkH, 2, 2, "FD")
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...TEXT_DARK)
    doc.text(remarkLines, marginX + 4, y + 6)
    y += remarkH + 8
  }

  // ── 7. Sign-off & Footer ──────────────────────────────────────────────────
  const footerLineY = Math.max(y + 8, 248)
  doc.setDrawColor(...BORDER)
  doc.setLineWidth(0.35)
  doc.line(marginX, footerLineY, pageW - marginX, footerLineY)

  const sigY = footerLineY + 9
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(...TEXT_MUTED)
  doc.text("Confidential - For Employee Private Use Only", marginX, sigY)
  doc.text("System generated payslip; no physical signature required.", marginX, sigY + 4.5)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  doc.setTextColor(...TEXT_DARK)
  doc.text("AUTHORIZED SIGNATORY", innerRight, sigY, { align: "right" })
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(...TEXT_MUTED)
  doc.text(companyName, innerRight, sigY + 4.5, { align: "right" })
  doc.text("Authorized Payroll Signatory", innerRight, sigY + 9, { align: "right" })

  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  doc.text(`Generated via SmartERP software • Issued ${issuedDate}`, pageW / 2, 286, { align: "center" })

  const safeName = String(payroll.employee_name || payroll.id || "Employee").replace(/[^a-zA-Z0-9_-]+/g, "_")
  doc.save(`Payslip_${safeName}_${monthName}_${payroll.payroll_year}.pdf`)
}
