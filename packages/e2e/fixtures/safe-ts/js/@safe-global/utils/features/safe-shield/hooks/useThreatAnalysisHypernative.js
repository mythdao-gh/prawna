import { useMemo } from "../../../../../stubs/react.js";
import { skipToken } from "../../../../../stubs/@reduxjs__toolkit__query.js";
import { StatusGroup } from "../types/index.js";
import { isSafeTransaction } from "../../../utils/safeTransaction.js";
import { mapHypernativeResponse } from "../utils/mapHypernativeResponse.js";
import { hypernativeApi } from "../../../../store/hypernative/hypernativeApi.js";
import { ErrorType, getErrorInfo } from "../utils/errors.js";
import { buildHypernativeRequestData } from "../utils/buildHypernativeRequestData.js";
import { useParsedOrigin } from "./useParsedOrigin.js";
import { isHypernativeAssessmentFailedResponse } from "../../../../store/hypernative/hypernativeApi.dto.js";
import useDebounce from "../../../hooks/useDebounce.js";
import { useThreatAnalysisHypernativeMessage } from "./useThreatAnalysisHypernativeMessage.js";
/**
* Hook for fetching threat analysis data from Hypernative API
* Makes a direct API call to Hypernative's assessment endpoint
* Requires an OAuth bearer token for authentication
*
* @param safeAddress - The Safe contract address
* @param chainId - The chain ID where the Safe is deployed
* @param data - SafeTransaction or EIP-712 typed data to analyze for security threats
* @param walletAddress - Address of the transaction signer/wallet
* @param origin - Optional origin identifier for the request (used to extract URL)
* @param safeVersion - Version of the Safe contract
* @param authToken - Optional OAuth bearer token from Hypernative authentication
* @param skip - Skip the analysis (useful when Hypernative Guard is not installed)
* @returns AsyncResult containing threat analysis results with loading and error states
*/
export function useThreatAnalysisHypernative({ safeAddress, chainId, data: dataProp, walletAddress, origin: originProp, safeVersion, authToken, messageHash, skip = false }) {
	const isMessageAnalysis = !isSafeTransaction(dataProp) && !!messageHash && !!dataProp;
	const data = useDebounce(dataProp, 300);
	// Parse origin if it's a JSON string containing url
	const origin = useParsedOrigin(originProp);
	// Build Hypernative request payload
	const hypernativeRequest = useMemo(() => {
		if (skip || isMessageAnalysis || !isSafeTransaction(data) || !safeVersion) {
			return undefined;
		}
		return buildHypernativeRequestData({
			safeAddress,
			chainId,
			txData: data.data,
			walletAddress,
			safeVersion,
			origin
		});
	}, [
		data,
		safeAddress,
		chainId,
		walletAddress,
		origin,
		safeVersion,
		skip,
		isMessageAnalysis
	]);
	const { currentData: hypernativeData, error, isFetching } = hypernativeApi.useAssessTransactionQuery(hypernativeRequest && authToken ? {
		...hypernativeRequest,
		authToken
	} : skipToken);
	const fetchError = useMemo(() => {
		const errorMessage = isHypernativeAssessmentFailedResponse(error) ? error.error : "Failed to fetch Hypernative threat analysis";
		return error ? new Error(errorMessage) : undefined;
	}, [error]);
	const threatAnalysisResult = useMemo(() => {
		if (fetchError) {
			return { [StatusGroup.COMMON]: [getErrorInfo(ErrorType.THREAT)] };
		}
		if (!hypernativeData) {
			return undefined;
		}
		return mapHypernativeResponse(hypernativeData, safeAddress);
	}, [
		hypernativeData,
		fetchError,
		safeAddress
	]);
	// Use message-specific assessment for EIP-712 typed messages
	const messageAnalysisResult = useThreatAnalysisHypernativeMessage({
		safeAddress,
		chainId,
		messageHash: messageHash ?? "0x",
		typedData: isMessageAnalysis ? dataProp : undefined,
		origin: originProp,
		authToken,
		skip: skip || !isMessageAnalysis
	});
	if (!authToken && !skip) {
		return [
			undefined,
			new Error("authToken is required"),
			false
		];
	}
	if (isMessageAnalysis) {
		return messageAnalysisResult;
	}
	return [
		threatAnalysisResult,
		fetchError,
		isFetching
	];
}
