import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["portfolio"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		portfolioGetPortfolioV1: build.query({
			query: (queryArg) => ({
				url: `/v1/portfolio/${queryArg.address}`,
				params: {
					sync: queryArg.sync,
					excludeDust: queryArg.excludeDust,
					trusted: queryArg.trusted,
					chainIds: queryArg.chainIds,
					fiatCode: queryArg.fiatCode
				}
			}),
			providesTags: ["portfolio"]
		}),
		portfolioClearPortfolioV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/portfolio/${queryArg.address}`,
				method: "DELETE",
				params: { chainId: queryArg.chainId }
			}),
			invalidatesTags: ["portfolio"]
		}),
		portfolioSummariesGetSummariesV2: build.query({
			query: (queryArg) => ({
				url: `/v2/portfolio/summaries`,
				params: {
					safes: queryArg.safes,
					currency: queryArg.currency,
					trusted: queryArg.trusted
				}
			}),
			providesTags: ["portfolio"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { usePortfolioGetPortfolioV1Query, useLazyPortfolioGetPortfolioV1Query, usePortfolioClearPortfolioV1Mutation, usePortfolioSummariesGetSummariesV2Query, useLazyPortfolioSummariesGetSummariesV2Query } = injectedRtkApi;
