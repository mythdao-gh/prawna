import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["users"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		usersGetWithWalletsV1: build.query({
			query: () => ({ url: `/v1/users` }),
			providesTags: ["users"]
		}),
		usersDeleteV1: build.mutation({
			query: () => ({
				url: `/v1/users`,
				method: "DELETE"
			}),
			invalidatesTags: ["users"]
		}),
		usersCreateWithWalletV1: build.mutation({
			query: () => ({
				url: `/v1/users/wallet`,
				method: "POST"
			}),
			invalidatesTags: ["users"]
		}),
		usersAddWalletToUserV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/users/wallet/add`,
				method: "POST",
				body: queryArg.siweDto
			}),
			invalidatesTags: ["users"]
		}),
		usersDeleteWalletFromUserV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/users/wallet/${queryArg.walletAddress}`,
				method: "DELETE"
			}),
			invalidatesTags: ["users"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useUsersGetWithWalletsV1Query, useLazyUsersGetWithWalletsV1Query, useUsersDeleteV1Mutation, useUsersCreateWithWalletV1Mutation, useUsersAddWalletToUserV1Mutation, useUsersDeleteWalletFromUserV1Mutation } = injectedRtkApi;
