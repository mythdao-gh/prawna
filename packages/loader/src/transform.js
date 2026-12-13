// ESM-to-register-call transform (PLAN.md R-3).
//
// One module becomes a chunk whose body is a single call:
//
//   __register(function(__import, __export) { ...body... }, {
//     deps: ["id1", "id2"],        // every module this chunk depends on
//     signature: ["a", "b"],       // what this chunk exports
//   })
//
// Inside the body:
//   - `__import("id")` returns the dependency's namespace object (live).
//   - `__export("name", value)` publishes an export.
//   - imported names become `__import("id").name` reads (live binding).
//   - a local binding that is exported is aliased: after declaration, a
//     `__export("name", binding)` is emitted; because plain values are
//     captured at declaration time, mutable exported `let`s additionally
//     re-export on assignment (see rewriteExportedAssignments).

/** Deterministic content identifier (fnv1a-64 of the transformed source). */
export function contentIdentifier(source) {
  let h = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  const bytes = new TextEncoder().encode(source);
  for (const b of bytes) {
    h = ((h ^ BigInt(b)) * prime) & mask;
  }
  return "m" + h.toString(16).padStart(16, "0");
}

/**
 * Parse one ESM module's imports/exports into a structural description.
 * Deliberately a small hand-rolled analysis (not a full parser): it handles
 * the declaration forms the pipeline emits and rejects the rest loudly, so
 * the graph walk never silently mis-resolves a signature.
 */
export function analyzeModule(source) {
  const imports = []; // { spec, names: [{imported, local}] | "namespace" | "default" | "side-effect" }
  const exports_ = []; // { exported, local?, from? } | { star: true, from, as? }
  const locals = new Map(); // exported name -> local name, for declarations
  const importLocalNames = new Set();

  // tokenize just enough to find top-level import/export statements
  const statements = topLevelStatements(source);
  for (const stmt of statements) {
    // statements may begin with comment lines (JSDoc etc.) attached by the
    // statement splitter; strip them so the keyword checks below see the
    // real statement head (found at scale: Safe's config/constants.js has
    // comment-preceded `export const` declarations)
    const code = stripLeadingComments(stmt.trim());
    if (code.startsWith("import ")) {
      imports.push(parseImport(code));
    } else if (code.startsWith("import(")) {
      // dynamic import: unsupported in v1
      throw new Error(`dynamic import() is not supported by the loader yet: ${code.slice(0, 60)}`);
    } else if (code.startsWith("export ")) {
      for (const e of parseExport(code)) {
        exports_.push(e);
        if (e.local && !e.from) locals.set(e.exported, e.local);
      }
    }
  }
  return { imports, exports: exports_, locals, importLocalNames };
}

/** Drop leading // and /* ... *\/ comment lines so statement-head checks work. */
function stripLeadingComments(code) {
  let s = code;
  for (;;) {
    if (s.startsWith("//")) {
      const nl = s.indexOf("\n");
      if (nl === -1) return "";
      s = s.slice(nl + 1).trimStart();
    } else if (s.startsWith("/*")) {
      const end = s.indexOf("*/");
      if (end === -1) return "";
      s = s.slice(end + 2).trimStart();
    } else {
      return s;
    }
  }
}

function parseImport(stmt) {
  const m = stmt.match(/^import\s+(.+?)\s+from\s+["']([^"']+)["'];?\s*$/s);
  if (m) {
    const clause = m[1].trim();
    const spec = m[2];
    const names = [];
    // namespace
    const ns = clause.match(/\*\s+as\s+([A-Za-z_$][\w$]*)/);
    if (ns) return { spec, kind: "namespace", local: ns[1] };
    // default + named
    let rest = clause;
    const named = clause.match(/\{([^}]*)\}/);
    if (named) {
      for (const part of named[1].split(",")) {
        const p = part.trim();
        if (!p) continue;
        const as = p.match(/^([\w$]+)\s+as\s+([\w$]+)$/);
        if (as) names.push({ imported: as[1], local: as[2] });
        else names.push({ imported: p, local: p });
      }
      rest = clause.replace(/\{[^}]*\}/, "").replace(/,$/, "").trim();
    }
    if (rest) return { spec, kind: "mixed", default: rest.replace(/,$/, "").trim(), names };
    return { spec, kind: "named", names };
  }
  const side = stmt.match(/^import\s+["']([^"']+)["'];?\s*$/);
  if (side) return { spec: side[1], kind: "side-effect" };
  throw new Error(`unrecognized import: ${stmt.slice(0, 80)}`);
}

