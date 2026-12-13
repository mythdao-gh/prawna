import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["safe-shield"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		spaceSafeShieldAnalyzeRecipientV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/chains/${queryArg.chainId}/security/${queryArg.safeAddress}/recipient/${queryArg.recipientAddress}` }),
			providesTags: ["safe-shield"]
		}),
		spaceSafeShieldAnalyzeCounterpartyV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/chains/${queryArg.chainId}/security/${queryArg.safeAddress}/counterparty-analysis`,
				method: "POST",
				body: queryArg.counterpartyAnalysisRequestDto
			}),
			invalidatesTags: ["safe-shield"]
		}),
		safeShieldAnalyzeRecipientV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/security/${queryArg.safeAddress}/recipient/${queryArg.recipientAddress}` }),
			providesTags: ["safe-shield"]
		}),
		safeShieldAnalyzeCounterpartyV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/security/${queryArg.safeAddress}/counterparty-analysis`,
				method: "POST",
				body: queryArg.counterpartyAnalysisRequestDto
			}),
			invalidatesTags: ["safe-shield"]
		}),
		safeShieldAnalyzeThreatV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/security/${queryArg.safeAddress}/threat-analysis`,
				method: "POST",
				body: queryArg.threatAnalysisRequestDto
			}),
			invalidatesTags: ["safe-shield"]
		}),
		safeShieldReportFalseResultV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/security/${queryArg.safeAddress}/report-false-result`,
				method: "POST",
				body: queryArg.reportFalseResultRequestDto
			}),
			invalidatesTags: ["safe-shield"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useSpaceSafeShieldAnalyzeRecipientV1Query, useLazySpaceSafeShieldAnalyzeRecipientV1Query, useSpaceSafeShieldAnalyzeCounterpartyV1Mutation, useSafeShieldAnalyzeRecipientV1Query, useLazySafeShieldAnalyzeRecipientV1Query, useSafeShieldAnalyzeCounterpartyV1Mutation, useSafeShieldAnalyzeThreatV1Mutation, useSafeShieldReportFalseResultV1Mutation } = injectedRtkApi;
