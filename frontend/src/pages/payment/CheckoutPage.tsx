import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CreditCard,
  Crown,
  Lock,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useCreatePaymentOrderMutation,
  useGetPaymentConfigQuery,
  useGetPlansQuery,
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

export default function CheckoutPage() {
  const { planId = 'monthly' } = useParams();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const { data: plansRes } = useGetPlansQuery();
  const { data: payConfig } = useGetPaymentConfigQuery();
  const [createOrder, { isLoading: creating }] = useCreatePaymentOrderMutation();
  const [verifyPayment] = useVerifyPaymentMutation();
  const [busy, setBusy] = useState(false);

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

  const handlePay = async () => {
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
        description: `${order.planName} (No Auto-Renew)`,
        order_id: order.razorpayOrderId,
        prefill: {
          name: user?.fullName,
          email: user?.email,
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
              navigate('/payment/pending', { state: verifyRes.data });
            } else {
              navigate('/payment/success', { state: verifyRes.data });
            }
          } catch (err) {
            navigate('/payment/failure', { state: { message: getErrorMessage(err) } });
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });

      rzp.on('payment.failed', () => {
        setBusy(false);
        navigate('/payment/failure', {
          state: { message: 'Payment was declined or cancelled.' },
        });
      });

      rzp.open();
    } catch (err) {
      setBusy(false);
      toast.error(getErrorMessage(err, 'Unable to start checkout'));
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-8 space-y-5">
      <h1 className="text-2xl font-extrabold text-white text-center">Complete Payment</h1>

      {/* Order Summary matching reference #2 */}
      <div className="glass-card-purple rounded-3xl p-5 flex items-center justify-between border border-amber-400/35">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300">
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-white">{planName}</p>
            <p className="text-xs text-muted">One-time payment • No auto-renewal</p>
          </div>
        </div>
        <p className="text-xl font-extrabold text-cyan">{formatInr(priceInr)}</p>
      </div>

      {payConfig && !payConfig.data.razorpayConfigured && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-4 text-xs text-amber-100 flex gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-300" />
          <div>
            <p className="font-bold">Razorpay Test Credentials Not Configured</p>
            <p className="mt-1 text-amber-200/90">
              Set <code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>, and{' '}
              <code>RAZORPAY_WEBHOOK_SECRET</code> in <code>backend/.env</code> to enable live
              Razorpay test-mode checkout.
            </p>
          </div>
        </div>
      )}

      {/* Payment methods list */}
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <p className="text-xs font-semibold text-muted uppercase tracking-wider">Pay Using</p>
        {[
          { icon: Smartphone, label: 'UPI (PhonePe, GPay, Paytm, BHIM)' },
          { icon: CreditCard, label: 'Credit / Debit Card (Visa, Mastercard, RuPay)' },
          { icon: Building2, label: 'Net Banking' },
          { icon: Wallet, label: 'Supported Wallets' },
        ].map((m) => (
          <div
            key={m.label}
            className="flex items-center gap-3 rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm text-white/90"
          >
            <m.icon className="w-5 h-5 text-cyan shrink-0" />
            <span>{m.label}</span>
          </div>
        ))}
      </div>

      <button
        onClick={handlePay}
        disabled={creating || busy}
        className="btn-blue-gradient w-full py-4 text-base rounded-full shadow-neon-blue"
      >
        <Lock className="w-4.5 h-4.5" />
        {creating || busy ? 'Opening Razorpay...' : `Pay ${formatInr(priceInr)} Securely`}
      </button>

      <div className="text-center text-xs text-muted flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-4 h-4 text-success" />
        Server-verified via Razorpay HMAC signature & webhook
      </div>

      <div className="text-center">
        <Link to="/pricing" className="text-xs text-muted hover:text-white underline">
          Change plan
        </Link>
      </div>
    </div>
  );
}
