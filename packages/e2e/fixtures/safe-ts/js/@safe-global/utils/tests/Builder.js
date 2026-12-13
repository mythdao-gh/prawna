export class Builder {
	target;
	constructor(target) {
		this.target = target;
	}
	/**
	* Returns a new {@link Builder} with the property {@link key} set to {@link value}.
	*
	* @param override - the override value to apply
	*/
	with(override) {
		const target = {
			...this.target,
			...override
		};
		return new Builder(target);
	}
	/**
	* Returns an instance of T with the values that were set so far
	*/
	build() {
		return this.target;
	}
	static new() {
		return new Builder({});
	}
}
