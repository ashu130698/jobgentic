/**
 * @repo/billing
 * =============
 * Stripe billing adapter contract. Implementation lands with the billing
 * module (Phase 4). Defining the interface now keeps the module boundary
 * explicit.
 */

export type Currency = 'usd' | 'eur' | 'gbp';

export interface CheckoutSessionRequest {
  userId: string;
  email: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
  customerId?: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSessionResult {
  checkoutSessionId: string;
  checkoutUrl: string;
}

export type BillingEventType =
  | 'checkout.session.completed'
  | 'customer.subscription.updated'
  | 'customer.subscription.deleted'
  | 'invoice.paid'
  | 'invoice.payment_failed';

export interface BillingProvider {
  readonly name: string;
  createCheckoutSession(request: CheckoutSessionRequest): Promise<CheckoutSessionResult>;
  /** Verifies an incoming webhook signature and returns the parsed event. */
  verifyWebhook(payload: string, signature: string, secret: string): Promise<{ id: string; type: BillingEventType; data: unknown }>;
}
