import { GATEWAY_URL } from "../../../config/gateway.js";
import { Errors, logError } from "../../../services/exceptions/index.js";
const isGasTokensPage = (value) => typeof value === "object" && value !== null && Array.isArray(value.results) && value.results.every((token) => typeof token?.address === "string" && typeof token?.symbol === "string");
// The CGW returns every token in `results`, so `next` is not followed.
export const gasTokensEndpoints = (builder) => ({ getGasTokens: builder.query({ async queryFn({ chainId }) {
	const fail = (error) => {
		logError(Errors._660, error);
		return { error: error instanceof Error ? error : new Error(String(error)) };
	};
	try {
		const response = await fetch(`${GATEWAY_URL}/v1/chains/${chainId}/fees/gas-tokens`);
		if (!response.ok) {
			return fail(new Error(`Gas tokens request failed with status ${response.status}`));
		}
		const body = await response.json();
		if (!isGasTokensPage(body)) {
			return fail(new Error("Gas tokens response did not match the expected shape"));
		}
		return { data: body.results };
	} catch (error) {
		return fail(error);
	}
} }) });
