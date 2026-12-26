// SPDX-License-Identifier: MIT
//
// prawna-blob — the on-blob primitives, in Rust, for any consumer that stores
// data in EIP-4844 blobs behind the prawna anchor envelope.
//
// This is a faithful port of the JS publisher/loader pair
// (`packages/publisher/src/index.js` encodeBlobs/encodeBlobPayload/
// versionedHash and `packages/loader/src/runtime.js` decodeBlobPayloadBytes/
// readBlobAnchor), byte-for-byte: the same envelope magic, the same 31-bytes-
// per-field-element packing, the same sha256 manifest root, the same blob
// envelope root, and the same 4096-epoch availability horizon.
//
// Everything is `no_std` + `alloc` so it links into a zkVM guest that wants to
// prove something about blob contents (e.g. a Steel proof of a repos-only
// registry, or a messaging history check).
//
// What is deliberately NOT here: BLS12-381 pairing / KZG point evaluation.
// On-chain that lives in `contracts/src/BlobKzg.sol` (using the EVM's 0x0a
// precompile); off-chain a consumer that needs it uses `c-kzg` or `blst`
// directly. This crate only handles the parts the EVM *cannot* do cheaply:
// payload framing, the manifest root, and the envelope/versioned-hash checks.

#![no_std]
extern crate alloc;

use alloc::string::String;
use alloc::vec::Vec;
use sha2::{Digest as Sha2Digest, Sha256};
use sha3::Keccak256;

/// Bytes usable per EIP-4844 blob: 4096 field elements × 31 data bytes.
pub const USABLE_BYTES_PER_BLOB: usize = 4096 * 31; // 126_976
/// Raw blob size in bytes (4096 × 32).
pub const BYTES_PER_BLOB: usize = 4096 * 32; // 131_072
/// Data bytes per 32-byte field element (leading zero byte keeps it canonical).
pub const DATA_BYTES_PER_FIELD_ELEMENT: usize = 31;
/// EIP-4844 field elements per blob.
pub const FIELD_ELEMENTS_PER_BLOB: usize = 4096;
/// Blob availability horizon in blocks: 4096 epochs × 32 slots (~18 days).
pub const BLOB_DA_HORIZON_BLOCKS: u64 = 4096 * 32;
/// Default staleness bound used by `BlobGate` (half the horizon).
pub const DEFAULT_MAX_AGE_BLOCKS: u64 = BLOB_DA_HORIZON_BLOCKS / 2;
/// Envelope magic for a blob payload (loader's `PRAWNAB1`).
pub const PAYLOAD_MAGIC: &[u8; 8] = b"PRAWNAB1";
/// Version byte of a KZG versioned hash (EIP-4844).
pub const VERSIONED_HASH_VERSION_KZG: u8 = 0x01;

pub fn sha256(data: &[u8]) -> [u8; 32] {
    let mut h = Sha256::new();
    h.update(data);
    h.finalize().into()
}

pub fn keccak256(data: &[u8]) -> [u8; 32] {
    let mut h = Keccak256::new();
    h.update(data);
    h.finalize().into()
}

/// `0x01 || sha256(commitment)[1:]` — the EIP-4844 versioned hash of a 48-byte
/// compressed G1 commitment.
pub fn versioned_hash(commitment: &[u8; 48]) -> [u8; 32] {
    let d = sha256(commitment);
    let mut out = [0u8; 32];
    out[0] = VERSIONED_HASH_VERSION_KZG;
    out[1..].copy_from_slice(&d[1..]);
    out
}

/// The sha256 manifest root, hex-encoded without the `0x` prefix — the same
/// 32-byte `blobAnchor` / `anchor` value the gateway stores.
pub fn manifest_root_hex(manifest_bytes: &[u8]) -> String {
    let digest = sha256(manifest_bytes);
    hex_encode(&digest)
}

/// Encode raw payload bytes into EIP-4844 blobs: 31 data bytes per 32-byte
/// field element with a leading zero byte (so every element is < BLS modulus),
/// zero-padded to a whole number of blobs (at least one).
pub fn encode_blobs(payload: &[u8]) -> Vec<[u8; BYTES_PER_BLOB]> {
    let blob_count = core::cmp::max(1, payload.len().div_ceil(USABLE_BYTES_PER_BLOB));
    let mut blobs = Vec::with_capacity(blob_count);
    let mut pos = 0usize;
    for _ in 0..blob_count {
        let mut blob = [0u8; BYTES_PER_BLOB];
        for e in 0..FIELD_ELEMENTS_PER_BLOB {
            if pos >= payload.len() {
                break;
            }
            let take = core::cmp::min(DATA_BYTES_PER_FIELD_ELEMENT, payload.len() - pos);
            let at = e * 32;
            blob[at + 1..at + 1 + take].copy_from_slice(&payload[pos..pos + take]);
            pos += take;
        }
        blobs.push(blob);
    }
    blobs
}

