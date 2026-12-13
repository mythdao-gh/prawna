import chains from "../../../../@safe-global/utils/config/chains.js";
import { useCurrentChain } from "../../../../hooks/useChains.js";
export const DAY_IN_SECONDS = 60 * 60 * 24;
const ExpirationPeriods = [
	{
		label: "2 days",
		value: `${DAY_IN_SECONDS * 2}`
	},
	{
		label: "7 days",
		value: `${DAY_IN_SECONDS * 7}`
	},
	{
		label: "14 days",
		value: `${DAY_IN_SECONDS * 14}`
	},
	{
		label: "28 days",
		value: `${DAY_IN_SECONDS * 28}`
	},
	{
		label: "56 days",
		value: `${DAY_IN_SECONDS * 56}`
	}
];
const TestPeriods = [
	{
		label: "1 minute",
		value: "60"
	},
	{
		label: "5 minutes",
		value: `${60 * 5}`
	},
	{
		label: "1 hour",
		value: `${60 * 60}`
	}
];
const DefaultRecoveryDelayPeriods = [{
	label: "Custom period",
	value: "0"
}, ...ExpirationPeriods];
const DefaultRecoveryExpirationPeriods = [{
	label: "Never",
	value: "0"
}, ...ExpirationPeriods];
const TestRecoveryDelayPeriods = [
	{
		label: "Custom period",
		value: "0"
	},
	...TestPeriods,
	...ExpirationPeriods
];
const TestRecoveryExpirationPeriods = [
	{
		label: "Never",
		value: "0"
	},
	...TestPeriods,
	...ExpirationPeriods
];
export function useRecoveryPeriods() {
	const chain = useCurrentChain();
	const isTestChain = chain && [chains.gor, chains.sep].includes(chain.chainId);
	// TODO: Remove constant before release
	if (isTestChain) {
		return {
			delay: TestRecoveryDelayPeriods,
			expiration: TestRecoveryExpirationPeriods
		};
	}
	return {
		delay: DefaultRecoveryDelayPeriods,
		expiration: DefaultRecoveryExpirationPeriods
	};
}
