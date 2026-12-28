export type PlanSlug = 'free' | 'weekly' | 'monthly' | 'quarterly';

export interface PlanDefinition {
  slug: PlanSlug;
  name: string;
  description: string;
  priceInr: number;
  amountPaise: number;
  currency: 'INR';
  durationType: 'unlimited' | 'days' | 'calendar_months';
  durationValue: number;
  durationLabel: string;
  recommended: boolean;
  features: string[];
  allowsGenderFilter: boolean;
  isActive: boolean;
  sortOrder: number;
}

/**
 * Backend-controlled authoritative plan catalog.
 * Exact INR pricing:
 * - Free: ₹0 (Unlimited random chat)
 * - Weekly Premium: ₹200 / 7 days
 * - Monthly Premium: ₹600 / 1 calendar month
 * - Quarterly Premium: ₹1600 / 3 calendar months
 */
export const DEFAULT_PLANS: PlanDefinition[] = [
  {
    slug: 'free',
    name: 'Free',
    description: 'Unlimited random text and video chats with people worldwide.',
    priceInr: 0,
    amountPaise: 0,
    currency: 'INR',
    durationType: 'unlimited',
    durationValue: 0,
    durationLabel: 'Unlimited random chat',
    recommended: false,
    features: [
      'Unlimited random text chat',
      'Unlimited random video chat',
      '2 free gender-filter trial matches',
      'Report, block & safety controls',
    ],
    allowsGenderFilter: false,
    isActive: true,
    sortOrder: 0,
  },
  {
    slug: 'weekly',
    name: 'Weekly Premium',
    description: 'Unlock unlimited gender filters for 7 days.',
    priceInr: 200,
    amountPaise: 20000,
    currency: 'INR',
    durationType: 'days',
    durationValue: 7,
    durationLabel: '7 days',
    recommended: false,
    features: [
      'Unlimited Only Girls matching',
      'Unlimited Only Boys matching',
      'Gender-filtered text & video chat',
      'Unlimited random chat',
    ],
    allowsGenderFilter: true,
    isActive: true,
    sortOrder: 1,
  },
  {
    slug: 'monthly',
    name: 'Monthly Premium',
    description: 'Recommended plan with 1 calendar month of unlimited gender filters.',
    priceInr: 600,
    amountPaise: 60000,
    currency: 'INR',
    durationType: 'calendar_months',
    durationValue: 1,
    durationLabel: '1 calendar month',
    recommended: true,
    features: [
      'Unlimited Only Girls matching',
      'Unlimited Only Boys matching',
      'Gender-filtered text & video chat',
      'Unlimited random chat',
    ],
    allowsGenderFilter: true,
    isActive: true,
    sortOrder: 2,
  },
  {
    slug: 'quarterly',
    name: 'Quarterly Premium',
    description: '3 calendar months of uninterrupted gender-filtered matching.',
    priceInr: 1600,
    amountPaise: 160000,
    currency: 'INR',
    durationType: 'calendar_months',
    durationValue: 3,
    durationLabel: '3 calendar months',
    recommended: false,
    features: [
      'Unlimited Only Girls matching',
      'Unlimited Only Boys matching',
      'Gender-filtered text & video chat',
      'Unlimited random chat',
    ],
    allowsGenderFilter: true,
    isActive: true,
    sortOrder: 3,
  },
];

export function computeSubscriptionEndDate(
  startDate: Date,
  durationType: 'unlimited' | 'days' | 'calendar_months',
  durationValue: number
): Date {
  const result = new Date(startDate.getTime());
  if (durationType === 'days') {
    result.setUTCDate(result.getUTCDate() + durationValue);
    return result;
  }
  if (durationType === 'calendar_months') {
    const targetDay = result.getUTCDate();
    result.setUTCDate(1);
    result.setUTCMonth(result.getUTCMonth() + durationValue);
    const maxDayInMonth = new Date(
      Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
    ).getUTCDate();
    result.setUTCDate(Math.min(targetDay, maxDayInMonth));
    return result;
  }
  result.setUTCFullYear(result.getUTCFullYear() + 100);
  return result;
}
