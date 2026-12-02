// prawna-roll: a Rust port of Roadroller 2.1.0 (MIT, Kang Seonghoon).
// See NOTICE.md for attribution and license.
//
// The wire format is versioned (see do_pack::FORMAT_VERSION): version 1 is
// upstream-compatible, and the format may evolve independently from here
// (PLAN.md decision D-1).

pub mod ans;
pub mod deflate;
pub mod do_pack;
pub mod model;
pub mod packer;
pub mod prep;
pub mod tokens;

pub use do_pack::{PackOptions, Packed, FORMAT_VERSION};
pub use model::ModelOptions;
pub use packer::{
    optimize, InputAction, InputType, OptimizeResult, Packer, SearchPoint, SearchProgress,
};
