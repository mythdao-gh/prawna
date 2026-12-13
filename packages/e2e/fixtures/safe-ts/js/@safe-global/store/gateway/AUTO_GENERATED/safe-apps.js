import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["safe-apps"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ safeAppsGetSafeAppsV1: build.query({
		query: (queryArg) => ({
			url: `/v1/chains/${queryArg.chainId}/safe-apps`,
			params: {
				clientUrl: queryArg.clientUrl,
				url: queryArg.url
			}
		}),
		providesTags: ["safe-apps"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useSafeAppsGetSafeAppsV1Query, useLazySafeAppsGetSafeAppsV1Query } = injectedRtkApi;
