Full curriculum runner experiment

This temporary experiment compares the existing Vitest command with a Rust
scheduler executing the same JavaScript tests through Node adapters. Rust owns
file scheduling, suite/hook traversal, timeouts and result aggregation. It does
not rewrite challenge assertions or replace Chrome, Puppeteer, Joi, the parser,
builders, or the browser helper. All 1,139 files and 62,161 tests remain required,
including the 10 tooling files and the existing schema snapshot.

The adapter uses Vitest collection, assertion, spy and snapshot libraries. It
loads modules through a native Node loader with the locked TypeScript compiler,
instead of Vitest/Vite's normal module transformation path. Therefore this is
a comparison of these complete runner implementations, not a measurement of
the Rust language in isolation. Unsupported test APIs fail closed. The supported
API surface was checked against the current full corpus and local positive and
failure fixtures; this is an experiment, not a general Vitest replacement.

The workflow runs two hosted VMs. Each VM executes both full suites sequentially
with exactly three workers. The orders are Vitest then Rust and Rust then Vitest.
There is no sharding, benchmark subset, test result cache, profile instrumentation
enabled by environment, or snapshot update. No browser process is reused between
runs. The second run can benefit from OS filesystem caches; opposite orders expose
that effect, but two VMs are too few for strong performance conclusions.

Common dependency/build setup finishes before either suite. /usr/bin/time wraps
each complete command, including generated test files, collection, browser setup,
all tests and teardown. Rust toolchain installation, locked dependency fetching,
and a clean release compilation are timed separately. Report these costs alongside
suite wall time; do not describe suite-only improvement as total CI improvement.
Job elapsed time also includes ordinary Node/pnpm/browser setup, validation and
artifact upload. Per-file/callback durations overlap and must not be summed.

The Rust queue follows pinned Vitest 4.1.12's uncached project/size priority. A
metadata-only guard uses its tinyglobby 0.2.17 to verify equal-size discovery ties
on the actual hosted checkout. Slot assignment can still differ as files finish.
The original browser worker can retain global state between files; this experiment
does not add cleanup or alter tests to hide that existing behavior. All passing
identity, lifecycle, snapshot and count gates must hold before comparing timings.

The working curriculum harness must exactly match git show HEAD from the same
checkout, which is also the source loaded by the Rust adapter. Browser helper
9.0.1 must have the original baseline hash for both runners. Source, binary,
browser asset and snapshot hashes are checked before and after each run. Chrome
comes from Puppeteer's resolved executable, supplied through
PUPPETEER_EXECUTABLE_PATH; local filesystem cache paths are never required in CI.

Run through .github/workflows/curriculum-diagnostics.yml. Pull requests touching
the experiment run Rust comparison by default. Manual dispatch chooses rust
(default) or the older iframe experiment; the iframe jobs are manual-only.
Artifacts include full reports, exact identity comparison, queue proofs, source
and asset manifests, per-command timings, toolchain/build logs, environment and
vmstat samples. Failed or incomplete pairs are excluded from speed comparisons.
