import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["auth"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		authGetMeV1: build.query({
			query: () => ({ url: `/v1/auth/me` }),
			providesTags: ["auth"]
		}),
		authGetNonceV1: build.query({
			query: () => ({ url: `/v1/auth/nonce` }),
			providesTags: ["auth"]
		}),
		authVerifyV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/auth/verify`,
				method: "POST",
				body: queryArg.siweDto
			}),
			invalidatesTags: ["auth"]
		}),
		authLogoutV1: build.mutation({
			query: () => ({
				url: `/v1/auth/logout`,
				method: "POST"
			}),
			invalidatesTags: ["auth"]
		}),
		authLogoutWithRedirectV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/auth/logout/redirect`,
				method: "POST",
				body: queryArg.logoutDto
			}),
			invalidatesTags: ["auth"]
		}),
		oidcAuthAuthorizeV1: build.query({
			query: (queryArg) => ({
				url: `/v1/auth/oidc/authorize`,
				params: {
					redirect_url: queryArg.redirectUrl,
					connection: queryArg.connection,
					enroll: queryArg.enroll,
					elevate: queryArg.elevate
				}
			}),
			providesTags: ["auth"]
		}),
		oidcAuthCallbackV1: build.query({
			query: (queryArg) => ({
				url: `/v1/auth/oidc/callback`,
				params: {
					code: queryArg.code,
					state: queryArg.state,
					error: queryArg.error,
					error_description: queryArg.errorDescription
				}
			}),
			providesTags: ["auth"]
		}),
		oidcAuthListAuthenticatorsV1: build.query({
			query: () => ({ url: `/v1/auth/oidc/mfa/authenticators` }),
			providesTags: ["auth"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useAuthGetMeV1Query, useLazyAuthGetMeV1Query, useAuthGetNonceV1Query, useLazyAuthGetNonceV1Query, useAuthVerifyV1Mutation, useAuthLogoutV1Mutation, useAuthLogoutWithRedirectV1Mutation, useOidcAuthAuthorizeV1Query, useLazyOidcAuthAuthorizeV1Query, useOidcAuthCallbackV1Query, useLazyOidcAuthCallbackV1Query, useOidcAuthListAuthenticatorsV1Query, useLazyOidcAuthListAuthenticatorsV1Query } = injectedRtkApi;
