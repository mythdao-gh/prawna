import { useCallback } from "../../../stubs/react.js";
import { useSafeShieldReportFalseResultV1Mutation } from "../../../@safe-global/store/gateway/AUTO_GENERATED/safe-shield.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
export const useReportFalseResult = () => {
	const { safe: { chainId }, safeAddress } = useSafeInfo();
	const [reportFalseResultMutation, { isLoading }] = useSafeShieldReportFalseResultV1Mutation();
	const reportFalseResult = useCallback(async (params) => {
		if (!chainId || !safeAddress) {
			return false;
		}
		try {
			const result = await reportFalseResultMutation({
				chainId,
				safeAddress,
				reportFalseResultRequestDto: {
					event: "FALSE_POSITIVE",
					request_id: params.request_id,
					details: params.details
				}
			}).unwrap();
			return result.success;
		} catch (error) {
			console.error("Failed to report false result:", error);
			return false;
		}
	}, [
		chainId,
		safeAddress,
		reportFalseResultMutation
	]);
	return {
		reportFalseResult,
		isLoading
	};
};
