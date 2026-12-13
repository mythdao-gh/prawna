import { LockKeyholeOpen, UserRoundPen, Users, Wallet } from "../../../../../../../stubs/lucide-react.js";
/** One icon per policy type, used by the table rows and the detail panel. */
export const POLICY_ICONS = {
	"spending-limit": Wallet,
	recovery: LockKeyholeOpen,
	proposer: UserRoundPen,
	allowlist: Users
};
export const getPolicyIcon = (type) => POLICY_ICONS[type];
