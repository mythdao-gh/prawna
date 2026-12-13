import { useEffect } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import { useSpacesGetOneV1Query } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
const useExistingSpace = (setValue) => {
	const router = useRouter();
	const spaceId = router.query.spaceId;
	const isEditMode = Boolean(spaceId);
	const { data: existingSpace, isLoading: isLoadingSpace, isFetching: isFetchingSpace } = useSpacesGetOneV1Query({ id: spaceId ?? "" }, { skip: !spaceId });
	useEffect(() => {
		if (existingSpace?.name) {
			setValue("name", existingSpace.name, { shouldValidate: true });
		}
	}, [existingSpace?.name, setValue]);
	const isSpaceLoading = isEditMode && (isLoadingSpace || isFetchingSpace);
	return {
		spaceId,
		isEditMode,
		isSpaceLoading,
		existingSpace
	};
};
export default useExistingSpace;
