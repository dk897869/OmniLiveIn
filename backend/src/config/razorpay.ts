import Razorpay from 'razorpay';
import { env, hasRazorpay } from './env.js';

let instance: Razorpay | null = null;

export function getRazorpayClient(): Razorpay | null {
  if (!hasRazorpay) return null;
  if (!instance) {
    instance = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }
  return instance;
}