function parseExport(stmt) {
  // export * as ns from "m"
  let m = stmt.match(/^export\s+\*\s+as\s+([\w$]+)\s+from\s+["']([^"']+)["'];?\s*$/);
  if (m) return [{ star: true, as: m[1], from: m[2] }];
  // export * from "m"
  m = stmt.match(/^export\s+\*\s+from\s+["']([^"']+)["'];?\s*$/);
  if (m) return [{ star: true, from: m[1] }];
  // export { a, b as c } from "m"
  m = stmt.match(/^export\s+\{([^}]*)\}\s+from\s+["']([^"']+)["'];?\s*$/);
  if (m) {
    return m[1].split(",").map((p) => {
      const t = p.trim();
      const as = t.match(/^([\w$]+)\s+as\s+([\w$]+)$/);
      const local = as ? as[1] : t;
      const exported = as ? as[2] : t;
      return { exported, from: m[2], local };
    });
  }
  // export { a, b as c }
  m = stmt.match(/^export\s+\{([^}]*)\};?\s*$/);
  if (m) {
    return m[1].split(",").map((p) => {
      const t = p.trim();
      const as = t.match(/^([\w$]+)\s+as\s+([\w$]+)$/);
      return as ? { exported: as[2], local: as[1] } : { exported: t, local: t };
    });
  }
  // export default <expr|function|class>
  m = stmt.match(/^export\s+default\s+(.*)$/s);
  if (m) {
    const expr = m[1].trim().replace(/;+\s*$/, "");
    const fn = expr.match(/^(?:async\s+)?function\s+([\w$]+)/) || expr.match(/^class\s+([\w$]+)/);
    if (fn) return [{ exported: "default", local: fn[1], declDefault: true }];
    return [{ exported: "default", expr }];
  }
  // export const/let/var/function/class name ...
  m = stmt.match(/^export\s+(const|let|var|async function|function|class)\s+([\w$]+)/);
  if (m) return [{ exported: m[2], local: m[2], declaration: m[1] }];
  throw new Error(`unrecognized export: ${stmt.slice(0, 80)}`);
}

/**
 * Split a module into top-level statements (naive but robust for the
 * declaration shapes we transform; expression statements and everything
 * else pass through untouched).
 */
function topLevelStatements(source) {
  const out = [];
  let depth = 0;
  let start = 0;
  let inStr = null;
  let inComment = null; // "//" or "/*" while inside a comment
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (inComment) {
      if (inComment === "//") {
        if (c === "\n") inComment = null;
      } else if (c === "*" && source[i + 1] === "/") {
        inComment = null;
        i++;
      }
      continue;
    }
    if (!inStr && c === "/" && source[i + 1] === "/") {
      inComment = "//";
      i++;
      continue;
    }
    if (!inStr && c === "/" && source[i + 1] === "*") {
      inComment = "/*";
      i++;
      continue;
    }
    if (inStr) {
      if (c === "\\") i++;
      else if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
    if (c === "{" || c === "(" || c === "[") depth++;
    else if (c === "}" || c === ")" || c === "]") depth--;
    else if (c === ";" && depth === 0) {
      out.push(source.slice(start, i + 1));
      start = i + 1;
    } else if (c === "\n" && depth === 0 && /^\s*(import|export)\b/.test(source.slice(i + 1))) {
      // statement boundary before a new import/export at line start
      const head = source.slice(start, i);
      if (head.trim()) out.push(head);
      start = i + 1;
    }
  }
  const tail = source.slice(start);
  if (tail.trim()) out.push(tail);
  return out;
}

/**
 * Transform one module's source into its register-call chunk body, given a
 * resolver from specifier to chunk identifier. `resolver(spec)` must return
 * the identifier of the dependency chunk, or throw.
 */
