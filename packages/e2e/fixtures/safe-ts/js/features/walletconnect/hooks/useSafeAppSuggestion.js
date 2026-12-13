import { useCallback, useMemo, useState } from "../../../stubs/react.js";
import { differenceInDays } from "../../../stubs/date-fns.js";
import { FEATURES } from "../../../@safe-global/utils/utils/chains.js";
import useChains, { useHasFeature } from "../../../hooks/useChains.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import useLocalStorage from "../../../services/local-storage/useLocalStorage.js";
import { useSanctionedAddress } from "../../../hooks/useSanctionedAddress.js";
import useIsCounterfactualSafe from "../../counterfactual/public/hooks/useIsCounterfactualSafe.js";
import { getProposalRisk, needsConnectionForm } from "../services/proposalRisk.js";
import { useMatchingSafeApp } from "./useMatchingSafeApp.js";
const REMEMBERED_CHOICES_KEY = "wcSafeAppSuggestionChoices";
export const REMEMBER_CHOICE_DAYS = 30;
// An entry without savedAt was stored by an earlier build and counts as no choice
const getActiveChoice = (entry) => entry?.savedAt !== undefined && differenceInDays(Date.now(), entry.savedAt) < REMEMBER_CHOICE_DAYS ? entry.choice : undefined;
const statusForChoice = (choice) => {
	if (choice === "safeApp") return "redirect";
	if (choice === "walletConnect") return "none";
	return "shown";
};
export const useSafeAppSuggestion = (proposal) => {
	// Undefined until the chain config loads; counting that as off keeps the form from flashing behind the suggestion
	const isEnabled = useHasFeature(FEATURES.WC_SAFE_APP_SUGGESTION) ?? false;
	const activeProposal = isEnabled ? proposal : null;
	const origin = activeProposal?.verifyContext.verified.origin;
	const { safeApp, isLoading } = useMatchingSafeApp(origin);
	const [rememberedChoices, setRememberedChoices] = useLocalStorage(REMEMBERED_CHOICES_KEY);
	const { configs } = useChains();
	const { safe, safeLoaded } = useSafeInfo();
	const isCounterfactualSafe = useIsCounterfactualSafe();
	const risk = useMemo(() => activeProposal ? getProposalRisk(activeProposal, configs, safe.chainId) : undefined, [
		activeProposal,
		configs,
		safe.chainId
	]);
	const sanctionedAddress = useSanctionedAddress(risk?.isSafePass ?? false);
	const [optedOutId, setOptedOutId] = useState();
	const proposalId = activeProposal?.id;
	const remember = proposalId !== undefined && optedOutId !== proposalId;
	const setRemember = useCallback((value) => setOptedOutId(value ? undefined : proposalId), [proposalId]);
	const rememberChoice = useCallback((choiceOrigin, choice) => setRememberedChoices((prev) => ({
		...prev,
		[choiceOrigin]: {
			choice,
			savedAt: Date.now()
		}
	})), [setRememberedChoices]);
	const getStatus = () => {
		if (!risk || !origin) return "off";
		if (isLoading) return "loading";
		const canSkipForm = safeLoaded && !isCounterfactualSafe && !needsConnectionForm(risk, sanctionedAddress);
		return safeApp && canSkipForm ? statusForChoice(getActiveChoice(rememberedChoices?.[origin])) : "none";
	};
	const status = getStatus();
	return useMemo(() => ({
		status,
		safeApp,
		isShown: status === "shown" && Boolean(safeApp),
		blocksAutoApprove: status === "loading" || status === "shown" || status === "redirect",
		remember,
		setRemember,
		rememberChoice
	}), [
		status,
		safeApp,
		remember,
		setRemember,
		rememberChoice
	]);
};
