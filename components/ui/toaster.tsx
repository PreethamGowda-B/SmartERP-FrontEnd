'use client'

import { CheckCircle2, AlertCircle, Info } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@/components/ui/toast'

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, variant, ...props }) {
        const isSuccess = variant === 'success'
        const isError = variant === 'destructive'
        const iconBg = isSuccess
          ? 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-400 dark:ring-emerald-800/50'
          : isError
          ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/80 dark:bg-rose-950/50 dark:text-rose-400 dark:ring-rose-800/50'
          : 'bg-blue-50 text-blue-600 ring-1 ring-blue-200/80 dark:bg-blue-950/50 dark:text-blue-400 dark:ring-blue-800/50'

        return (
          <Toast key={id} variant={variant} {...props}>
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
                {isSuccess ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isError ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <Info className="h-4 w-4" />
                )}
              </div>
              <div className="grid gap-0.5 min-w-0">
                {title && <ToastTitle className="text-sm font-bold tracking-tight leading-snug">{title}</ToastTitle>}
                {description && (
                  <ToastDescription className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {description}
                  </ToastDescription>
                )}
              </div>
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
