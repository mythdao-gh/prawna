import { CircleAlert, ShieldAlert, ShieldCheck, TriangleAlert } from "../../../../../../stubs/lucide-react.js";
/** Copy for the parts of the design that have no data source yet */
export const NOT_AVAILABLE = "Not available yet";
export const TONE_CLASSES = {
	muted: "text-muted-foreground",
	success: "text-success-strong",
	warning: "text-warning-strong",
	destructive: "text-destructive"
};
export const SEVERITY_STYLES = {
	critical: {
		icon: ShieldAlert,
		tone: "text-destructive"
	},
	warning: {
		icon: TriangleAlert,
		tone: "text-warning-strong"
	},
	info: {
		icon: CircleAlert,
		tone: "text-muted-foreground"
	},
	ok: {
		icon: ShieldCheck,
		tone: "text-success-strong"
	}
};
/** A long hex value cut to fit a row; the JSON tab has it whole */
export const truncateHex = (value, max = 140) => value.length > max + 2 ? `${value.slice(0, max)}…` : value;
