import { Link, useLocation, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  XCircle,
} from 'lucide-react';
import { useGetInvoiceQuery, useGetPaymentHistoryQuery } from '../../redux/api';
import { formatDate, formatInr } from '../../utils/format';
import { EmptyState, SkeletonCard } from '../../components/LoadingState';

export function PaymentProcessingPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4">
        <Loader2 className="w-12 h-12 text-cyan animate-spin mx-auto" />
        <h1 className="text-2xl font-extrabold">Verifying Payment...</h1>
        <p className="text-sm text-muted">
          Confirming your transaction signature with our server and Razorpay. Do not close this page.
        </p>
      </div>
    </div>
  );
}

export function PaymentSuccessPage() {
  const { state } = useLocation() as {
    state?: {
      payment?: { id: string; invoiceNumber: string; planName: string; amountInr: number };
      subscription?: { endDate: string; planName: string };
    };
  };
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4 border border-success/40">
        <CheckCircle2 className="w-14 h-14 text-success mx-auto" />
        <h1 className="text-2xl font-extrabold">Payment Successful!</h1>
        <p className="text-sm text-muted">
          Your <strong>{state?.payment?.planName || 'Premium'}</strong> subscription is now active.
          {state?.subscription?.endDate && (
            <> Valid until {formatDate(state.subscription.endDate)}.</>
          )}
        </p>
        {state?.payment?.invoiceNumber && (
          <p className="text-xs font-mono text-cyan">Invoice: {state.payment.invoiceNumber}</p>
        )}
        <div className="flex flex-col gap-2.5 pt-2">
          <Link to="/dashboard" className="btn-blue-gradient w-full">
            Start Matching Now
          </Link>
          {state?.payment?.id && (
            <Link to={`/invoices/${state.payment.id}`} className="btn-glass w-full">
              View Invoice
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function PaymentFailurePage() {
  const { state } = useLocation() as { state?: { message?: string } };
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4 border border-danger/40">
        <XCircle className="w-14 h-14 text-danger mx-auto" />
        <h1 className="text-2xl font-extrabold">Payment Failed</h1>
        <p className="text-sm text-muted">
          {state?.message || 'No subscription was activated. You can retry or continue free random chat.'}
        </p>
        <div className="flex flex-col gap-2.5 pt-2">
          <Link to="/pricing" className="btn-primary-gradient w-full">
            Try Again
          </Link>
          <Link to="/searching?mode=video&preference=random" className="btn-glass w-full">
            Continue Free Random Chat
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PaymentPendingPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4 border border-amber-400/40">
        <Clock className="w-14 h-14 text-amber-300 mx-auto" />
        <h1 className="text-2xl font-extrabold">Payment Pending</h1>
        <p className="text-sm text-muted">
          Your payment is authorized and awaiting capture confirmation via Razorpay webhook. Your
          subscription will activate automatically once captured.
        </p>
        <Link to="/subscription" className="btn-glass w-full">
          Check Subscription Status
        </Link>
      </div>
    </div>
  );
}

export function PaymentHistoryPage() {
  const { data, isLoading } = useGetPaymentHistoryQuery();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <h1 className="text-2xl font-extrabold">Payment History</h1>
      {isLoading ? (
        <SkeletonCard />
      ) : data?.data.length ? (
        <div className="glass-panel rounded-3xl divide-y divide-white/5">
          {data.data.map((p) => (
            <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm text-white">{p.planName}</p>
                <p className="text-xs text-muted font-mono">
                  {p.invoiceNumber} • {formatDate(p.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="font-bold text-white">{formatInr(p.amountInr)}</p>
                  <p
                    className={`text-[11px] capitalize font-semibold ${
                      p.status === 'captured'
                        ? 'text-success'
                        : p.status === 'failed'
                          ? 'text-danger'
                          : 'text-amber-300'
                    }`}
                  >
                    {p.status}
                  </p>
                </div>
                <Link to={`/invoices/${p.id}`} className="btn-glass py-1.5 px-3 text-xs">
                  Invoice
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FileText className="w-7 h-7" />}
          title="No transactions yet"
          description="Your payment receipts and invoices will appear here."
        />
      )}
    </div>
  );
}

export function InvoiceDetailPage() {
  const { paymentId = '' } = useParams();
  const { data, isLoading } = useGetInvoiceQuery(paymentId);
  if (isLoading) return <SkeletonCard className="max-w-xl mx-auto mt-8" />;
  const inv = data?.data as Record<string, unknown> | undefined;
  if (!inv) {
    return (
      <div className="max-w-xl mx-auto px-4 py-8">
        <EmptyState
          icon={<FileText className="w-7 h-7" />}
          title="Invoice not found"
          description="Could not locate this invoice."
        />
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <div className="glass-card-purple rounded-3xl p-7 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <p className="text-xs text-muted">Invoice</p>
            <h1 className="text-xl font-extrabold font-mono text-cyan">
              {String(inv.invoiceNumber)}
            </h1>
          </div>
          <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-bold capitalize">
            {String(inv.status)}
          </span>
        </div>
        <div className="space-y-2.5 text-sm">
          {[
            ['Plan', String(inv.planName)],
            ['Amount', formatInr(Number(inv.amountInr ?? 0))],
            ['Method', String(inv.method || 'Razorpay')],
            ['Order ID', String(inv.razorpayOrderId)],
            ['Payment ID', String(inv.razorpayPaymentId || '—')],
            ['Auto-Renew', 'Off'],
            ['Date', formatDate(String(inv.createdAt))],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4">
              <span className="text-muted">{k}</span>
              <span className="font-medium text-white text-right break-all">{v}</span>
            </div>
          ))}
        </div>
        <button onClick={() => window.print()} className="btn-blue-gradient w-full">
          Print / Save PDF
        </button>
      </div>
    </div>
  );
}
