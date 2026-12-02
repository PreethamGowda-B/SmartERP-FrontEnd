'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Search, Filter, RefreshCw, Briefcase, Factory } from 'lucide-react';
import { CustomerNavbar } from '@/components/customer/layout/CustomerNavbar';
import { JobCard } from '@/components/customer/jobs/JobCard';
import { LoadingSkeleton } from '@/components/customer/ui/LoadingSkeleton';
import { useCustomerAuth } from '@/contexts/CustomerAuthContext';
import customerApi from '@/lib/customerApi';
import type { Job, JobListResponse, ApprovalStatus, JobStatus } from '@/lib/customerTypes';
import { ErrorView } from "@/components/ui/error-view"
import { SkeletonList } from "@/components/ui/skeleton-card"

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'all',              label: 'All Statuses' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'open',             label: 'Open' },
  { value: 'active',           label: 'In Progress' },
  { value: 'completed',        label: 'Completed' },
  { value: 'cancelled',        label: 'Cancelled' },
];

const PRIORITY_OPTIONS = [
  { value: 'all',    label: 'All Priorities' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high',   label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low',    label: 'Low' },
];

export default function AllJobsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useCustomerAuth();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const requestSequence = useRef(0);
  const hasJobsRef = useRef(false);
  hasJobsRef.current = jobs.length > 0;

  const LIMIT = 20;

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.push('/customer/login');
  }, [authLoading, isAuthenticated, router]);

  const fetchJobs = useCallback(async (p = 1, refresh = false) => {
    const requestId = ++requestSequence.current;
    if (refresh || hasJobsRef.current) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(p), limit: String(LIMIT) });
      const res = await customerApi.get<{ success: boolean; data: JobListResponse }>(
        `/api/customer/jobs?${params}`
      );
      if (!res.data?.success) throw new Error((res.data as any)?.error || 'The server returned an invalid jobs response.');
      const data = res.data.data ?? (res.data as any);
      if (!Array.isArray(data?.jobs) || !Number.isFinite(Number(data.total))) {
        throw new Error('The server returned an incomplete jobs response.');
      }
      if (requestId === requestSequence.current) {
        setJobs(data.jobs);
        setTotal(Number(data.total));
        setPage(p);
      }
    } catch (err: any) {
      if (requestId === requestSequence.current) {
        setError({
          title: hasJobsRef.current ? "Showing saved requests" : "Something went wrong",
          message: err.message || "Failed to refresh your service requests. Please check your connection."
        });
      }
    } finally {
      if (requestId === requestSequence.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) fetchJobs(1);
  }, [isAuthenticated, fetchJobs]);

  if (authLoading) return null;
  if (!isAuthenticated) return null;

  // The customer endpoint is paginated and does not accept these filters, so
  // search and status filters are intentionally scoped to the loaded page.
  const filtered = (Array.isArray(jobs) ? jobs : []).filter(j => {
    const q = search.toLowerCase();
    const matchSearch = !q || (j.title || '').toLowerCase().includes(q) || (j.description || '').toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' ||
      (statusFilter === 'pending_approval' ? j.approval_status === 'pending_approval' : j.status === statusFilter);
    const matchPriority = priorityFilter === 'all' || j.priority === priorityFilter;
    return matchSearch && matchStatus && matchPriority;
  });

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-gray-50">
      <CustomerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/customer/dashboard')}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">All Requests</h1>
              <p className="text-xs text-gray-500 mt-0.5">{total} total service requests</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => router.push('/customer/manufacturing-requests')}
              className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 transition-all">
              <Factory className="h-3.5 w-3.5" />Manufacturing request
            </button>
            <button onClick={() => fetchJobs(page, true)} disabled={isRefreshing}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all">
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />Refresh
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search this page…"
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder:text-gray-400"
            />
          </div>
          <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900">
            {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={priorityFilter} onChange={e => { setPriorityFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900">
            {PRIORITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <p className="-mt-2 mb-5 text-[10px] text-gray-500">Search and filters apply to the current page. Use the page controls below to review older requests.</p>

        {/* List */}
        {error && jobs.length === 0 ? (
          <div className="py-12">
            <ErrorView title={error.title} message={error.message} onRetry={() => fetchJobs(1)} />
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            <SkeletonList count={5} />
          </div>
        ) : filtered.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <Briefcase className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="font-medium text-gray-700">No requests found</p>
            <p className="text-sm text-gray-500 mt-1">
              {search || statusFilter !== 'all' || priorityFilter !== 'all'
                ? 'Try adjusting your filters'
                : 'Submit your first service request to get started'}
            </p>
            {!search && statusFilter === 'all' && priorityFilter === 'all' && (
              <button onClick={() => router.push('/customer/create-job')}
                className="mt-4 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-all">
                New Request
              </button>
            )}
          </motion.div>
        ) : (
          <div className="space-y-3">
            {error && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{error.message}</p>}
            {Array.isArray(filtered) && filtered.map((job, i) => (
              <motion.div key={job.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <JobCard job={job} />
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-6">
            <button onClick={() => fetchJobs(page - 1)} disabled={page <= 1 || isLoading}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 transition-all">
              Previous
            </button>
            <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
            <button onClick={() => fetchJobs(page + 1)} disabled={page >= totalPages || isLoading}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 transition-all">
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
