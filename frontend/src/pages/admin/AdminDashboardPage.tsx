import { useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Download,
  Flag,
  HelpCircle,
  LayoutDashboard,
  Receipt,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useAdminReviewReportMutation,
  useAdminUserActionMutation,
  useGetAdminAuditLogsQuery,
  useGetAdminOverviewQuery,
  useGetAdminPaymentsQuery,
  useGetAdminReportsQuery,
  useGetAdminSettingsQuery,
  useGetAdminTicketsQuery,
  useGetAdminUsersQuery,
  useUpdateAdminSettingsMutation,
  useUpdateAdminTicketMutation,
} from '../../redux/api';
import { useAppSelector } from '../../redux/store';
import { API_URL } from '../../constants';
import { formatDate, formatInr, getErrorMessage } from '../../utils/format';

type Tab = 'overview' | 'users' | 'reports' | 'payments' | 'tickets' | 'settings' | 'audit';

export default function AdminDashboardPage() {
  const token = useAppSelector((s) => s.auth.accessToken);
  const [tab, setTab] = useState<Tab>('overview');
  const [search, setSearch] = useState('');

  const { data: overview } = useGetAdminOverviewQuery();
  const { data: users } = useGetAdminUsersQuery(search ? { search } : undefined, {
    skip: tab !== 'users',
  });
  const { data: reports } = useGetAdminReportsQuery(undefined, { skip: tab !== 'reports' });
  const { data: payments } = useGetAdminPaymentsQuery(undefined, { skip: tab !== 'payments' });
  const { data: tickets } = useGetAdminTicketsQuery(undefined, { skip: tab !== 'tickets' });
  const { data: settings } = useGetAdminSettingsQuery(undefined, { skip: tab !== 'settings' });
  const { data: auditLogs } = useGetAdminAuditLogsQuery(undefined, { skip: tab !== 'audit' });

  const [userAction] = useAdminUserActionMutation();
  const [reviewReport] = useAdminReviewReportMutation();
  const [updateSettings] = useUpdateAdminSettingsMutation();
  const [updateTicket] = useUpdateAdminTicketMutation();

  const [quotaInput, setQuotaInput] = useState<string>('');
  const [maintMode, setMaintMode] = useState<boolean | null>(null);

  const metrics = (overview?.data?.metrics ?? {}) as Record<string, number>;
  const health = (overview?.data?.health ?? {}) as Record<string, unknown>;
  const moderation = (health.moderation ?? {}) as Record<string, unknown>;

  const handleExportCsv = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/payments/export`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'omnilivein-payments.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export CSV');
    }
  };

  const tabs: Array<{ id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'reports', label: 'Reports', icon: Flag },
    { id: 'payments', label: 'Payments', icon: Receipt },
    { id: 'tickets', label: 'Tickets', icon: HelpCircle },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'audit', label: 'Audit Logs', icon: Shield },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Shield className="w-6 h-6 text-amber-300" /> Admin Dashboard
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Privacy guarantee: Admins cannot view live private video calls or read private chats.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
              tab === t.id
                ? 'bg-primary/25 border-cyan text-white'
                : 'bg-surface/60 border-white/10 text-muted hover:text-white'
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Users', val: metrics.totalUsers ?? 0, color: 'text-cyan' },
              { label: 'Online Users', val: metrics.onlineUsers ?? 0, color: 'text-success' },
              { label: 'Active Chats', val: metrics.activeChatSessions ?? 0, color: 'text-purple-300' },
              { label: 'Active Video Calls', val: metrics.activeVideoCalls ?? 0, color: 'text-pink-300' },
              { label: 'Premium Users', val: metrics.activePremiumUsers ?? 0, color: 'text-amber-300' },
              { label: 'Total Revenue', val: formatInr(metrics.totalRevenueInr ?? 0), color: 'text-success' },
              { label: 'Open Reports', val: metrics.openReports ?? 0, color: 'text-danger' },
              { label: 'Banned Users', val: metrics.bannedUsers ?? 0, color: 'text-orange' },
            ].map((k) => (
              <div key={k.label} className="glass-panel rounded-2xl p-4">
                <p className="text-xs text-muted">{k.label}</p>
                <p className={`text-2xl font-extrabold mt-1 ${k.color}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="glass-card-blue rounded-3xl p-5 space-y-3">
            <h2 className="font-bold flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan" /> System Health
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-white/5 p-3 flex justify-between">
                <span className="text-muted">MongoDB</span>
                <span className="text-success font-semibold">{String(health.mongodb ?? '—')}</span>
              </div>
              <div className="rounded-xl bg-white/5 p-3 flex justify-between">
                <span className="text-muted">Redis</span>
                <span className="text-cyan font-semibold">{String(health.redis ?? '—')}</span>
              </div>
              <div className="rounded-xl bg-white/5 p-3 flex justify-between">
                <span className="text-muted">Razorpay Configured</span>
                <span className="font-semibold">{health.razorpayConfigured ? 'Yes' : 'No (Pending keys)'}</span>
              </div>
              <div className="rounded-xl bg-white/5 p-3 flex justify-between">
                <span className="text-muted">TURN Relay</span>
                <span className="font-semibold">{health.turnConfigured ? 'Configured' : 'STUN only'}</span>
              </div>
              <div className="rounded-xl bg-white/5 p-3 flex justify-between">
                <span className="text-muted">SMTP Email</span>
                <span className="font-semibold">{health.smtpConfigured ? 'Configured' : 'Dev log mode'}</span>
              </div>
              <div className="rounded-xl bg-white/5 p-3 flex justify-between">
                <span className="text-muted">Automated AI Moderation</span>
                <span className="font-semibold">
                  {moderation.automatedModerationActive ? 'Active' : 'Not configured (Human review)'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="space-y-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, username, or email..."
            className="omni-input max-w-md"
          />
          <div className="glass-panel rounded-3xl overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 text-muted text-xs">
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users?.data.map((u) => (
                  <tr key={String(u.id)}>
                    <td className="p-4">
                      <p className="font-bold text-white">{String(u.fullName)}</p>
                      <p className="text-xs text-muted">{String(u.email)}</p>
                    </td>
                    <td className="p-4 capitalize">{String(u.role)}</td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                          u.status === 'active'
                            ? 'bg-success/15 text-success'
                            : 'bg-danger/15 text-danger'
                        }`}
                      >
                        {String(u.status)}
                      </span>
                    </td>
                    <td className="p-4 flex gap-2">
                      {u.status === 'active' ? (
                        <>
                          <button
                            onClick={() =>
                              userAction({ id: String(u.id), action: 'suspend', durationDays: 7 })
                                .unwrap()
                                .then(() => toast.success('User suspended for 7 days'))
                                .catch((e) => toast.error(getErrorMessage(e)))
                            }
                            className="btn-glass py-1 px-2.5 text-xs text-amber-300"
                          >
                            Suspend
                          </button>
                          <button
                            onClick={() =>
                              userAction({ id: String(u.id), action: 'ban' })
                                .unwrap()
                                .then(() => toast.success('User banned'))
                                .catch((e) => toast.error(getErrorMessage(e)))
                            }
                            className="btn-glass py-1 px-2.5 text-xs text-red-300"
                          >
                            <Ban className="w-3.5 h-3.5" /> Ban
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() =>
                            userAction({ id: String(u.id), action: 'unban' })
                              .unwrap()
                              .then(() => toast.success('User restored'))
                              .catch((e) => toast.error(getErrorMessage(e)))
                          }
                          className="btn-glass py-1 px-2.5 text-xs text-success"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Unban
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reports */}
      {tab === 'reports' && (
        <div className="space-y-3">
          {reports?.data.length ? (
            reports.data.map((r) => (
              <div key={String(r._id)} className="glass-panel rounded-2xl p-4 flex flex-wrap justify-between gap-4">
                <div>
                  <p className="font-bold text-sm capitalize">
                    {String(r.reason).replace('_', ' ')} •{' '}
                    <span className="text-xs text-cyan">{String(r.status)}</span>
                  </p>
                  <p className="text-xs text-muted mt-1">{String(r.description || 'No description')}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      reviewReport({ id: String(r._id), status: 'dismissed', actionTaken: 'none' })
                        .unwrap()
                        .then(() => toast.success('Report dismissed'))
                    }
                    className="btn-glass py-1.5 px-3 text-xs"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={() =>
                      reviewReport({ id: String(r._id), status: 'resolved', actionTaken: 'suspended' })
                        .unwrap()
                        .then(() => toast.success('User suspended & report resolved'))
                    }
                    className="btn-glass py-1.5 px-3 text-xs text-amber-300"
                  >
                    Suspend 7d
                  </button>
                  <button
                    onClick={() =>
                      reviewReport({ id: String(r._id), status: 'resolved', actionTaken: 'banned' })
                        .unwrap()
                        .then(() => toast.success('User banned & report resolved'))
                    }
                    className="btn-glass py-1.5 px-3 text-xs text-danger"
                  >
                    Ban User
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted glass-panel rounded-2xl p-6 text-center">
              Moderation queue is clear.
            </p>
          )}
        </div>
      )}

      {/* Payments */}
      {tab === 'payments' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={handleExportCsv} className="btn-blue-gradient py-2 px-4 text-xs">
              <Download className="w-4 h-4" /> Export CSV
            </button>
          </div>
          <div className="glass-panel rounded-3xl overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 text-muted text-xs">
                <tr>
                  <th className="p-4">Invoice</th>
                  <th className="p-4">Plan</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {payments?.data.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="p-4 font-mono text-cyan">{String(p.invoiceNumber)}</td>
                    <td className="p-4">{String(p.planName)}</td>
                    <td className="p-4 font-bold">{formatInr(Number(p.amountInr))}</td>
                    <td className="p-4 capitalize">{String(p.status)}</td>
                    <td className="p-4 text-muted">{formatDate(String(p.createdAt))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Support Tickets */}
      {tab === 'tickets' && (
        <div className="space-y-3">
          {tickets?.data.map((t) => (
            <div key={String(t._id)} className="glass-panel rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-bold text-sm">{String(t.subject)}</p>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 capitalize">
                  {String(t.status)}
                </span>
              </div>
              <p className="text-xs text-muted">{String(t.email)} • {String(t.message)}</p>
              <button
                onClick={() =>
                  updateTicket({
                    id: String(t._id),
                    status: 'resolved',
                    adminReply: 'Reviewed and resolved by OmniLiveIn Support.',
                  })
                    .unwrap()
                    .then(() => toast.success('Ticket marked resolved'))
                }
                className="btn-glass py-1.5 px-3 text-xs text-success"
              >
                Mark Resolved
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Settings */}
      {tab === 'settings' && (
        <div className="glass-card-purple rounded-3xl p-6 max-w-lg space-y-4">
          <h2 className="font-bold">Platform Configuration</h2>
          <div>
            <label className="text-xs text-muted block mb-1">
              Free Gender-Filter Trial Matches per Account
            </label>
            <input
              type="number"
              min={0}
              max={20}
              value={quotaInput || String(settings?.data?.freeGenderFilterMatches ?? 2)}
              onChange={(e) => setQuotaInput(e.target.value)}
              className="omni-input"
            />
          </div>
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={maintMode ?? Boolean(settings?.data?.maintenanceMode)}
              onChange={(e) => setMaintMode(e.target.checked)}
              className="accent-primary w-4 h-4"
            />
            Maintenance Mode
          </label>
          <button
            onClick={() =>
              updateSettings({
                freeGenderFilterMatches: Number(
                  quotaInput || settings?.data?.freeGenderFilterMatches || 2
                ),
                maintenanceMode: maintMode ?? Boolean(settings?.data?.maintenanceMode),
              })
                .unwrap()
                .then(() => toast.success('Settings saved!'))
                .catch((e) => toast.error(getErrorMessage(e)))
            }
            className="btn-blue-gradient w-full"
          >
            Save Configuration
          </button>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="glass-panel rounded-3xl divide-y divide-white/5">
          {auditLogs?.data.map((log) => (
            <div key={String(log._id)} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-white">{String(log.action)}</p>
                <p className="text-muted">
                  By {String(log.actorEmail)} ({String(log.actorRole)})
                </p>
              </div>
              <span className="text-muted">{new Date(String(log.createdAt)).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
