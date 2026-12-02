// Rewrite waterfall (minification variant), derived from pobf's classify.rs
// (portal-hot, same author). See NOTICE.md.
//
// Differences from pobf, per PLAN.md R-2 (publicizable minification, not
// obfuscation):
// - bundle-scoped properties become deterministic short hoisted identifiers
//   (`PropertyPlan::ShortIdent`), never random `Symbol`s;
// - class-scoped properties keep their name as a `#private` member
//   (pobf's semantics-preserving private tier);
// - retained properties stay verbatim with no hoisting.

use std::collections::{HashMap, HashSet};

use swc_atoms::Atom;

use crate::{
    RetainSet,
    collect::{Access, BundleId, ClassId, Collection, Site},
};

/// The Rewrite chosen for one Property.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Rewrite {
    Retain,
    Private { classes: Vec<String> },
    ShortIdent { bundle: String, name: String },
    Minify { name: String },
}

/// Public decision for one Property.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct Decision {
    pub property: String,
    pub rewrite: Rewrite,
}

#[derive(Debug, Clone)]
pub enum PropertyPlan {
    Retain,
    Private { classes: Vec<ClassId> },
    ShortIdent { bundle: BundleId, short: Atom },
    Minify { short: Atom },
}

pub struct Classified {
    pub decisions: Vec<Decision>,
    pub plan: HashMap<Atom, PropertyPlan>,
    pub private_atoms: HashMap<(ClassId, Atom), Atom>,
    pub usage: HashMap<Atom, HashSet<BundleId>>,
    pub seed: u64,
}

pub fn classify(collection: &Collection, retain: &RetainSet, seed: u64) -> Classified {
    let mut by_name: HashMap<Atom, Vec<&Site>> = HashMap::new();
    let mut usage: HashMap<Atom, HashSet<BundleId>> = HashMap::new();
    for site in &collection.sites {
        by_name.entry(site.property.clone()).or_default().push(site);
        usage
            .entry(site.property.clone())
            .or_default()
            .insert(site.bundle);
    }

    let mut names: Vec<Atom> = by_name.keys().cloned().collect();
    names.sort();

    let mut taken_shorts: HashSet<String> = HashSet::new();
    for name in &names {
        if retain.contains(name) {
            taken_shorts.insert(name.to_string());
        }
    }

    let mut minify_queue: Vec<(Atom, usize)> = Vec::new();
    let mut short_ident_queue: Vec<(Atom, BundleId, usize)> = Vec::new();
    let mut plan: HashMap<Atom, PropertyPlan> = HashMap::new();
    let mut decisions: Vec<Decision> = Vec::new();
    let mut private_atoms: HashMap<(ClassId, Atom), Atom> = HashMap::new();

    for name in &names {
        let sites = &by_name[name];
        let property = name.to_string();
        if retain.contains(name) {
            plan.insert(name.clone(), PropertyPlan::Retain);
            decisions.push(Decision {
                property,
                rewrite: Rewrite::Retain,
            });
            continue;
        }

        let string_accessed = sites.iter().any(|site| site.access == Access::StrLit);
        if string_accessed {
            minify_queue.push((name.clone(), sites.len()));
            continue;
        }

        if let Some(classes) = class_scoped(collection, sites) {
            let mut class_names: Vec<String> = classes
                .iter()
                .filter_map(|id| {
                    collection
                        .classes
                        .iter()
                        .find(|info| info.id == *id)
                        .map(|info| info.name.clone())
                })
                .collect();
            class_names.sort();
            class_names.dedup();
            for class in &classes {
                let atom = unique_private(
                    name,
                    collection.existing_privates.get(class),
                    &private_atoms,
                    *class,
                );
                private_atoms.insert((*class, name.clone()), atom);
            }
            plan.insert(
                name.clone(),
                PropertyPlan::Private {
                    classes: classes.clone(),
                },
            );
            decisions.push(Decision {
                property,
                rewrite: Rewrite::Private {
                    classes: class_names,
                },
            });
            continue;
        }

        let mut bundles: Vec<_> = sites.iter().map(|site| site.bundle).collect();
        bundles.sort_by_key(|id| id.0);
        bundles.dedup();
        // Single-bundle jobs can short everything directly: the bundle
        // tier exists to keep same-named properties of different bundles
        // distinct, which cannot happen with one bundle. Direct `.a`
        // names are smaller than hoisted `[_s0_N]` reads plus the consts.
        if bundles.len() == 1 && collection.bundle_names.len() > 1 {
            short_ident_queue.push((name.clone(), bundles[0], sites.len()));
            continue;
        }

        minify_queue.push((name.clone(), sites.len()));
    }

    // minification: most-referenced first gets the shortest name
    minify_queue.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    let mut next_index = 0usize;
    for (name, _) in minify_queue {
        let short = loop {
            let candidate = index_to_name(next_index);
            next_index += 1;
            if !taken_shorts.contains(&candidate) && !retain.contains(&candidate) {
                taken_shorts.insert(candidate.clone());
                break candidate;
            }
        };
        let short_atom = Atom::from(short.as_str());
        plan.insert(
            name.clone(),
            PropertyPlan::Minify {
                short: short_atom.clone(),
            },
        );
        decisions.push(Decision {
            property: name.to_string(),
            rewrite: Rewrite::Minify { name: short },
        });
    }

    // bundle-scoped: hoisted short identifiers, one name space per bundle
    short_ident_queue.sort_by(|a, b| b.2.cmp(&a.2).then_with(|| a.0.cmp(&b.0)));
    let mut per_bundle_index: HashMap<BundleId, usize> = HashMap::new();
    for (name, bundle, _) in short_ident_queue {
        let index = per_bundle_index.entry(bundle).or_insert(0);
        let short = loop {
            let candidate = index_to_name(*index);
            *index += 1;
            if !retain.contains(&candidate) {
                break candidate;
            }
        };
        let short_atom = Atom::from(short.as_str());
        let bundle_name = collection
            .bundle_names
            .get(bundle.0)
            .cloned()
            .unwrap_or_else(|| bundle.0.to_string());
        plan.insert(
            name.clone(),
            PropertyPlan::ShortIdent {
                bundle,
                short: short_atom.clone(),
            },
        );
        decisions.push(Decision {
            property: name.to_string(),
            rewrite: Rewrite::ShortIdent {
                bundle: bundle_name,
                name: short,
            },
        });
    }

    decisions.sort_by(|a, b| a.property.cmp(&b.property));
    Classified {
        decisions,
        plan,
        private_atoms,
        usage,
        seed,
    }
}

