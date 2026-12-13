import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["entitlements"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		entitlementsGetAllEntitlementsV1: build.query({
			query: () => ({ url: `/v1/spaces/entitlements` }),
			providesTags: ["entitlements"]
		}),
		entitlementsGetEntitlementsV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/entitlements` }),
			providesTags: ["entitlements"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useEntitlementsGetAllEntitlementsV1Query, useLazyEntitlementsGetAllEntitlementsV1Query, useEntitlementsGetEntitlementsV1Query, useLazyEntitlementsGetEntitlementsV1Query } = injectedRtkApi;
