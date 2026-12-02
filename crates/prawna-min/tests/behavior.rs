// Behavioral tests: transformed output must run identically under Node.
// Each fixture carries assertions; the harness compares stdout and exit
// code of the original vs the transformed source.

use prawna_min::{Job, Passes, RetainSet, minify_job};
use std::io::Write;
use std::process::Command;

fn run_node(source: &str) -> (String, bool) {
    // unique dir per call: tests in this binary run in parallel threads
    static COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let dir = std::env::temp_dir().join(format!(
        "prawna-min-test-{}-{}",
        std::process::id(),
        COUNTER.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
    ));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("case.mjs");
    std::fs::File::create(&path)
        .unwrap()
        .write_all(source.as_bytes())
        .unwrap();
    let out = Command::new("node").arg(&path).output().unwrap();
    (
        String::from_utf8_lossy(&out.stdout).to_string(),
        out.status.success(),
    )
}

fn check(name: &str, source: &str, passes: Passes) -> String {
    let (expected_out, expected_ok) = run_node(source);
    assert!(expected_ok, "{name}: fixture itself failed:\n{source}");
    let job = Job {
        bundles: vec![(format!("{name}.mjs"), source.to_string())],
        retain: RetainSet::new(),
        seed: 0,
        passes,
        min_savings_bytes: 0,
        minify: true,
    };
    let (bundles, stats) = minify_job(&job).unwrap();
    let transformed = &bundles[0].1;
    let (actual_out, actual_ok) = run_node(transformed);
    assert!(
        actual_ok,
        "{name}: transformed output failed to run:\n{transformed}"
    );
    assert_eq!(
        expected_out, actual_out,
        "{name}: behavior diverged after transform:\n{transformed}"
    );
    eprintln!("{name}: stats = {stats:?}");
    transformed.clone()
}

#[test]
fn property_waterfall() {
    let src = r#"
class Store {
    cache = new Map();
    hits = 0;
    lookup(k) { const v = this.cache.get(k); if (v) this.hits++; return v; }
    stash(k, v) { this.cache.set(k, v); return this.lookup(k); }
}
const s = new Store();
s.stash("a", 1);
s.stash("b", 2);
const cfg = { endpoint: "https://x", retries: 3 };
const key = "endpoint";
console.log(s.lookup("a"), s.hits, cfg[key], cfg.retries, [1,2,3].length);
"#;
    let out = check("property_waterfall", src, Passes::default());
    // declared class fields used only via `this` became #private
    assert!(out.contains("#cache"), "expected private members:\n{out}");
}

#[test]
fn string_keyed_gets_short_name() {
    let src = r#"
const o = { alpha: 1, beta: 2 };
const k1 = "alpha", k2 = "beta";
console.log(o[k1] + o[k2] + o.alpha + o.beta);
"#;
    check("string_keyed", src, Passes::default());
}

#[test]
fn fn_dedup_preserves_behavior() {
    let src = r#"
function addTax(amount) { const rate = 0.2; const total = amount * (1 + rate); return Math.round(total); }
function addVat(amount) { const rate = 0.2; const total = amount * (1 + rate); return Math.round(total); }
function distinct(x) { return x + 1; }
console.log(addTax(100), addVat(50), distinct(1));
"#;
    let mut passes = Passes::default();
    passes.swc_minify = false; // isolate our pass from SWC's own dedup
    let out = check("fn_dedup", src, passes);
    assert!(out.contains("apply"), "expected a forwarder:\n{out}");
}

#[test]
fn pure_call_hoisting_preserves_behavior() {
    let src = r#"
const a = JSON.stringify({x: 1, y: 2});
const b = JSON.stringify({x: 1, y: 2});
const c = Math.max(3, 7);
const d = Math.max(3, 7);
console.log(a === b, c === d, c);
"#;
    let mut passes = Passes::default();
    passes.swc_minify = false;
    check("pure_calls", src, passes);
}

#[test]
fn static_prop_hoisting_preserves_behavior() {
    let src = r#"
const config = { retries: 5, endpoint: "https://api", nested: { ok: true } };
function load() { return config.retries; }
function save() { return config.retries + 1; }
function ping() { return config.endpoint.length + config.retries; }
console.log(load(), save(), ping(), config.endpoint);
"#;
    let mut passes = Passes::default();
    passes.swc_minify = false;
    let out = check("static_props", src, passes);
    assert!(out.contains("_p"), "expected a hoisted read:\n{out}");
}

#[test]
fn no_this_capture_merge() {
    // these look identical but `this` differs per call site — must NOT merge
    let src = r#"
function a() { return this.tag; }
function b() { return this.tag; }
const o1 = { tag: 1, f: a }, o2 = { tag: 2, f: b };
console.log(o1.f(), o2.f());
"#;
    let mut passes = Passes::default();
    passes.swc_minify = false;
    let out = check("this_capture", src, passes);
    assert!(
        !out.contains("apply(this,arguments)"),
        "this-capturing fns merged:\n{out}"
    );
}

#[test]
fn opt_out_per_pass() {
    let src = r#"
const o = { alpha: 1 };
console.log(o.alpha);
"#;
    let mut passes = Passes::default();
    passes.properties = false;
    passes.swc_minify = false;
    passes.pure_calls = false;
    passes.hoist_props = false;
    passes.fn_dedup = false;
    let out = check("opt_out", src, passes);
    assert!(
        out.contains("alpha"),
        "properties pass was not disabled:\n{out}"
    );
}

#[test]
fn larger_realistic_bundle() {
    // repeated modules with property traffic, dedupable functions, pure calls
    let mut body = String::from("const registry = [];\n");
    for m in 0..60 {
        body.push_str(&format!(
            "function mod_{m}(exports) {{
  const state = {{ count: {m}, items: [], ready: false }};
  function helper(x) {{ return x * {m} + state.count; }}
  exports.init = function() {{ for (let i = 0; i < 5; i++) state.items.push(helper(i)); state.ready = true; }};
  exports.render = function() {{ return state.items.map((v, i) => \"i\" + i + v).join(\",\"); }};
}}
registry.push(mod_{m});
"
        ));
    }
    body.push_str(
        "registry.forEach(m => { const e = {}; m(e); e.init(); });\n\
         console.log(registry.length, JSON.stringify(registry.map(m => { const e = {}; m(e); e.init(); return e.render().length; }).reduce((a, b) => a + b, 0)));\n",
    );
    check("realistic_bundle", &body, Passes::default());
}
