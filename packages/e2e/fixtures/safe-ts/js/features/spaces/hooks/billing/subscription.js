import { getPlanDescriptions, getSeatsFromMetadata } from "./paymentLinks.js";
// Mirrors the CGW's ACTIVE_SUBSCRIPTION_STATUSES: the statuses that occupy a Workspace's single subscription slot.
const ACTIVE_STATUSES = new Set(["active", "trialing"]);
const PAYMENT_FAILED_STATUSES = new Set(["past_due", "unpaid"]);
const CANCELED_STATUSES = new Set([
	"canceled",
	"incomplete_expired",
	"paused"
]);
/** From this many days before your free access ends the UI turns to warnings and reminders. */
export const TRIAL_ENDING_SOON_DAYS = 7;
export const trialLabel = (daysLeft, countdownDays = TRIAL_ENDING_SOON_DAYS) => {
	if (daysLeft == null || daysLeft > countdownDays) return "Free access";
	return `Free access · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;
};
export const DAY_MS = 24 * 60 * 60 * 1e3;
/** The subscription holding the Workspace's slot, else the most relevant non-canceled one (e.g. past_due). */
export const selectCurrentSubscription = (subscriptions) => subscriptions?.find((sub) => ACTIVE_STATUSES.has(sub.status)) ?? subscriptions?.find((sub) => !CANCELED_STATUSES.has(sub.status));
/** A subscription that grants Safe Pro right now: paid, or on its free access. */
export const isLivePlanStatus = (status) => status === "active" || status === "trialing";
/** Mirrors the CGW's UPDATABLE_SUBSCRIPTION_STATUSES, which are the live ones too. */
export const isPlanChangeable = isLivePlanStatus;
export const isSpaceDeletionBlocked = (status) => status !== "none" && status !== "canceled";
/** The tracking plan's plan states: a trial is free access, anything not live is locked. */
export const toPlanStatus = (status) => status === "trialing" ? "free_access" : status === "active" || status === "none" ? status : "locked";
export const getPlanStatus = (subscription) => {
	if (!subscription) return "none";
	if (subscription.status === "trialing") return "trialing";
	if (subscription.status === "active") return "active";
	if (PAYMENT_FAILED_STATUSES.has(subscription.status)) return "payment_failed";
	if (CANCELED_STATUSES.has(subscription.status)) return "canceled";
	return "pending";
};
/** Whole days until the period ends, never negative; null without a known end. */
export const getDaysLeft = (periodEndsAt, now = Date.now()) => {
	if (!periodEndsAt) return null;
	const end = Date.parse(periodEndsAt);
	if (Number.isNaN(end)) return null;
	return Math.max(Math.ceil((end - now) / DAY_MS), 0);
};
/** The most recently created subscription, live or not: its end date explains a lapsed Workspace. */
export const selectLatestSubscription = (subscriptions) => subscriptions?.reduce((latest, candidate) => !latest || candidate.createdAt > latest.createdAt ? candidate : latest, undefined);
/** When a subscription stopped covering the Workspace, in ms (Stripe reports seconds). */
export const getSubscriptionEndedAt = (subscription) => {
	const seconds = subscription?.cancelledAt ?? subscription?.currentPeriodEnd ?? null;
	return seconds == null ? null : seconds * 1e3;
};
/** The plan's display name: the CGW puts it on the plan or, for Stripe-tagged subscriptions, in `metadata.planName`. */
export const getSubscriptionPlanName = (subscription) => {
	if (!subscription) return null;
	const metadata = subscription.metadata ?? {};
	const fromMetadata = metadata.planName;
	return subscription.plan.name ?? (typeof fromMetadata === "string" && fromMetadata ? fromMetadata : null);
};
/** When the current billing period (or trial) ends, as an ISO date; Stripe reports seconds. */
export const getSubscriptionPeriodEnd = (subscription) => subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd * 1e3).toISOString() : null;
/** The plan's selling points: from the plan itself, else from the Stripe metadata the CGW forwards. */
export const getSubscriptionFeatures = (subscription) => subscription.plan.features.length > 0 ? subscription.plan.features : getPlanDescriptions(subscription.metadata ?? {});
/** Right as soon as a plan change applies, while the entitlements still wait for the billing webhook. */
export const getSubscriptionSeats = (subscription) => getSeatsFromMetadata(subscription.metadata ?? {});
