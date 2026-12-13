import { useMemo } from "../../../../../stubs/react.js";
import { skipToken } from "../../../../../stubs/@reduxjs__toolkit__query.js";
import { StatusGroup } from "../types/index.js";
import { mapHypernativeResponse } from "../utils/mapHypernativeResponse.js";
import { hypernativeApi } from "../../../../store/hypernative/hypernativeApi.js";
import { ErrorType, getErrorInfo } from "../utils/errors.js";
import { buildHypernativeMessageRequestData } from "../utils/buildHypernativeMessageRequestData.js";
import { useParsedOrigin } from "./useParsedOrigin.js";
import { isHypernativeMessageAssessmentErrorResponse } from "../../../../store/hypernative/hypernativeApi.dto.js";
/**
* Hook for fetching threat analysis data for EIP-712 typed messages from Hypernative API
* Makes a direct API call to Hypernative's EIP-712 message assessment endpoint
* Requires an OAuth bearer token for authentication
*
* @param safeAddress - The Safe contract address
* @param chainId - The chain ID where the Safe is deployed
* @param messageHash - The hash of the EIP-712 message
* @param typedData - EIP-712 typed data to analyze for security threats
* @param proposer - Optional address of the message proposer
* @param origin - Optional origin identifier for the request (used to extract URL)
* @param authToken - Optional OAuth bearer token from Hypernative authentication
* @param skip - Skip the analysis (useful when Hypernative Guard is not installed)
* @returns AsyncResult containing threat analysis results with loading and error states
*/
export function useThreatAnalysisHypernativeMessage({ safeAddress, chainId, messageHash, typedData, proposer, origin: originProp, authToken, skip = false }) {
	// Parse origin if it's a JSON string containing url
	const origin = useParsedOrigin(originProp);
	// Build Hypernative request payload
	const hypernativeRequest = useMemo(() => {
		if (skip || !typedData || !messageHash) {
			return undefined;
		}
		return buildHypernativeMessageRequestData({
			safeAddress,
			chainId,
			messageHash,
			typedData,
			proposer,
			origin
		});
	}, [
		typedData,
		safeAddress,
		chainId,
		messageHash,
		proposer,
		origin,
		skip
	]);
	const { currentData: hypernativeData, error, isFetching } = hypernativeApi.useAssessMessageQuery(hypernativeRequest && authToken ? {
		...hypernativeRequest,
		authToken
	} : skipToken);
	const fetchError = useMemo(() => {
		if (!error) return undefined;
		const errorMessage = isHypernativeMessageAssessmentErrorResponse(error) ? `${error.error.reason}: ${error.error.message}` : "Failed to fetch Hypernative message threat analysis";
		return new Error(errorMessage);
	}, [error]);
	const threatAnalysisResult = useMemo(() => {
		if (fetchError) {
			return { [StatusGroup.COMMON]: [getErrorInfo(ErrorType.THREAT)] };
		}
		if (!hypernativeData) {
			return undefined;
		}
		return mapHypernativeResponse({
			safeTxHash: hypernativeData.safeTxHash,
			status: hypernativeData.status,
			assessmentData: hypernativeData.assessmentData
		}, safeAddress);
	}, [
		hypernativeData,
		fetchError,
		safeAddress
	]);
	if (!authToken && !skip) {
		return [
			undefined,
			new Error("authToken is required"),
			false
		];
	}
	return [
		threatAnalysisResult,
		fetchError,
		isFetching
	];
}
