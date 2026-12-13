/** USB through WebHID, or the Speculos emulator when `emulatorUrl` is set. */
export async function loadLedgerTransport(emulatorUrl) {
	if (emulatorUrl) {
		const { speculosTransportFactory, speculosIdentifier } = await import("@ledgerhq/device-transport-kit-speculos");
		return {
			factory: speculosTransportFactory(emulatorUrl),
			identifier: speculosIdentifier
		};
	}
	const { webHidTransportFactory, webHidIdentifier } = await import("@ledgerhq/device-transport-kit-web-hid");
	return {
		factory: webHidTransportFactory,
		identifier: webHidIdentifier
	};
}
