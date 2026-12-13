import { useAddressBooksCreateTagV1Mutation, useAddressBooksDeleteTagV1Mutation, useAddressBooksRenameTagV1Mutation, useAddressBooksSetContactTagsV1Mutation } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { normalizeTagName, sameTagName, validateTagName } from "../../../../@safe-global/utils/validation/tags.js";
import { useCurrentSpaceId } from "../../public/hooks/useCurrentSpaceId.js";
import { useAppDispatch } from "../../../../store/index.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
const errorMessageOf = ({ error }) => error ? getRtkQueryErrorMessage(error) : undefined;
const useTagActions = () => {
	const spaceId = useCurrentSpaceId() ?? "";
	const dispatch = useAppDispatch();
	const [setContactTags, { isLoading: isSavingContactTags }] = useAddressBooksSetContactTagsV1Mutation();
	const [createTagMutation] = useAddressBooksCreateTagV1Mutation();
	const [renameTagMutation] = useAddressBooksRenameTagV1Mutation();
	const [deleteTagMutation] = useAddressBooksDeleteTagV1Mutation();
	const saveContactTags = async (address, tags) => {
		const result = await setContactTags({
			spaceId,
			setContactTagsDto: { items: [{
				address,
				tags
			}] }
		});
		if (result.error) return {
			saved: false,
			error: errorMessageOf(result)
		};
		dispatch(showNotification({
			message: "Tags updated",
			variant: "success",
			groupKey: "update-tags-success"
		}));
		return { saved: true };
	};
	const createTag = async (rawName) => {
		const error = validateTagName(rawName);
		if (error) return { error };
		const name = normalizeTagName(rawName);
		const result = await createTagMutation({
			spaceId,
			createTagDto: { name }
		});
		if (result.error) return { error: errorMessageOf(result) };
		return { tag: result.data.tags.find((candidate) => sameTagName(candidate.name, name)) };
	};
	/** `mergedIntoId` is the existing tag a rename to its name merged into. */
	const renameTag = async (tag, rawName) => {
		const error = validateTagName(rawName);
		if (error) return { error };
		const name = normalizeTagName(rawName);
		if (name === tag.name) return {};
		const result = await renameTagMutation({
			spaceId,
			tagId: tag.id,
			renameTagDto: { name }
		});
		if (result.error) return { error: errorMessageOf(result) };
		if (result.data.tags.some((candidate) => candidate.id === tag.id)) return {};
		return { mergedIntoId: result.data.tags.find((candidate) => sameTagName(candidate.name, name))?.id };
	};
	const deleteTag = async (tag) => {
		const result = await deleteTagMutation({
			spaceId,
			tagId: tag.id
		});
		const message = errorMessageOf(result);
		if (message) dispatch(showNotification({
			message,
			variant: "error",
			groupKey: "delete-tag-error"
		}));
		return !result.error;
	};
	const tagActions = {
		onCreate: createTag,
		onRename: renameTag,
		onDelete: deleteTag
	};
	return {
		saveContactTags,
		isSavingContactTags,
		tagActions
	};
};
export default useTagActions;
