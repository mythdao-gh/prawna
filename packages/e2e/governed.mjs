// G-8: deploy a prawna contract as a governance core behind a GovernedProxy
// over its own MultiBeacon id. Shared by the e2e tests.
//
// Shape (the `governance` package, pinned as the lib/governance submodule):
//   OwnedStructure(owner)  -> the MultiBeacon default structure
//   MultiBeacon(structure)
//   beacon.registerCore(id, coreImplementation, "")   (one-time, owner-gated)
//   GovernedProxy(beacon, id, initData)               (initData delegatecalled)
//
// The id strings are the pinned cross-repo names: `prawna.Gateway`,
// `prawna.BlobGate` (idOf(name) = keccak256(utf8(name))).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ethers } from "ethers";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function idOf(name) {
  return ethers.keccak256(ethers.toUtf8Bytes(name));
}

export const IDS = {
  gateway: idOf("prawna.Gateway"),
  blobGate: idOf("prawna.BlobGate"),
};

export function abiOf(contract) {
  return compile(contract).abi;
}

function compile(contract) {
  const artifact = JSON.parse(
    readFileSync(path.join(__dirname, `../../contracts/out/${contract}.sol/${contract}.json`), "utf-8")
  );
  return { abi: artifact.abi, bytecode: artifact.bytecode.object };
}

/**
 * Deploy `contractName` as a core behind a GovernedProxy on its own
 * MultiBeacon id. Returns { address, beacon, id, core, contract }.
 */
export async function deployGoverned(signer, contractName, id, initArgs = []) {
  const core = compile(contractName);
  const structureArt = compile("OwnedStructure");
  const beaconArt = compile("MultiBeacon");
  const proxyArt = compile("GovernedProxy");

  const owner = await signer.getAddress();
  const structure = await new ethers.ContractFactory(structureArt.abi, structureArt.bytecode, signer)
    .deploy(owner);
  await structure.waitForDeployment();

  const beacon = await new ethers.ContractFactory(beaconArt.abi, beaconArt.bytecode, signer)
    .deploy(await structure.getAddress());
  await beacon.waitForDeployment();

  const coreImpl = await new ethers.ContractFactory(core.abi, core.bytecode, signer).deploy();
  await coreImpl.waitForDeployment();
  const beaconC = new ethers.Contract(await beacon.getAddress(), beaconArt.abi, signer);
  await (await beaconC.registerCore(id, await coreImpl.getAddress(), "0x")).wait();

  const initData =
    initArgs.length === 0
      ? "0x"
      : new ethers.Interface(core.abi).encodeFunctionData("initialize", initArgs);
  const proxy = await new ethers.ContractFactory(proxyArt.abi, proxyArt.bytecode, signer)
    .deploy(await beacon.getAddress(), id, initData);
  await proxy.waitForDeployment();

  const address = await proxy.getAddress();
  return {
    address,
    beacon: await beacon.getAddress(),
    id,
    core: await coreImpl.getAddress(),
    contract: new ethers.Contract(address, core.abi, signer),
  };
}

/** Deploy the gateway (id prawna.Gateway) with the signer as bootstrap owner. */
export async function deployGateway(signer) {
  const owner = await signer.getAddress();
  return deployGoverned(signer, "PrawnaGateway", IDS.gateway, [owner]);
}

/** Deploy the BlobGate (id prawna.BlobGate) — its OWN beacon, not the gateway's. */
export async function deployBlobGate(signer) {
  const owner = await signer.getAddress();
  return deployGoverned(signer, "BlobGate", IDS.blobGate, [owner]);
}
