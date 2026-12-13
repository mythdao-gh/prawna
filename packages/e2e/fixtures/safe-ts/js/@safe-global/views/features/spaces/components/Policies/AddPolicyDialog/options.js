import { LockKeyholeOpen, MessageSquarePlus, ShieldCheck, UserRoundPen, WalletCards } from "../../../../../../../stubs/lucide-react.js";
export const ADD_POLICY_OPTIONS = [
	{
		id: "spending-limit",
		title: "Spending limit",
		description: "Let spenders access assets without collecting signatures.",
		Icon: WalletCards
	},
	{
		id: "proposer",
		title: "Proposer role",
		description: "Let teammates without signing rights propose transactions.",
		Icon: UserRoundPen
	},
	{
		id: "suggestion",
		title: "Suggest the next policy",
		description: "Tell us which rules would help you manage your Safe Accounts.",
		Icon: MessageSquarePlus
	}
];
export const RECOVERY_POLICY_OPTION = {
	id: "recovery",
	title: "Account recovery",
	description: "Let recoverers restore access to your Safe Account.",
	Icon: LockKeyholeOpen
};
export const RECIPIENT_ALLOWLIST_POLICY_OPTION = {
	id: "recipient-allowlist",
	title: "Recipient allowlist",
	description: "Only let funds go to addresses you approve.",
	Icon: ShieldCheck
};
