import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Coins,
  CreditCard,
  Crown,
  Lock,
  QrCode,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useCreatePaymentIntentMutation,
  useCreatePaymentOrderMutation,
  useGetCoinSummaryQuery,
  useGetPaymentConfigQuery,
  useGetPlansQuery,
  useMarkPaymentFailedMutation,
  useRedeemSubscriptionWithCoinsMutation,
  useVerifyPaymentMutation,
} from '../../redux/api';
import { useAppSelector } from '../../redux/store';
import { formatInr, getErrorMessage } from '../../utils/format';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: unknown) => void) => void;
    };
  }
}

function loadRazorpaySdk(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

type PayTab = 'upi_qr' | 'debit_card' | 'coins';

export default function CheckoutPage() {
  const { planId = 'monthly' } = useParams();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const { data: plansRes } = useGetPlansQuery();
  const { data: payConfig } = useGetPaymentConfigQuery();
  const { data: coinData } = useGetCoinSummaryQuery();

  const [createOrder, { isLoading: creatingRzp }] = useCreatePaymentOrderMutation();
  const [createIntent, { isLoading: creatingIntent }] = useCreatePaymentIntentMutation();
  const [markFailed] = useMarkPaymentFailedMutation();
  const [verifyPayment] = useVerifyPaymentMutation();
  const [redeemWithCoins, { isLoading: redeemingCoins }] = useRedeemSubscriptionWithCoinsMutation();

  const [tab, setTab] = useState<PayTab>('upi_qr');
  const [busy, setBusy] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<{
    id: string;
    orderId: string;
    invoiceNumber: string;
    upiUri: string;
    amountInr: number;
  } | null>(null);

  const planSlug = (
    ['weekly', 'monthly', 'quarterly'].includes(planId) ? planId : 'monthly'
  ) as 'weekly' | 'monthly' | 'quarterly';

  const plan = plansRes?.data.plans.find((p) => p.slug === planSlug);
  const priceInr =
    plan?.priceInr ?? (planSlug === 'weekly' ? 200 : planSlug === 'quarterly' ? 1600 : 600);
  const planName =
    plan?.name ??
    (planSlug === 'weekly'
      ? 'Weekly Premium'
      : planSlug === 'quarterly'
        ? 'Quarterly Premium'
        : 'Monthly Premium');

  const coinBalance = coinData?.data.coinBalance ?? user?.coinBalance ?? 0;
  const enoughCoins = coinBalance >= priceInr;
  const rzpReady = Boolean(payConfig?.data.razorpayConfigured);

  const handleRazorpay = async (preferredMethod: 'upi' | 'card') => {
    setBusy(true);
    try {
      const sdkLoaded = await loadRazorpaySdk();
      if (!sdkLoaded) {
        toast.error('Failed to load Razorpay Checkout SDK.');
        setBusy(false);
        return;
      }

      const idempotencyKey = `chk_${user?.id ?? 'u'}_${planSlug}_${Date.now()}`;
      const orderRes = await createOrder({ planSlug, idempotencyKey }).unwrap();
      const order = orderRes.data;

      const rzp = new window.Razorpay!({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'OmniLiveIn',
        description: `${order.planName} (${order.orderId})`,
        order_id: order.razorpayOrderId,
        prefill: { name: user?.fullName, email: user?.email },
        config: {
          display: {
            blocks: {
              preferred: {
                name: preferredMethod === 'upi' ? 'Pay via UPI QR' : 'Pay via Debit Card',
                instruments: [{ method: preferredMethod }],
              },
            },
            sequence: ['block.preferred'],
            preferences: { show_default_blocks: true },
          },
        },
        theme: { color: '#7C3AED' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          navigate('/payment/processing');
          try {
            const verifyRes = await verifyPayment(response).unwrap();
            if (verifyRes.data.status === 'pending') {
              navigate('/payment/pending', { state: { ...verifyRes.data, orderId: order.orderId } });
            } else {
              navigate('/payment/success', { state: { ...verifyRes.data, orderId: order.orderId } });
            }
          } catch (err) {
            navigate('/payment/failure', {
              state: { message: getErrorMessage(err), orderId: order.orderId },
            });
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });

      rzp.on('payment.failed', () => {
        setBusy(false);
        navigate('/payment/failure', {
          state: { message: 'Payment was declined or cancelled.', orderId: order.orderId },
        });
      });

      rzp.open();
    } catch (err) {
      setBusy(false);
      toast.error(getErrorMessage(err, 'Unable to start Razorpay checkout'));
    }
  };

  const handleGenerateOrderQr = async (method: 'upi_qr' | 'debit_card') => {
    try {
      const res = await createIntent({ planSlug, method }).unwrap();
      setPendingOrder(res.data);
      toast.success(`Order ${res.data.orderId} created`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCancelPending = async () => {
    if (!pendingOrder) return;
    try {
      await markFailed({
        orderId: pendingOrder.orderId,
        reason: 'Payment cancelled by user before confirmation',
      }).unwrap();
      navigate('/payment/failure', {
        state: {
          orderId: pendingOrder.orderId,
          message: 'Payment was cancelled. No subscription was activated.',
        },
      });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCoinPurchase = async () => {
    try {
      const res = await redeemWithCoins({ planSlug }).unwrap();
      navigate('/payment/success', {
        state: {
          orderId: res.data.order.orderId,
          payment: {
            id: res.data.order.id,
            orderId: res.data.order.orderId,
            invoiceNumber: res.data.order.invoiceNumber,
            planName: res.data.order.planName,
            amountInr: res.data.order.amountInr,
            coinsUsed: res.data.order.coinsUsed,
            method: 'coins',
          },
          subscription: res.data.subscription,
        },
      });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-lg mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-5">
      <div className="text-center">
        <h1 className="text-2xl font-extrabold text-white">Complete Payment</h1>
        <p className="text-xs text-muted mt-1">
          Choose UPI QR Code, Debit Card, or pay directly with OmniLiveIn Coins
        </p>
      </div>

      {/* Order Summary */}
      <div className="glass-card-purple rounded-3xl p-5 flex items-center justify-between border border-amber-400/35">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-white">{planName}</p>
            <p className="text-xs text-muted">One-time • No auto-renewal</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xl font-extrabold text-cyan">{formatInr(priceInr)}</p>
          <p className="text-[11px] text-amber-300 font-semibold">{priceInr} coins</p>
        </div>
      </div>

      {/* Payment Method Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-surface/90 border border-white/10">
        {[
          { id: 'upi_qr' as const, label: 'UPI QR', icon: QrCode },
          { id: 'debit_card' as const, label: 'Debit Card', icon: CreditCard },
          { id: 'coins' as const, label: 'Coins', icon: Coins },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPendingOrder(null);
            }}
            className={`py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === t.id
                ? 'bg-blue-gradient text-white shadow-neon-blue'
                : 'text-muted hover:text-white'
            }`}
          >
            <t.icon className="w-4 h-4 shrink-0" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: UPI QR CODE */}
      {tab === 'upi_qr' && (
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          {!rzpReady && (
            <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-3.5 text-xs text-amber-100 flex gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300 mt-0.5" />
              <span>
                Razorpay server keys are pending configuration. You can still generate a tracked{' '}
                <strong>Pending Order ID</strong> + UPI QR below; subscription activates only after
                verified payment confirmation.
              </span>
            </div>
          )}

          {pendingOrder ? (
            <div className="text-center space-y-4">
              <div className="inline-block p-4 rounded-2xl bg-white shadow-lg">
                <QRCodeSVG value={pendingOrder.upiUri} size={184} level="M" />
              </div>
              <div>
                <p className="text-xs text-muted">Order ID</p>
                <p className="font-mono font-extrabold text-cyan text-base">
                  {pendingOrder.orderId}
                </p>
                <p className="text-xs text-muted mt-1">
                  Scan using PhonePe, GPay, Paytm, or BHIM • Amount: {formatInr(pendingOrder.amountInr)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() =>
                    navigate('/payment/pending', {
                      state: {
                        orderId: pendingOrder.orderId,
                        invoiceNumber: pendingOrder.invoiceNumber,
                      },
                    })
                  }
                  className="btn-blue-gradient py-2.5 text-xs"
                >
                  Track Pending Order
                </button>
                <button
                  onClick={handleCancelPending}
                  className="btn-glass py-2.5 text-xs text-red-300 border-danger/35"
                >
                  <XCircle className="w-4 h-4" /> Cancel Order
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() =>
                rzpReady ? void handleRazorpay('upi') : void handleGenerateOrderQr('upi_qr')
              }
              disabled={creatingRzp || busy || creatingIntent}
              className="btn-blue-gradient w-full py-3.5 rounded-full"
            >
              <QrCode className="w-4.5 h-4.5" />
              {rzpReady
                ? `Pay ${formatInr(priceInr)} via Razorpay UPI QR`
                : `Generate UPI QR & Order ID (${formatInr(priceInr)})`}
            </button>
          )}
        </div>
      )}

      {/* TAB 2: DEBIT CARD */}
      {tab === 'debit_card' && (
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-xs text-muted space-y-1">
            <p className="font-bold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-cyan" /> Visa, Mastercard &amp; RuPay Debit Cards
            </p>
            <p>
              Card details are handled securely inside Razorpay Checkout (PCI-DSS compliant) — never
              stored on OmniLiveIn servers.
            </p>
          </div>
          {!rzpReady ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-3.5 text-xs text-amber-100">
                Set <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> on the backend
                to accept live/test Debit Card payments.
              </div>
              <button
                onClick={async () => {
                  const res = await createIntent({ planSlug, method: 'debit_card' }).unwrap();
                  navigate('/payment/pending', {
                    state: { orderId: res.data.orderId, invoiceNumber: res.data.invoiceNumber },
                  });
                }}
                disabled={creatingIntent}
                className="btn-glass w-full py-3 text-xs"
              >
                Create Tracked Pending Card Order ID
              </button>
            </div>
          ) : (
            <button
              onClick={() => void handleRazorpay('card')}
              disabled={creatingRzp || busy}
              className="btn-blue-gradient w-full py-3.5 rounded-full"
            >
              <Lock className="w-4 h-4" />
              {creatingRzp || busy ? 'Opening Razorpay...' : `Pay ${formatInr(priceInr)} via Debit Card`}
            </button>
          )}
        </div>
      )}

      {/* TAB 3: PAY WITH COINS (100% REAL & INSTANT) */}
      {tab === 'coins' && (
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted">Your Coin Balance</span>
            <span className="font-extrabold text-amber-300 flex items-center gap-1.5">
              <Coins className="w-4 h-4" /> {coinBalance.toLocaleString()} coins
            </span>
          </div>
          <div className="flex items-center justify-between text-sm border-t border-white/10 pt-3">
            <span className="text-muted">Plan Cost</span>
            <span className="font-extrabold text-white">{priceInr.toLocaleString()} coins</span>
          </div>
          {enoughCoins ? (
            <button
              onClick={handleCoinPurchase}
              disabled={redeemingCoins}
              className="btn-primary-gradient w-full py-3.5 rounded-full"
            >
              <Coins className="w-4.5 h-4.5" />
              {redeemingCoins ? 'Activating Plan...' : `Buy ${planName} for ${priceInr} Coins`}
            </button>
          ) : (
            <div className="space-y-3 text-center">
              <p className="text-xs text-amber-200">
                You need <strong>{priceInr - coinBalance} more coins</strong> for this plan.
              </p>
              <Link to="/rewards" className="btn-primary-gradient w-full py-3">
                Earn Coins (Check-In, Referrals &amp; Tasks)
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="text-center text-xs text-muted flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-4 h-4 text-success" />
        Every order generates a unique Order ID &amp; printable invoice
      </div>

      <div className="flex justify-center gap-4 text-xs">
        <Link to="/pricing" className="text-muted hover:text-white underline">
          Change plan
        </Link>
        <Link to="/payments/history" className="text-cyan hover:underline">
          Order History
        </Link>
      </div>
    </div>
  );
}
