# Phase 7 supported inputs and limits

Version 0.7.0, 4 December 2026. These are bounded static readers, not package-manager resolvers. Files are never installed, imported or executed.

| Input | Supported evidence | Boundaries |
|---|---|---|
| JavaScript `.js`, `.jsx`, `.mjs`, `.cjs` | Tree-sitter imports, export-from, require/require.resolve, static-string import() | Node built-ins and relative/configured aliases excluded. Expressions, escaped module literals and shadowed loaders remain unresolved. |
| TypeScript `.ts`, `.tsx`, `.mts`, `.cts` | TypeScript/TSX grammar, same import forms, type-only import evidence | No TypeScript compilation or runtime reachability analysis. |
| Python `.py` | AST import/from, aliases, relative/local/stdlib exclusion, static importlib and __import__ calls | No evaluation. Conservative file-wide loader shadow detection. No complete namespace-package or conditional-import resolver. |
| `package.json` | Direct/dev/optional/peer declarations, npm aliases, workspace patterns | Ranges remain ranges. No registry-based transitive resolution. |
| `package-lock.json`, `npm-shrinkwrap.json` | Versions 1, 2, 3; installed instances and nearest evidenced Node lookup, workspace links | v1 top-level entries alone do not prove directness. Missing/ambiguous targets are explicit. |
| `yarn.lock` | Classic v1 stanzas and modern `__metadata.version` 4–8; pinned records and unique supported relationships | Companion manifest needed for root/directness. Patch/portal/link/file/workspace/VCS/URL locators are unsupported, not registry installations. No complete virtual/peer locator resolver. |
| `pnpm-lock.yaml` | Lock versions 6 and 9; packages/snapshots, importers and exact locator relationships | Unsupported/ambiguous locators and workspace targets remain gaps. Peer suffix is instance evidence, not a complete peer resolution algorithm. |
| `requirements.txt`, `requirements-*.txt`, `requirements.*.txt` | PEP 508 pins/ranges, markers and extras | Includes, options, editable/local/URL references are not followed. |
| `pyproject.toml` | PEP 621 dependencies and optional groups, string dependency-groups, Poetry dependency/group tables | Group includes and dynamic build metadata are not expanded. No build backend execution. |
| `Pipfile` | packages/dev-packages, supported version/marker/extras dictionaries | Git/path/URL entries are explicit limitations. |
| `Pipfile.lock` | pipfile-spec 6 default/develop pinned inventories | Lock sets alone do not supply authoritative transitive edges or directness; this limitation is always recorded. |
| `poetry.lock` | lock-version 1.1, 2.0, 2.1; package versions and unique supported dependency targets | Complex alternatives, environment conditions and extras require target-environment review. |
| `uv.lock` | Version 1 package records, virtual/editable roots and unique supported dependency targets | Does not reproduce universal-lock marker/extra resolution or infer an active environment. Revision-specific features outside the supported subset remain limitations. |
| `tsconfig.json`, `jsconfig.json` | Strict JSON compilerOptions.paths wildcard prefixes | JSON comments/trailing commas are explicitly unsupported. Base URL and exact/non-wildcard path resolution are not inferred. |

Poetry numeric caret/tilde constraints use compatible upper bounds, including `^0.0.3 <0.0.4`. Complex unsupported syntax produces a file issue. npm constraints use `semantic-version.NpmSpec`; Python constraints use `packaging`. Resolved-version mismatches and same-root incompatible exact pins are distinguished from conditional compatibility concerns. General range intersection, platform selection and a complete dependency solver are outside this implementation. Multiple versions are informational by themselves.

## Python provider mappings

Known mappings are candidates based on project documentation and manifest evidence, not proof that an import came from a particular installed distribution. Unknown same-name imports are not automatically queried in PyPI. Ambiguous `cv2` and `jwt` stay unresolved unless a provided manifest establishes one provider. Local files take precedence over curated mappings.

| Import | Candidate distribution | Primary reference |
|---|---|---|
| PIL | Pillow | [Pillow tutorial](https://pillow.readthedocs.io/en/stable/handbook/tutorial.html) |
| sklearn | scikit-learn | [Installation and import check](https://scikit-learn.org/stable/install.html) |
| cv2 | opencv-python / opencv-python-headless / opencv-contrib-python | [Maintainer installation guidance](https://pypi.org/project/opencv-python/) |
| yaml | PyYAML | [Project documentation](https://pyyaml.org/wiki/PyYAMLDocumentation) |
| bs4 | beautifulsoup4 | [Maintainer documentation](https://www.crummy.com/software/BeautifulSoup/bs4/doc/) |

The bounded additional map in `backend/app/project/source.py` includes well-known documented install/import pairs for requests, httpx, numpy, pandas, Flask, Django, FastAPI, pydantic, pytest, SQLAlchemy, scipy, matplotlib, networkx, shap and supporting libraries. It is not a universal mapping database. Distribution extras and marker context remain separate from import names.

## Intake and processing budgets

Defaults are configurable through `DEPTRUST_` settings: ZIP 4 MiB compressed; all project input 8 MiB expanded; supported file 256 KiB; 100 files; 3,000 archive/tree entries; depth 15; graph 1,200 components; isolated parser 256 MiB and 8 seconds plus 3 seconds process overhead. Parent hard timeout kills the worker. Windows Job Object memory enforcement was verified on this machine. A platform without an available OS memory limit reports that fact rather than claiming enforcement.

At most 100 distinct dependency/version assessments are verified by default; remaining graph instances remain visible as not verified. Two project scans and 16 HTTP requests can be admitted concurrently. Existing bounded HTTP concurrency/cache/retry/body budgets remain active. Similarity rechecks cap at 12 and upgrade checks at 6 with a 20-second enrichment deadline. React Flow initially renders up to 80 nodes and progressively expands to 250; the table searches the stored inventory.

GitHub accepts only public `https://github.com/owner/repository`, with a separate branch/tag field. Fixed `api.github.com` REST endpoints identify a commit/tree and verify fetched blob SHA1s. No clone, raw arbitrary URL, redirects, credentials or GitHub token are required. Unsupported files, private/missing/empty repositories, quota failures and truncated/large trees are explicit. Public repository source is processed locally; only dependency identifiers/versions go to registry and advisory services.

## Format references

- [npm package-lock format](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json)
- [Yarn Classic lockfiles](https://classic.yarnpkg.com/lang/en/docs/yarn-lock/), [modern Yarn manifests](https://yarnpkg.com/configuration/manifest)
- [pnpm lockfile specification](https://github.com/pnpm/spec/tree/master/lockfile)
- [Python dependency specification](https://packaging.python.org/en/latest/specifications/dependency-specifiers/), [pyproject specification](https://packaging.python.org/en/latest/specifications/pyproject-toml/)
- [Poetry dependency specifications](https://python-poetry.org/docs/dependency-specification/), [uv lockfile](https://docs.astral.sh/uv/concepts/projects/layout/#the-lockfile)
- [Tree-sitter parser API](https://tree-sitter.github.io/py-tree-sitter/classes/tree_sitter.Parser.html)
