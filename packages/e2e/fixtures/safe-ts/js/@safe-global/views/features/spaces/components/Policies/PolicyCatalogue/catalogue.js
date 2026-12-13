import { MessageSquarePlus, ShieldCheck, UserRoundPen, WalletCards } from "../../../../../../../stubs/lucide-react.js";
export const POLICY_CATALOGUE = [
	{
		id: "recipient-allowlist",
		title: "Recipient allowlist",
		description: "Only let funds go to addresses you approve.",
		Icon: ShieldCheck,
		action: "Set policy"
	},
	{
		id: "spending-limit",
		title: "Spending limit",
		description: "Let spenders access assets without collecting signatures.",
		Icon: WalletCards,
		action: "Set policy"
	},
	{
		id: "proposer",
		title: "Proposer role",
		description: "Let teammates without signing rights propose transactions.",
		Icon: UserRoundPen,
		action: "Set policy"
	},
	{
		id: "suggestion",
		title: "Something missing?",
		description: "Tell us which rules would help you manage your Safe accounts.",
		Icon: MessageSquarePlus,
		action: "Give feedback"
	}
];