export function transformModule(source, resolver) {
  const analysis = analyzeModule(source);
  const statements = topLevelStatements(source);
  const body = [];

  const importNs = new Map(); // local namespace name -> identifier
  const importBindings = new Map(); // local name -> { id, imported }

  for (const imp of analysis.imports) {
    const id = resolver(imp.spec);
    if (imp.kind === "side-effect") {
      body.push(`__import(${JSON.stringify(id)});`);
    } else if (imp.kind === "namespace") {
      importNs.set(imp.local, id);
    } else {
      if (imp.default) importBindings.set(imp.default, { id, imported: "default" });
      for (const n of imp.names || []) importBindings.set(n.local, { id, imported: n.imported });
    }
  }

  for (const stmt of statements) {
    // strip leading comments (see analyzeModule) but rewrite the ORIGINAL
    // stmt — only the head-check needs the bare statement
    const code = stripLeadingComments(stmt.trim());
    if (code.startsWith("import ")) {
      // handled above; namespace imports need a local binding
      continue;
    }
    if (code.startsWith("export ")) {
      body.push(...rewriteExport(code, importNs, importBindings, resolver));
      continue;
    }
    body.push(rewriteIdentifiers(stmt, importNs, importBindings));
  }

  // live bindings: re-export mutable exports on reassignment so importers
  // observe updates. Only `let`/`var` exports can reassign; `const` and
  // function/class bindings are stable.
  const mutableExports = new Set();
  for (const exp of analysis.exports) {
    if (exp.declaration === "let" || exp.declaration === "var") {
      mutableExports.add(exp.local);
    }
  }
  if (mutableExports.size > 0) {
    for (let i = 0; i < body.length; i++) {
      // skip declarations (they already __export at declaration time) and
      // the __export calls themselves
      if (/^\s*(let|var|const)\b/.test(body[i]) || body[i].startsWith("__export(")) continue;
      body[i] = rewriteExportedAssignments(body[i], mutableExports, analysis.locals);
    }
  }

  return { body: body.filter((s) => s && s.trim()).join("\n"), analysis };
}

function rewriteExport(code, importNs, importBindings, resolver) {
  const out = [];
  const decls = parseExport(code);
  for (const d of decls) {
    if (d.star && d.from) {
      const id = resolver(d.from);
      if (d.as) {
        out.push(`__export(${JSON.stringify(d.as)}, __import(${JSON.stringify(id)}));`);
      } else {
        out.push(`__reexportAll(${JSON.stringify(id)});`);
      }
      continue;
    }
    if (d.from) {
      const id = resolver(d.from);
      out.push(
        `__export(${JSON.stringify(d.exported)}, __import(${JSON.stringify(id)})[${JSON.stringify(d.local)}]);`
      );
      continue;
    }
    if (d.declaration) {
      // export const/let/var/function/class NAME — keep the declaration,
      // then publish the binding
      const stripped = code.replace(/^export\s+/, "");
      out.push(rewriteIdentifiers(stripped, importNs, importBindings));
      out.push(`__export(${JSON.stringify(d.exported)}, ${d.local});`);
      continue;
    }
    if (d.declDefault) {
      const stripped = code.replace(/^export\s+default\s+/, "");
      out.push(rewriteIdentifiers(stripped, importNs, importBindings));
      out.push(`__export("default", ${d.local});`);
      continue;
    }
    if (d.expr !== undefined && d.exported === "default") {
      out.push(`__export("default", ${rewriteIdentifiers(d.expr, importNs, importBindings)});`);
      continue;
    }
    // plain export { a, b as c }
    out.push(`__export(${JSON.stringify(d.exported)}, ${d.local});`);
  }
  return out;
}

/**
 * Append `__export(name, local)` after every top-level assignment/update of
 * an exported mutable binding. Conservative: only simple `name = ...`,
 * `name++`, `name--`, `++name`, `--name`, and compound `name op= ...` at the
 * statement level are caught; compound expressions inside larger expressions
 * are not (documented limitation).
 */
