import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["surveys"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		surveysGetActiveSurveyV1: build.query({
			query: (queryArg) => ({ url: `/v1/surveys/${queryArg.slug}` }),
			providesTags: ["surveys"]
		}),
		surveysGetStateV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/surveys/${queryArg.slug}/state` }),
			providesTags: ["surveys"]
		}),
		surveysSubmitResponseV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/surveys/${queryArg.slug}/responses`,
				method: "POST",
				body: queryArg.submitSurveyResponseDto
			}),
			invalidatesTags: ["surveys"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useSurveysGetActiveSurveyV1Query, useLazySurveysGetActiveSurveyV1Query, useSurveysGetStateV1Query, useLazySurveysGetStateV1Query, useSurveysSubmitResponseV1Mutation } = injectedRtkApi;