fn class_scoped(collection: &Collection, sites: &[&Site]) -> Option<Vec<ClassId>> {
    if sites.is_empty() {
        return None;
    }
    let mut owners: HashSet<ClassId> = HashSet::new();
    let mut declared: HashSet<ClassId> = HashSet::new();
    for site in sites {
        let owner = site.owner?;
        owners.insert(owner);
        if site.declared {
            declared.insert(owner);
        }
    }
    if owners.is_empty() || owners.iter().any(|owner| !declared.contains(owner)) {
        return None;
    }
    // Every owning class must actually exist in this collection.
    if owners
        .iter()
        .any(|id| !collection.classes.iter().any(|info| info.id == *id))
    {
        return None;
    }
    let mut classes: Vec<ClassId> = owners.into_iter().collect();
    classes.sort_by_key(|id| id.0.0);
    Some(classes)
}

fn unique_private(
    original: &Atom,
    existing: Option<&HashSet<Atom>>,
    assigned: &HashMap<(ClassId, Atom), Atom>,
    class: ClassId,
) -> Atom {
    let mut candidate = original.clone();
    let mut n = 0u32;
    loop {
        let taken = existing.is_some_and(|set| set.contains(&candidate))
            || assigned
                .iter()
                .any(|((cid, _), atom)| *cid == class && atom == &candidate);
        if !taken {
            return candidate;
        }
        n += 1;
        candidate = Atom::from(format!("{original}_{n}"));
    }
}

fn index_to_name(index: usize) -> String {
    const CHARS: &[u8] = b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let n = CHARS.len();
    let mut i = index;
    let mut s = String::new();
    loop {
        s.insert(0, CHARS[i % n] as char);
        i /= n;
        if i == 0 {
            break;
        }
        i -= 1;
    }
    s
}
