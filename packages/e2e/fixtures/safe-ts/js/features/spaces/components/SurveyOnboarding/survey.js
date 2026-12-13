import { ArrowLeftRight, BarChart3, FileCode, HelpCircle, Send, Shield, Sparkles } from "../../../../stubs/lucide-react.js";
// Backend-issued icon keys → lucide icons. Unknown keys fall back to a
// placeholder so the card never renders iconless.
const ICON_MAP = {
	terminal: FileCode,
	gift: Sparkles,
	cash: Send,
	sprout: BarChart3,
	swap: ArrowLeftRight,
	bank: Shield
};
const FALLBACK_ICON = HelpCircle;
export const surveyIcon = (key) => key ? ICON_MAP[key] ?? FALLBACK_ICON : undefined;
export const ONBOARDING_SURVEY_SLUG = "onboarding";
/** A 404 means no active survey (an admin turned it off), not a failure. */
export const isSurveyNotFound = (error) => error !== undefined && "status" in error && error.status === 404;
