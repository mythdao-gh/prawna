import { createApi, fetchBaseQuery } from "../../stubs/@reduxjs__toolkit__query.js";
export const BEAMER_ORIGIN = "https://app.getbeamer.com";
const BEAMER_API_URL = "https://backend.getbeamer.com";
const TOP_BAR_ANNOUNCEMENT_TYPE = 1;
const CORNER_CARD_ANNOUNCEMENT_TYPE = 3;
export const httpsOnly = (url) => url?.startsWith("https://") ? url : undefined;
const parseTopBar = (post, response) => {
	const linkText = response.lastPostLinkText;
	const linkUrl = httpsOnly(response.lastPostLinkUrl);
	return {
		...post,
		category: response.lastPostCategory,
		link: linkText && linkUrl ? {
			text: linkText,
			url: linkUrl
		} : undefined
	};
};
const parseCornerCard = (post, response) => ({
	...post,
	body: response.lastPostBody,
	imageUrl: httpsOnly(response.lastPostImageUrl)
});
export const parseBeamerUpdates = (response) => {
	const unreadCount = response.number ?? 0;
	const { lastPostId: postId, lastPostTitle: title, lastPostBoostedAnnouncementType: type } = response;
	if (!postId || !title) return { unreadCount };
	const post = {
		postId,
		title
	};
	return {
		unreadCount,
		topBar: type === TOP_BAR_ANNOUNCEMENT_TYPE ? parseTopBar(post, response) : undefined,
		cornerCard: type === CORNER_CARD_ANNOUNCEMENT_TYPE ? parseCornerCard(post, response) : undefined
	};
};
export const beamerApi = createApi({
	reducerPath: "beamerApi",
	baseQuery: fetchBaseQuery({ baseUrl: BEAMER_API_URL }),
	tagTypes: ["BeamerUpdates"],
	endpoints: (builder) => ({ getBeamerUpdates: builder.query({
		query: ({ productId, lastSeen }) => ({
			url: "numberFeatures",
			// v=1 is what Beamer's own embed script sends with this request. Beamer's CDN keeps the answer for each URL
			// for 20 minutes, so t, which is new on every request, makes it ask Beamer for a fresh answer each time.
			params: {
				product: productId,
				url: window.location.host,
				v: 1,
				date: lastSeen,
				t: Date.now()
			}
		}),
		transformResponse: parseBeamerUpdates,
		providesTags: ["BeamerUpdates"]
	}) })
});
export const { useGetBeamerUpdatesQuery } = beamerApi;
