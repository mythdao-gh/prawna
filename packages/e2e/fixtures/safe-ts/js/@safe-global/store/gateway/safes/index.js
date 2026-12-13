import { cgwClient } from "../cgwClient.js";
import { addTagTypes } from "../AUTO_GENERATED/safes.js";
import { chunkArray, MAX_SAFES_PER_REQUEST } from "../chunkArray.js";
export const additionalSafesRtkApi = cgwClient.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ safesGetOverviewForMany: build.query({
		async queryFn(args, _api, _extraOptions, fetchWithBaseQuery) {
			const { safes, currency, trusted, walletAddress } = args;
			const chunkedSafes = chunkArray(safes, MAX_SAFES_PER_REQUEST);
			let combinedData = [];
			for (const chunk of chunkedSafes) {
				const chunkArg = {
					currency,
					safes: chunk.join(","),
					trusted,
					walletAddress
				};
				const result = await fetchWithBaseQuery({
					url: "/v2/safes",
					params: {
						currency: chunkArg.currency,
						safes: chunkArg.safes,
						trusted: chunkArg.trusted,
						wallet_address: chunkArg.walletAddress
					}
				});
				if (result.error) {
					return { error: result.error };
				}
				combinedData = combinedData.concat(result.data);
			}
			return { data: combinedData };
		},
		providesTags: ["safes"]
	}) }),
	overrideExisting: true
});
export const { useSafesGetOverviewForManyQuery, useLazySafesGetOverviewForManyQuery } = additionalSafesRtkApi;