function rewriteIdentifiers(stmt, importNs, importBindings) {
  if (importNs.size === 0 && importBindings.size === 0) return stmt;

  // Namespace member accesses (`ns.prop`) are whole: the property name must
  // NOT be rewritten as a named import. Mask them first, rewrite the rest,
  // then unmask.
  const masks = [];
  let working = stmt;
  for (const [local, id] of importNs) {
    const nsAccess = new RegExp(`\\b${escapeRe(local)}\\s*\\.\\s*([\\w$]+)`, "g");
    working = working.replace(nsAccess, (_, prop) => {
      const token = `\u0000MASK${masks.length}\u0000`;
      masks.push(`__import(${JSON.stringify(id)})[${JSON.stringify(prop)}]`);
      return token;
    });
  }

  // remaining bare identifiers: named imports and namespace whole-references
  const replacements = new Map();
  for (const [local, id] of importNs) {
    replacements.set(local, `__import(${JSON.stringify(id)})`);
  }
  for (const [local, ref] of importBindings) {
    replacements.set(local, `__import(${JSON.stringify(ref.id)})[${JSON.stringify(ref.imported)}]`);
  }
  // `new <imported-binding>(...)`: the constructor must be the imported
  // binding ITSELF, but the replacement turns it into a member of a call
  // result — and `new e(id).C()` parses as `new (e(id))` then `.C()`, i.e.
  // it constructs the __import function (found at scale: Safe's
  // observability factory does `new DatadogProvider()`). Pre-mask with
  // parens so `new` binds to the member expression.
  for (const [local, replacement] of replacements) {
    const newRe = new RegExp(`\\bnew\\s+${escapeRe(local)}\\b`, "g");
    working = working.replace(newRe, () => {
      const token = `\u0000MASK${masks.length}\u0000`;
      masks.push(`(${replacement})`);
      return `new ${token}`;
    });
  }
  let out = working;
  if (replacements.size > 0) {
    const words = [...replacements.keys()].sort((a, b) => b.length - a.length);
    const re = new RegExp(`\\b(${words.map(escapeRe).join("|")})\\b`, "g");
    const parts = [];
    let last = 0;
    const strRe = /(["'`])(?:\\.|(?!\1).)*\1/gs;
    let m;
    while ((m = strRe.exec(out))) {
      parts.push([out.slice(last, m.index), false]);
      const raw = m[0];
      if (raw[0] === "`") {
        // template ${...} interpolations are code and must be rewritten
        // (found at scale: Safe builds URLs via `${HELP_CENTER_URL}/...`)
        let tLast = 0;
        const interpRe = /\$\{(?:[^{}]|\{[^{}]*\})*\}/g;
        let im;
        while ((im = interpRe.exec(raw))) {
          parts.push([raw.slice(tLast, im.index), true]);
          parts.push([im[0], false]);
          tLast = im.index + im[0].length;
        }
        parts.push([raw.slice(tLast), true]);
      } else {
        parts.push([raw, true]);
      }
      last = m.index + m[0].length;
    }
    parts.push([out.slice(last), false]);
    out = parts
      .map(([text, isStr]) => (isStr ? text : text.replace(re, (w) => replacements.get(w))))
      .join("");
  }
  for (let i = 0; i < masks.length; i++) {
    out = out.replace(`\u0000MASK${i}\u0000`, masks[i]);
  }
  return out;
}

function rewriteExportedAssignments(stmt, mutableExports, locals) {
  let out = stmt;
  for (const local of mutableExports) {
    const exported = [...locals.entries()].find(([, l]) => l === local)?.[0];
    if (!exported) continue;
    const name = escapeRe(local);
    const reexport = `, __export(${JSON.stringify(exported)}, ${local})`;
    // update expressions as whole statements: name++; / name--; / ++name; / --name;
    out = out.replace(
      new RegExp(`\\b${name}(\\s*(?:\\+\\+|--))\\s*;`, "g"),
      `${local}$1${reexport};`
    );
    out = out.replace(
      new RegExp(`\\b((?:\\+\\+|--)\\s*)${name}\\s*;`, "g"),
      `$1${local}${reexport};`
    );
    // simple and compound assignments ending a statement: name = ...; name op= ...;
    // wrap as (name = value, __export(...)) by opening a paren before name
    // and closing after the statement's semicolon
    out = out.replace(
      new RegExp(`\\b${name}(\\s*(?:[+\\-*/%&|^]|\\*\\*|<<|>>>|>>|&&|\\|\\||\\?\\?)?=[^=])`, "g"),
      `(${local}$1`
    );
    // close the paren we opened: find lines with `(name <op>=` and no
    // existing re-export, and wrap their trailing `;`
    const opened = new RegExp(`\\(${name}\\s*(?:[+\\-*/%&|^]|\\*\\*|<<|>>>|>>|&&|\\|\\||\\?\\?)?=[^=]`);
    if (opened.test(out)) {
      out = out.replace(/;(\s*)$/, `)${reexport};$1`);
    }
  }
  return out;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
