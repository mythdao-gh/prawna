import { formatUnits } from "../../../stubs/ethers.js";
import { ZERO_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
import { ERC20__factory } from "../../../stubs/@safe-global__utils__types.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { formatVisualAmount } from "../../../@safe-global/utils/utils/formatters.js";
import { isEmptyHexData } from "../../../@safe-global/utils/utils/hex.js";
import { decodeMultiSendData } from "../../../stubs/@safe-global__protocol-kit.js";
import { formatCurrencyMinimal } from "../../../@safe-global/utils/utils/formatNumber.js";
import { isMultiSendCalldata } from "../../../utils/transaction-calldata.js";
export const ERC20_INTERFACE = ERC20__factory.createInterface();
const TRANSFER_SELECTOR = ERC20_INTERFACE.getFunction("transfer").selector;
/** Outflow attributable to a single (possibly inner) tx call, denominated in the chosen gas token. */
export const getOutflowInGasToken = ({ to, value, data }, gasTokenAddress) => {
	if (!data || isEmptyHexData(data)) {
		return sameAddress(gasTokenAddress, ZERO_ADDRESS) ? BigInt(value) : 0n;
	}
	if (data.startsWith(TRANSFER_SELECTOR) && sameAddress(to, gasTokenAddress)) {
		try {
			return ERC20_INTERFACE.decodeFunctionData("transfer", data)[1];
		} catch {
			return 0n;
		}
	}
	// Native value attached to a contract call still leaves the Safe.
	if (sameAddress(gasTokenAddress, ZERO_ADDRESS) && value !== "0") {
		return BigInt(value);
	}
	return 0n;
};
/** Total outflow in the chosen gas token across a (possibly multiSend) safeTx. */
export const getSendInGasToken = (safeTx, gasTokenAddress) => {
	const { to, value, data } = safeTx.data;
	if (data && isMultiSendCalldata(data)) {
		try {
			return decodeMultiSendData(data).reduce((sum, inner) => sum + getOutflowInGasToken(inner, gasTokenAddress), 0n);
		} catch {
			return 0n;
		}
	}
	return getOutflowInGasToken({
		to,
		value,
		data
	}, gasTokenAddress);
};
export const computeTotalOutgoing = ({ safeTx, gasFeeBaseUnits, relayCostFiat, relayCostFiatCode, nativeSymbol, nativeDecimals, gasTokenAddress, gasSymbol, gasDecimals, balances }) => {
	const { to, value, data } = safeTx.data;
	const isEmptyData = !data || data === "0x";
	const gasIsNative = sameAddress(gasTokenAddress, ZERO_ADDRESS);
	// Nothing leaves the Safe but the fee (owner changes, contract calls, a no-op): the fee is the total.
	const feeOnly = () => ({
		primary: [],
		fees: {
			amount: formatVisualAmount(gasFeeBaseUnits, gasDecimals),
			currency: gasSymbol
		},
		fiatTotal: formatCurrencyMinimal(relayCostFiat, relayCostFiatCode)
	});
	// Native transfer. Single currency when gas is paid in native; two when not.
	if (value !== "0" && isEmptyData) {
		const sendWei = BigInt(value);
		const nativeToken = balances.items.find((b) => b.tokenInfo.type === "NATIVE_TOKEN");
		const sendFiat = nativeToken ? Number(formatUnits(sendWei, nativeDecimals)) * Number(nativeToken.fiatConversion) : 0;
		if (gasIsNative) {
			return {
				primary: [{
					amount: formatVisualAmount(sendWei + gasFeeBaseUnits, nativeDecimals),
					currency: nativeSymbol
				}],
				fiatTotal: formatCurrencyMinimal(sendFiat + relayCostFiat, relayCostFiatCode)
			};
		}
		return {
			primary: [{
				amount: formatVisualAmount(sendWei, nativeDecimals),
				currency: nativeSymbol
			}],
			fees: {
				amount: formatVisualAmount(gasFeeBaseUnits, gasDecimals),
				currency: gasSymbol
			},
			fiatTotal: formatCurrencyMinimal(sendFiat + relayCostFiat, relayCostFiatCode)
		};
	}
	// ERC-20 transfer.
	if (data?.startsWith(TRANSFER_SELECTOR)) {
		try {
			const decoded = ERC20_INTERFACE.decodeFunctionData("transfer", data);
			const transferValue = decoded[1];
			const token = balances.items.find((b) => sameAddress(b.tokenInfo.address, to));
			if (!token || token.tokenInfo.type !== "ERC20") return undefined;
			const sendAmount = formatVisualAmount(transferValue, token.tokenInfo.decimals);
			const sendFiat = Number(formatUnits(transferValue, token.tokenInfo.decimals)) * Number(token.fiatConversion);
			const sendIsGasToken = sameAddress(token.tokenInfo.address, gasTokenAddress);
			// Paying gas in the same token being sent — bundle amounts, single currency.
			if (sendIsGasToken) {
				return {
					primary: [{
						amount: formatVisualAmount(transferValue + gasFeeBaseUnits, token.tokenInfo.decimals),
						currency: token.tokenInfo.symbol
					}],
					fiatTotal: formatCurrencyMinimal(sendFiat + relayCostFiat, relayCostFiatCode)
				};
			}
			return {
				primary: [{
					amount: sendAmount,
					currency: token.tokenInfo.symbol
				}],
				fees: {
					amount: formatVisualAmount(gasFeeBaseUnits, gasDecimals),
					currency: gasSymbol
				},
				fiatTotal: formatCurrencyMinimal(sendFiat + relayCostFiat, relayCostFiatCode)
			};
		} catch {
			return undefined;
		}
	}
	if (data && isMultiSendCalldata(data)) {
		let inner;
		try {
			inner = decodeMultiSendData(data);
		} catch {
			return undefined;
		}
		const totals = new Map();
		const accrue = (addr, wei) => {
			if (wei === 0n) return;
			const key = addr.toLowerCase();
			const existing = totals.get(key);
			if (existing) {
				existing.wei += wei;
				return;
			}
			if (sameAddress(addr, ZERO_ADDRESS)) {
				const native = balances.items.find((b) => b.tokenInfo.type === "NATIVE_TOKEN");
				totals.set(key, {
					address: addr,
					wei,
					symbol: nativeSymbol,
					decimals: nativeDecimals,
					fiatPerUnit: native ? Number(native.fiatConversion) : 0
				});
				return;
			}
			const token = balances.items.find((b) => sameAddress(b.tokenInfo.address, addr));
			if (!token || token.tokenInfo.type !== "ERC20") return;
			totals.set(key, {
				address: addr,
				wei,
				symbol: token.tokenInfo.symbol,
				decimals: token.tokenInfo.decimals,
				fiatPerUnit: Number(token.fiatConversion)
			});
		};
		for (const tx of inner) {
			if (tx.value && tx.value !== "0") accrue(ZERO_ADDRESS, BigInt(tx.value));
			if (tx.data && tx.data.startsWith(TRANSFER_SELECTOR)) {
				try {
					const amount = ERC20_INTERFACE.decodeFunctionData("transfer", tx.data)[1];
					accrue(tx.to, amount);
				} catch {}
			}
		}
		if (totals.size === 0) return feeOnly();
		const sendsFiat = [...totals.values()].reduce((sum, t) => sum + Number(formatUnits(t.wei, t.decimals)) * t.fiatPerUnit, 0);
		const gasKey = gasTokenAddress.toLowerCase();
		const gasFolded = totals.has(gasKey);
		if (gasFolded) totals.get(gasKey).wei += gasFeeBaseUnits;
		return {
			primary: [...totals.values()].map((t) => ({
				amount: formatVisualAmount(t.wei, t.decimals),
				currency: t.symbol
			})),
			fees: gasFolded ? undefined : {
				amount: formatVisualAmount(gasFeeBaseUnits, gasDecimals),
				currency: gasSymbol
			},
			fiatTotal: formatCurrencyMinimal(sendsFiat + relayCostFiat, relayCostFiatCode)
		};
	}
	if (isEmptyData || value === "0") return feeOnly();
	return undefined;
};
