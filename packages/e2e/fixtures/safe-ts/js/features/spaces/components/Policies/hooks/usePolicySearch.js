import { useMemo } from "../../../../../stubs/react.js";
import Fuse from "../../../../../stubs/fuse.js.js";
import useChains from "../../../../../hooks/useChains.js";
import { useSafeNameResolver } from "../../../../../hooks/useAllAddressBooks.js";
import { getPolicyTokens } from "../utils/policyTokens.js";
import { getAllowlistRowRecipients } from "../utils/allowlistIslands.js";
import { isAllowlistPolicy, isSpendingLimitPolicy } from "../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
const getSpenders = (policy) => isSpendingLimitPolicy(policy) ? policy.data.spenders.map((spender) => spender.spender) : [];
const getProposers = (policy) => policy.type === "proposer" ? policy.data.proposers.map((proposer) => proposer.proposer) : [];
// A change's recipients include the ones it removes, which the panel still lists.
const getRecipients = (policy) => isAllowlistPolicy(policy) ? getAllowlistRowRecipients(policy.data) : [];
const getProposerLabels = (policy) => {
	if (policy.type !== "proposer") return [];
	return policy.data.proposers.flatMap((proposer) => proposer.delegatedBy.map((grant) => grant.label));
};
const getSearchableNames = (policy, resolveName) => {
	const { chainId } = policy.safe;
	return [
		resolveName(policy.safe.address, chainId),
		...getProposers(policy).map((proposer) => resolveName(proposer, chainId)),
		...getRecipients(policy).map((recipient) => resolveName(recipient, chainId)),
		...getProposerLabels(policy)
	];
};
const toSearchable = (policy, chainNames, resolveName) => ({
	policy,
	names: getSearchableNames(policy, resolveName).filter(Boolean).join(" "),
	spenderNames: getSpenders(policy).map((spender) => resolveName(spender, policy.safe.chainId)).filter(Boolean),
	safeAddress: policy.safe.address,
	parties: [
		...getSpenders(policy),
		...getProposers(policy),
		...getRecipients(policy)
	].join(" "),
	network: [chainNames.get(policy.safe.chainId), policy.safe.chainId].filter(Boolean).join(" "),
	tokens: getPolicyTokens(policy).map((token) => token.symbol).join(" ")
});
const usePolicySearch = (policies, query) => {
	const { configs } = useChains();
	const resolveName = useSafeNameResolver();
	const chainNames = useMemo(() => new Map(configs.map((chain) => [chain.chainId, chain.chainName])), [configs]);
	const searchable = useMemo(() => policies.map((policy) => toSearchable(policy, chainNames, resolveName)), [
		policies,
		chainNames,
		resolveName
	]);
	const fuse = useMemo(() => new Fuse(searchable, {
		keys: [
			{ name: "names" },
			{ name: "spenderNames" },
			{ name: "safeAddress" },
			{ name: "parties" },
			{ name: "network" },
			{ name: "tokens" }
		],
		threshold: .2,
		findAllMatches: true,
		ignoreLocation: true,
		includeMatches: true
	}), [searchable]);
	return useMemo(() => {
		if (!query) return {
			policies,
			matchedSpenderNames: new Map()
		};
		const results = fuse.search(query);
		const matchedSpenderNames = new Map();
		for (const { item, matches } of results) {
			const spenderName = matches?.find((match) => match.key === "spenderNames")?.value;
			if (spenderName) matchedSpenderNames.set(item.policy.id, spenderName);
		}
		return {
			policies: results.map((result) => result.item.policy),
			matchedSpenderNames
		};
	}, [
		fuse,
		query,
		policies
	]);
};
export default usePolicySearch;
