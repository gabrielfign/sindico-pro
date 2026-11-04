import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2025-04-30.basil",
});

export const PLANS = {
  trial: {
    name: "Trial",
    maxUsers: 5,
    maxProperties: 10,
    hasAI: true,
    hasSupervision: true,
    durationDays: 7,
  },
  starter: {
    name: "Starter",
    priceId: process.env.STRIPE_PRICE_STARTER || "",
    maxUsers: 5,
    maxProperties: 10,
    hasAI: false,
    hasSupervision: false,
  },
  professional: {
    name: "Professional",
    priceId: process.env.STRIPE_PRICE_PROFESSIONAL || "",
    maxUsers: 15,
    maxProperties: 30,
    hasAI: true,
    hasSupervision: true,
  },
  enterprise: {
    name: "Enterprise",
    priceId: process.env.STRIPE_PRICE_ENTERPRISE_SEAT || "",
    maxUsers: Infinity,
    maxProperties: Infinity,
    hasAI: true,
    hasSupervision: true,
  },
} as const;

export type PlanKey = keyof typeof PLANS;

export function getPlanConfig(plan: string) {
  return PLANS[plan as PlanKey] || PLANS.trial;
}
