import { stableCoinAddresses } from "./data/stablecoins.js";
import { EURCV_ADDRESS } from "../../../config/eurcv.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
const FEE_PERCENTAGE_BPS = {
	REGULAR: {
		TIER_1: 35,
		TIER_2: 35,
		TIER_3: 20,
		TIER_4: 10
	},
	STABLE: {
		TIER_1: 10,
		TIER_2: 10,
		TIER_3: 7,
		TIER_4: 5
	},
	V2_REGULAR: {
		TIER_1: 70,
		TIER_2: 35,
		TIER_3: 20,
		TIER_4: 10
	},
	V2_STABLE: {
		TIER_1: 15,
		TIER_2: 10,
		TIER_3: 7,
		TIER_4: 5
	}
};
const FEE_TIERS = {
	TIER_1: 5e4,
	TIER_2: 1e5,
	TIER_3: 1e6
};
const getLowerCaseStableCoinAddresses = () => {
	const lowerCaseStableCoinAddresses = Object.keys(stableCoinAddresses).reduce((result, key) => {
		result[key.toLowerCase()] = stableCoinAddresses[key];
		return result;
	}, {});
	return lowerCaseStableCoinAddresses;
};
/**
* Function to calculate the fee % in bps to apply for a trade.
* The fee % should be applied based on the fiat value of the buy or sell token.
*
* @param orderParams
* @param chainId
*/
export const calculateFeePercentageInBps = (orderParams, nativeCowSwapFeeV2Enabled = false, isEurcvBoostEnabled = false) => {
	const { sellToken, buyToken, buyTokenFiatAmount, sellTokenFiatAmount, orderKind } = orderParams;
	// Zero fee when buying EURCV with EURCV_BOOST feature enabled
	if (isEurcvBoostEnabled && sameAddress(buyToken?.address, EURCV_ADDRESS)) {
		return 0;
	}
	const stableCoins = getLowerCaseStableCoinAddresses();
	const sellAddress = sellToken?.address?.toLowerCase();
	const buyAddress = buyToken?.address?.toLowerCase();
	const isStableCoin = !!sellAddress && !!buyAddress && !!stableCoins[sellAddress] && !!stableCoins[buyAddress];
	const fiatAmount = Number(orderKind == "sell" ? sellTokenFiatAmount : buyTokenFiatAmount) || 0;
	const regularFees = nativeCowSwapFeeV2Enabled ? FEE_PERCENTAGE_BPS.V2_REGULAR : FEE_PERCENTAGE_BPS.REGULAR;
	const stableFees = nativeCowSwapFeeV2Enabled ? FEE_PERCENTAGE_BPS.V2_STABLE : FEE_PERCENTAGE_BPS.STABLE;
	if (fiatAmount < FEE_TIERS.TIER_1) {
		return isStableCoin ? stableFees.TIER_1 : regularFees.TIER_1;
	}
	if (fiatAmount < FEE_TIERS.TIER_2) {
		return isStableCoin ? stableFees.TIER_2 : regularFees.TIER_2;
	}
	if (fiatAmount < FEE_TIERS.TIER_3) {
		return isStableCoin ? stableFees.TIER_3 : regularFees.TIER_3;
	}
	return isStableCoin ? stableFees.TIER_4 : regularFees.TIER_4;
};
