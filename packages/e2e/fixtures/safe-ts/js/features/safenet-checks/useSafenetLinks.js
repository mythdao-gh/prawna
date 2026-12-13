import { useChain } from "../../hooks/useChains.js";
import { getExplorerLink } from "../../@safe-global/utils/utils/gateway.js";
import { CheckStatus, verdictAttestation } from "../../@safe-global/utils/features/safenet-checks/index.js";
import { getSafenetExplorerUrl } from "./statusPresentation.js";
export const useSafenetLinks = (publicStatus, snapshot, chainId, safeTxHash) => {
	// The Safenet chain (where the attestation landed), not the Safe's.
	const safenetChain = useChain(snapshot?.chainId ?? "");
	const explorerHref = getSafenetExplorerUrl(chainId, safeTxHash);
	// A session-pinned BENIGN can outlive the read that carried its attestation; only a present one is proof.
	const attested = publicStatus === CheckStatus.BENIGN && snapshot ? verdictAttestation(snapshot) : undefined;
	if (!attested) return {
		attestationHref: null,
		explorerHref
	};
	const txLink = safenetChain ? getExplorerLink(attested.transactionHash, safenetChain.blockExplorerUriTemplate) : null;
	return {
		attestationHref: txLink?.href ?? null,
		explorerHref
	};
};
