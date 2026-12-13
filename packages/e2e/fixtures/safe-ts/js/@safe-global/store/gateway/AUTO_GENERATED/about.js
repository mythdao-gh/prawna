import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["about"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ aboutGetAbout: build.query({
		query: () => ({ url: `/about` }),
		providesTags: ["about"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useAboutGetAboutQuery, useLazyAboutGetAboutQuery } = injectedRtkApi;
