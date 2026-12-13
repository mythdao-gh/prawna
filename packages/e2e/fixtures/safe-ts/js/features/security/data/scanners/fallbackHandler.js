import { identifyOfficialFallbackHandler } from "../../../../@safe-global/utils/services/contracts/deployments.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { getSeverityFromScore } from "../../public/constants.js";
import { TWAP_FALLBACK_HANDLER, TWAP_FALLBACK_HANDLER_NETWORKS } from "../../../swap/public/utils.js";
const identifyFallbackHandler = (address, chainId, chainSupportsRecipientAllowlist) => {
	const officialHandler = identifyOfficialFallbackHandler(address, chainId, chainSupportsRecipientAllowlist);
	if (officialHandler) return officialHandler;
	if (TWAP_FALLBACK_HANDLER_NETWORKS.includes(chainId) && sameAddress(address, TWAP_FALLBACK_HANDLER)) return "twap";
	return null;
};
const HANDLER_LABELS = {
	compatibility: "Official Safe fallback handler",
	extensible: "Official Safe extensible fallback handler",
	"token-callback": "Official Safe token callback handler",
	twap: "CoW Protocol TWAP handler"
};
export const fallbackHandlerScanner = {
	id: "fallback_handler",
	scan: async (ctx) => {
		const { fallbackHandler, chainId, chainSupportsRecipientAllowlist } = ctx;
		const now = new Date().toISOString();
		const hasHandler = fallbackHandler !== null && fallbackHandler.value !== ZERO_ADDRESS;
		if (!hasHandler) {
			const score = 100;
			return {
				status: "clear",
				severity: getSeverityFromScore(score),
				score,
				evidence: [{
					label: "Status",
					value: "No fallback handler set"
				}],
				remediation: "",
				lastChecked: now
			};
		}
		const handlerLabel = fallbackHandler.name ?? fallbackHandler.value;
		const match = identifyFallbackHandler(fallbackHandler.value, chainId, chainSupportsRecipientAllowlist);
		if (match) {
			const score = 100;
			return {
				status: "clear",
				severity: getSeverityFromScore(score),
				score,
				evidence: [{
					label: "Handler",
					value: handlerLabel
				}, {
					label: "Status",
					value: HANDLER_LABELS[match]
				}],
				remediation: "",
				lastChecked: now
			};
		}
		const score = 20;
		return {
			status: "issue",
			severity: getSeverityFromScore(score),
			score,
			evidence: [{
				label: "Handler",
				value: handlerLabel
			}, {
				label: "Status",
				value: "Unrecognized fallback handler"
			}],
			remediation: "The fallback handler is not a recognized Safe deployment. An untrusted handler can intercept calls to the Safe. Review it in Settings to ensure it is legitimate.",
			lastChecked: now
		};
	}
};
