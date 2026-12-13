export let FETCH_STATUS = /* @__PURE__ */ function(FETCH_STATUS) {
	FETCH_STATUS["NOT_ASKED"] = "NOT_ASKED";
	FETCH_STATUS["LOADING"] = "LOADING";
	FETCH_STATUS["SUCCESS"] = "SUCCESS";
	FETCH_STATUS["ERROR"] = "ERROR";
	return FETCH_STATUS;
}({});
var SimpleTypeType = /* @__PURE__ */ function(SimpleTypeType) {
	SimpleTypeType["Address"] = "address";
	SimpleTypeType["Bool"] = "bool";
	SimpleTypeType["Bytes"] = "bytes";
	SimpleTypeType["Slice"] = "slice";
	SimpleTypeType["String"] = "string";
	SimpleTypeType["Uint"] = "uint";
	return SimpleTypeType;
}(SimpleTypeType || {});
var StorageLocation = /* @__PURE__ */ function(StorageLocation) {
	StorageLocation["Calldata"] = "calldata";
	StorageLocation["Default"] = "default";
	StorageLocation["Memory"] = "memory";
	StorageLocation["Storage"] = "storage";
	return StorageLocation;
}(StorageLocation || {});
var SoltypeType = /* @__PURE__ */ function(SoltypeType) {
	SoltypeType["Address"] = "address";
	SoltypeType["Bool"] = "bool";
	SoltypeType["Bytes32"] = "bytes32";
	SoltypeType["MappingAddressUint256"] = "mapping (address => uint256)";
	SoltypeType["MappingUint256Uint256"] = "mapping (uint256 => uint256)";
	SoltypeType["String"] = "string";
	SoltypeType["Tuple"] = "tuple";
	SoltypeType["TypeAddress"] = "address[]";
	SoltypeType["TypeTuple"] = "tuple[]";
	SoltypeType["Uint16"] = "uint16";
	SoltypeType["Uint256"] = "uint256";
	SoltypeType["Uint48"] = "uint48";
	SoltypeType["Uint56"] = "uint56";
	SoltypeType["Uint8"] = "uint8";
	return SoltypeType;
}(SoltypeType || {});
var ABIType = /* @__PURE__ */ function(ABIType) {
	ABIType["Constructor"] = "constructor";
	ABIType["Event"] = "event";
	ABIType["Function"] = "function";
	return ABIType;
}(ABIType || {});
