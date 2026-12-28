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

function formatMethod(method: string): string {
  switch (method) {
    case 'upi_qr':
      return 'UPI QR Code';
    case 'debit_card':
      return 'Debit Card';
    case 'coins':
      return 'OmniLiveIn Coins';
    default:
      return method || 'Razorpay';
  }
}

export function PaymentProcessingPage() {
  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4">
        <Loader2 className="w-12 h-12 text-cyan animate-spin mx-auto" />
        <h1 className="text-2xl font-extrabold">Verifying Payment...</h1>
        <p className="text-sm text-muted">
          Confirming your transaction signature with our server. Do not close this page.
        </p>
      </div>
    </div>
  );
}

export function PaymentSuccessPage() {
  const { state } = useLocation() as {
    state?: {
      orderId?: string;
      payment?: {
        id: string;
        orderId?: string;
        invoiceNumber: string;
        planName: string;
        amountInr: number;
        coinsUsed?: number;
        method?: string;
      };
      subscription?: { endDate: string; planName: string };
    };
  };
  const orderId = state?.orderId || state?.payment?.orderId;

  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-7 sm:p-8 max-w-md w-full text-center space-y-4 border border-success/40">
        <CheckCircle2 className="w-14 h-14 text-success mx-auto" />
        <h1 className="text-2xl font-extrabold">Payment Successful!</h1>
        <p className="text-sm text-muted">
          Your <strong>{state?.payment?.planName || 'Premium'}</strong> subscription is now active.
          {state?.subscription?.endDate && (
            <> Valid until {formatDate(state.subscription.endDate)}.</>
          )}
        </p>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 text-xs space-y-1.5 text-left">
          {orderId && (
            <div className="flex justify-between gap-2">
              <span className="text-muted">Order ID</span>
              <span className="font-mono font-bold text-cyan">{orderId}</span>
            </div>
          )}
          {state?.payment?.invoiceNumber && (
            <div className="flex justify-between gap-2">
              <span className="text-muted">Invoice</span>
              <span className="font-mono text-white">{state.payment.invoiceNumber}</span>
            </div>
          )}
          {state?.payment?.method && (
            <div className="flex justify-between gap-2">
              <span className="text-muted">Paid Via</span>
              <span className="text-white font-semibold">{formatMethod(state.payment.method)}</span>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2.5 pt-1">
          <Link to="/dashboard" className="btn-blue-gradient w-full">
            Start Matching Now
          </Link>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/payments/history" className="btn-glass text-xs">
              Order History
            </Link>
            {state?.payment?.id && (
              <Link to={`/invoices/${state.payment.id}`} className="btn-glass text-xs">
                View Invoice
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PaymentFailurePage() {
  const { state } = useLocation() as { state?: { message?: string; orderId?: string } };
  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-7 sm:p-8 max-w-md w-full text-center space-y-4 border border-danger/40">
        <XCircle className="w-14 h-14 text-danger mx-auto" />
        <h1 className="text-2xl font-extrabold">Payment Failed</h1>
        <p className="text-sm text-muted">
          {state?.message || 'No subscription was activated. You can retry or continue free random chat.'}
        </p>
        {state?.orderId && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs flex justify-between">
            <span className="text-muted">Order ID</span>
            <span className="font-mono font-bold text-red-300">{state.orderId}</span>
          </div>
        )}
        <div className="flex flex-col gap-2.5 pt-1">
          <Link to="/pricing" className="btn-primary-gradient w-full">
            Try Again
          </Link>
          <Link to="/payments/history" className="btn-glass w-full text-xs">
            View Order History
          </Link>
          <Link to="/searching?mode=video&preference=random" className="btn-glass w-full text-xs">
            Continue Free Random Chat
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PaymentPendingPage() {
  const { state } = useLocation() as {
    state?: { orderId?: string; invoiceNumber?: string };
  };
  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-7 sm:p-8 max-w-md w-full text-center space-y-4 border border-amber-400/40">
        <Clock className="w-14 h-14 text-amber-300 mx-auto" />
        <h1 className="text-2xl font-extrabold">Payment Pending</h1>
        <p className="text-sm text-muted">
          Your order is saved and awaiting payment verification. Once confirmed, your subscription
          activates automatically.
        </p>
        {(state?.orderId || state?.invoiceNumber) && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-xs space-y-1.5 text-left">
            {state.orderId && (
              <div className="flex justify-between">
                <span className="text-muted">Order ID</span>
                <span className="font-mono font-bold text-cyan">{state.orderId}</span>
              </div>
            )}
            {state.invoiceNumber && (
              <div className="flex justify-between">
                <span className="text-muted">Invoice</span>
                <span className="font-mono text-white">{state.invoiceNumber}</span>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Link to="/payments/history" className="btn-blue-gradient w-full">
            View Order History
          </Link>
          <Link to="/subscription" className="btn-glass w-full text-xs">
            Check Subscription Status
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PaymentHistoryPage() {
  const { data, isLoading } = useGetPaymentHistoryQuery();
  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">Order History</h1>
          <p className="text-xs text-muted mt-0.5">
            Track every UPI QR, Debit Card, and Coin order with its unique Order ID
          </p>
        </div>
        <Link to="/pricing" className="btn-primary-gradient py-2 px-3.5 text-xs shrink-0">
          New Order
        </Link>
      </div>
      {isLoading ? (
        <SkeletonCard />
      ) : data?.data.length ? (
        <div className="glass-panel rounded-3xl divide-y divide-white/5 overflow-hidden">
          {data.data.map((p) => (
            <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold text-sm text-white">{p.planName}</p>
                <p className="text-xs font-mono text-cyan break-all">
                  Order ID: {p.orderId || p.razorpayOrderId}
                </p>
                <p className="text-[11px] text-muted">
                  Invoice: {p.invoiceNumber} • {formatMethod(p.method)} • {formatDate(p.createdAt)}
                </p>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <div className="text-left sm:text-right">
                  <p className="font-bold text-white">
                    {p.method === 'coins' ? `${p.coinsUsed || p.amountInr} Coins` : formatInr(p.amountInr)}
                  </p>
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
          title="No orders yet"
          description="Your UPI QR, Debit Card, and Coin orders with Order IDs will appear here."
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
      <div className="glass-card-purple rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <p className="text-xs text-muted">Order / Invoice</p>
            <h1 className="text-lg sm:text-xl font-extrabold font-mono text-cyan">
              {String(inv.orderId || inv.invoiceNumber)}
            </h1>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${
              inv.status === 'captured'
                ? 'bg-success/20 text-success'
                : inv.status === 'failed'
                  ? 'bg-danger/20 text-danger'
                  : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {String(inv.status)}
          </span>
        </div>
        <div className="space-y-2.5 text-sm">
          {[
            ['Order ID', String(inv.orderId || inv.razorpayOrderId)],
            ['Invoice #', String(inv.invoiceNumber)],
            ['Plan', String(inv.planName)],
            [
              'Amount',
              inv.method === 'coins'
                ? `${Number(inv.coinsUsed ?? inv.amountInr ?? 0)} Coins`
                : formatInr(Number(inv.amountInr ?? 0)),
            ],
            ['Payment Method', formatMethod(String(inv.method || 'Razorpay'))],
            ['Payment Ref', String(inv.razorpayPaymentId || '—')],
            ['Auto-Renew', 'Off'],
            ['Date', formatDate(String(inv.createdAt))],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4">
              <span className="text-muted shrink-0">{k}</span>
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
