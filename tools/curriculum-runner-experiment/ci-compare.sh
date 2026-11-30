#!/usr/bin/env bash
# Run from the repository root after both runners' dependencies are built.
set -euo pipefail

repo="$PWD"
experiment="$repo/tools/curriculum-runner-experiment"
output="${FCC_COMPARISON_OUTPUT:?}"
binary="${CARGO_TARGET_DIR:?}/release/fcc-rust-curriculum-runner"
node_binary="$(command -v node)"
mkdir -p "$output"
test -x "$binary"
test -x "${PUPPETEER_EXECUTABLE_PATH:?}"
unset FCC_PROFILE_BLOCKS FCC_CHALLENGE_ID FCC_BLOCK FCC_SUPERBLOCK RUST_COMPAT_FAIL
# Both runtimes use their ordinary heap configuration; avoid a leftover local
# benchmark override. Any chosen future heap override must be identical here.
unset NODE_OPTIONS

case "${FCC_RUNNER_ORDER:?}" in
  vitest,rust|rust,vitest) ;;
  *) printf 'Invalid run order\n' >&2; exit 1 ;;
esac
IFS=',' read -r -a runners <<< "$FCC_RUNNER_ORDER"

{
  git rev-parse HEAD
  node --version
  pnpm --version
  cargo --version
  rustc --version
  "$PUPPETEER_EXECUTABLE_PATH" --version
  node -e 'console.log({ availableParallelism: require("node:os").availableParallelism(), heapLimitMiB: require("node:v8").getHeapStatistics().heap_size_limit / 1024 ** 2 })'
  lscpu
  free -h
} > "$output/environment.txt"

python3 "$experiment/ci-guard.py" prepare "$repo" "$experiment" "$output"
monitor_pid=''
cleanup() {
  if [[ -n "$monitor_pid" ]]; then
    kill "$monitor_pid" 2>/dev/null || true
    wait "$monitor_pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
result=0
sequence=0
for runner in "${runners[@]}"; do
  sequence=$((sequence + 1))
  run_dir="$output/run-$sequence-$runner"
  mkdir -p "$run_dir"
  python3 "$experiment/ci-guard.py" before "$repo" "$experiment" "$output"
  printf 'runner=%s\nsequence=%s\norder=%s\nworkers=3\n' \
    "$runner" "$sequence" "$FCC_RUNNER_ORDER" > "$run_dir/run.txt"
  vmstat -w -t 1 > "$run_dir/vmstat.log" &
  monitor_pid=$!

  # Generation, collection, browser startup, all tests and teardown are inside
  # /usr/bin/time for both commands. No Turbo test invocation/result cache.
  if [[ "$runner" == vitest ]]; then
    # Vitest accepts a snapshot mode here; the string "false" is truthy.
    command=(pnpm --filter=@freecodecamp/curriculum test
      --maxWorkers=3 --no-cache --update=none --reporter=default
      --reporter=json "--outputFile=$output/vitest.json")
  else
    command=("$binary" --repo "$repo" --node "$node_binary"
      --worker "$experiment/worker.mjs" --bootstrap "$experiment/bootstrap.mjs"
      --workers 3 --expected-files 1139 --expected-tests 62161
      --output "$output/rust.json")
  fi
  printf '%q ' "${command[@]}" > "$run_dir/command.txt"
  printf '\n' >> "$run_dir/command.txt"
  status=0
  /usr/bin/time -v -o "$run_dir/time.txt" \
    timeout --signal=TERM --kill-after=30s 15m "${command[@]}" \
    > "$run_dir/tests.log" 2>&1 || status=$?
  printf 'exit_status=%s\n' "$status" >> "$run_dir/run.txt"
  cleanup
  monitor_pid=''
  if [[ "$status" != 0 ]]; then result=1; fi

  # Run ordinary failing suites to completion, but never measure a second run
  # on a VM contaminated by a timeout or surviving browser/adapter processes.
  if [[ "$status" == 124 || "$status" == 137 ]]; then
    printf 'Timed out; pair is invalid and cannot be used for comparison\n' >&2
    exit 1
  fi
  python3 "$experiment/ci-guard.py" after "$repo" "$experiment" "$output" "$runner"
  node "$experiment/ci-queue.mjs" "$repo" "$output/$runner-queue-proof.json"
done

python3 "$experiment/compare-results.py" "$output/vitest.json" "$output/rust.json" \
  --output "$output/parity.json" || result=1
python3 "$experiment/ci-guard.py" reports "$repo" "$experiment" "$output" || result=1
exit "$result"
