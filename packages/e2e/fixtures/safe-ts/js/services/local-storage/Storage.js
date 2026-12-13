import { LS_NAMESPACE } from "../../config/constants.js";
import { Errors, logError } from "../exceptions/index.js";
import { asError } from "../../@safe-global/utils/services/exceptions/utils.js";
import { reviver, replacer } from "./storageHelpers.js";
class Storage {
	prefix;
	storage;
	constructor(storage, prefix = LS_NAMESPACE) {
		this.prefix = prefix;
		this.storage = storage;
	}
	getPrefixedKey = (key) => {
		return `${this.prefix}${key}`;
	};
	getItem = (key) => {
		const fullKey = this.getPrefixedKey(key);
		let saved = null;
		try {
			saved = this.storage?.getItem(fullKey) ?? null;
		} catch (err) {
			logError(Errors._700, `key ${key} – ${asError(err).message}`);
		}
		if (saved == null) return null;
		try {
			return JSON.parse(saved, reviver);
		} catch (err) {
			logError(Errors._700, `key ${key} – ${asError(err).message}`);
		}
		return null;
	};
	setItem = (key, item) => {
		const fullKey = this.getPrefixedKey(key);
		try {
			if (item == null) {
				this.storage?.removeItem(fullKey);
			} else {
				this.storage?.setItem(fullKey, JSON.stringify(item, replacer));
			}
		} catch (err) {
			logError(Errors._701, `key ${key} – ${asError(err).message}`);
		}
	};
	removeItem = (key) => {
		const fullKey = this.getPrefixedKey(key);
		try {
			this.storage?.removeItem(fullKey);
		} catch (err) {
			logError(Errors._702, `key ${key} – ${asError(err).message}`);
		}
	};
	removeMatching = (pattern) => {
		Object.keys(this.storage || {}).filter((key) => pattern.test(key)).forEach((key) => this.storage?.removeItem(key));
	};
	setWithExpiry = (key, item, expiry) => {
		this.setItem(key, {
			value: item,
			expiry: new Date().getTime() + expiry
		});
	};
	getWithExpiry = (key) => {
		const item = this.getItem(key);
		if (!item) {
			return;
		}
		if (new Date().getTime() > item.expiry) {
			this.removeItem(key);
			return;
		}
		return item.value;
	};
}
export default Storage;