/// Decode blobs back to exactly `length` payload bytes (inverse of
/// `encode_blobs`). Errors if the blobs carry fewer than `length` bytes.
pub fn decode_blobs(blobs: &[[u8; BYTES_PER_BLOB]], length: usize) -> Result<Vec<u8>, BlobError> {
    let mut out = Vec::with_capacity(length);
    for blob in blobs {
        for e in 0..FIELD_ELEMENTS_PER_BLOB {
            if out.len() >= length {
                break;
            }
            let at = e * 32;
            let take = core::cmp::min(DATA_BYTES_PER_FIELD_ELEMENT, length - out.len());
            out.extend_from_slice(&blob[at + 1..at + 1 + take]);
        }
        if out.len() >= length {
            break;
        }
    }
    if out.len() < length {
        return Err(BlobError::Truncated {
            got: out.len(),
            want: length,
        });
    }
    Ok(out)
}

/// One chunk in the anchored manifest.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ChunkMeta {
    /// Source length in bytes.
    pub bytes: usize,
    /// SRI-style integrity string (`sha384-<base64>`); optional.
    pub integrity: Option<String>,
}

/// The `prawna-anchor-1` manifest: what `buildAnchoredManifest` emits and the
/// gateway's anchor commits (sha256 of the canonical JSON bytes).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Manifest {
    /// Entry chunk id.
    pub entry: String,
    /// Chunk id → metadata, sorted ascending by id in the canonical encoding.
    pub chunks: Vec<(String, ChunkMeta)>,
}

/// Kept for parity with the JS/loader shape: the parse result of a blob payload.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BlobPayload {
    /// The manifest JSON bytes (exactly what `blobAnchor` commits).
    pub manifest_bytes: Vec<u8>,
    /// The decoded manifest (JSON parsed by the caller if needed).
    pub manifest: ManifestJson,
    /// Chunk id → raw source text/bytes, sorted ascending.
    pub chunks: Vec<(String, Vec<u8>)>,
}

/// The manifest as the blob envelope frames it: the JSON is opaque here (the
/// crate is no_std and does not parse JSON); consumers read the fields they
/// need. `chunks` order matches the payload's concatenation order (sorted id).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ManifestJson {
    /// The raw JSON text of the manifest.
    pub raw: Vec<u8>,
}

/// Frame a manifest plus chunk sources into the `PRAWNAB1` payload stream:
/// `magic (8) | u32be manifest_len | manifest | chunks in sorted-id order`.
pub fn encode_blob_payload(manifest_bytes: &[u8], chunks_sorted: &[(String, Vec<u8>)]) -> Vec<u8> {
    let mut out = Vec::with_capacity(12 + manifest_bytes.len());
    out.extend_from_slice(PAYLOAD_MAGIC);
    out.extend_from_slice(&(manifest_bytes.len() as u32).to_be_bytes());
    out.extend_from_slice(manifest_bytes);
    for (_, src) in chunks_sorted {
        out.extend_from_slice(src);
    }
    out
}

/// Split the `PRAWNAB1` payload stream into its manifest bytes and the
/// per-chunk byte slices (sizes come from the caller, matching the JS
/// decoder which uses `manifest.chunks[id].bytes`).
pub fn split_blob_payload<'a>(
    payload: &'a [u8],
    manifest_len: usize,
    chunk_sizes_sorted: &[usize],
) -> Result<(&'a [u8], Vec<&'a [u8]>), BlobError> {
    if payload.len() < 12 || &payload[0..8] != PAYLOAD_MAGIC {
        return Err(BlobError::BadMagic);
    }
    let declared = u32::from_be_bytes([payload[8], payload[9], payload[10], payload[11]]) as usize;
    if declared != manifest_len || 12 + manifest_len > payload.len() {
        return Err(BlobError::BadManifestLength(declared));
    }
    let manifest_bytes = &payload[12..12 + manifest_len];
    let mut rest = &payload[12 + manifest_len..];
    let mut chunks = Vec::with_capacity(chunk_sizes_sorted.len());
    for &size in chunk_sizes_sorted {
        if rest.len() < size {
            return Err(BlobError::Truncated {
                got: payload.len(),
                want: 12 + manifest_len + size,
            });
        }
        let (head, tail) = rest.split_at(size);
        chunks.push(head);
        rest = tail;
    }
    Ok((manifest_bytes, chunks))
}

/// Liveness of a blob anchor, mirroring `BlobGate.liveness`.
///
/// `locations` are the most recent block each blob was carried in (refreshed
/// by `repostBlobs`); the oldest one drives the age.
pub fn anchor_liveness(
    root_present: bool,
    locations: &[u64],
    block_number: u64,
    max_age: Option<u64>,
) -> AnchorLiveness {
    if !root_present || locations.is_empty() {
        return AnchorLiveness {
            live: false,
            oldest_age: u64::MAX,
            blob_count: locations.len(),
        };
    }
    let max_age = max_age.unwrap_or(DEFAULT_MAX_AGE_BLOCKS);
    let oldest = *locations.iter().min().expect("non-empty");
    let oldest_age = block_number.saturating_sub(oldest);
    AnchorLiveness {
        live: oldest_age <= max_age,
        oldest_age,
        blob_count: locations.len(),
    }
}

/// Result of `anchor_liveness`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct AnchorLiveness {
    pub live: bool,
    pub oldest_age: u64,
    pub blob_count: usize,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum BlobError {
    BadMagic,
    BadManifestLength(usize),
    Truncated { got: usize, want: usize },
}

fn hex_encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut s = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        s.push(HEX[(b >> 4) as usize] as char);
        s.push(HEX[(b & 0x0f) as usize] as char);
    }
    s
}
