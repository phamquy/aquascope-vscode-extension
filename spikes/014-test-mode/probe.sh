#!/usr/bin/env bash
# T-079: analysing a crate checked in test mode (feature 014, D2, D3 and the spec's Appendix A).
#
#   bash spikes/014-test-mode/probe.sh
#
# Runs the pinned fork from the development bundle (`npm run dev-bundle`) with spike 002's trimmed toolchain,
# in the environment feature 003's runner sets, on copies of the fixture crates. The fork has no test-mode
# option yet, so cargo-shim.sh, first on PATH as `cargo`, adds `--profile test` to the fork's `cargo check`.
# HOME is kept, so cargo uses the user's own cache, which must hold serde_json, tokio with its macros, and
# itoa; CARGO_NET_OFFLINE stays set. Every run of the script works in a new folder, work/run-<time>, so its
# first builds are cold and nothing is deleted. Results: <run>/results/<case>.json (stdout), .log (stderr),
# summary.tsv (one line per run, with the compiled artifacts the run wrote) and, from report.py, report.txt.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
bundle="${PROBE_BUNDLE:-$repo/spikes/002-toolchain-bundling/work/dev-bundle}"
tc="$bundle/toolchain"
if [ ! -x "$tc/bin/cargo" ] || [ ! -x "$bundle/bin/cargo-aquascope" ]; then
  echo "no development bundle at $bundle; run npm run dev-bundle first" >&2
  exit 1
fi

run="$here/work/run-$(date +%Y%m%d-%H%M%S)"
copies="$run/copies"
targets="$run/targets"
results="$run/results"
shim="$run/shim"
mkdir -p "$copies" "$targets" "$results" "$shim"
cp "$here/cargo-shim.sh" "$shim/cargo"
printf 'case\tmode\texit\tms\twritten\n' > "$results/summary.tsv"

now_ms() { python3 -c 'import time; print(int(time.time() * 1000))'; }

path="$shim:$bundle/bin:$tc/bin:/usr/bin:/bin"
cargo_home="$HOME/.cargo"

# tool <case> <mode> <dir> <target> [args...]: `cargo <args>` in <dir>; <mode> is `usual` or `test`.
tool() {
  local case="$1" mode="$2" dir="$3" target="$4" start code written test_mode=""
  shift 4
  [ "$mode" = test ] && test_mode=1
  mkdir -p "$target"
  touch "$target/.probe-marker"
  start="$(now_ms)"
  set +e
  (cd "$dir" && env -i HOME="$HOME" CARGO_HOME="$cargo_home" PATH="$path" DYLD_LIBRARY_PATH="$tc/lib" \
    PROBE_LIB="$tc/lib" PROBE_CARGO="$tc/bin/cargo" PROBE_TEST_MODE="$test_mode" CARGO_NET_OFFLINE=true \
    RUSTC_WRAPPER= CARGO_ENCODED_RUSTFLAGS= CARGO_TARGET_DIR="$target" cargo "$@") \
    > "$results/$case.json" 2> "$results/$case.log" < /dev/null
  code=$?
  set -e
  # Compiled crates this run wrote: none means every dependency was reused.
  written="$(find "$target" -newer "$target/.probe-marker" -type f \( -name '*.rmeta' -o -name '*.rlib' -o -name '*.dylib' \) | wc -l | tr -d ' ')"
  printf '%s\t%s\t%s\t%s\t%s\n' "$case" "$mode" "$code" "$(( $(now_ms) - start ))" "$written" >> "$results/summary.tsv"
  echo "$case ($mode) exit=$code"
}

# permissions <case> <mode> <name> <file>: the analysis of the crate holding <file> in the copy <name>.
permissions() {
  tool "$1" "$2" "$copies/$3" "$targets/$3" aquascope --crate-of "$copies/$3/$4" permissions
}

cp -R "$repo/src/test/fixtures/projects/targets" "$copies/targets"
for f in bin-tests dev-deps dev-dep-small no-test-lib broken-test; do cp -R "$here/fixtures/$f" "$copies/$f"; done
# A single file in a crate of its own, as feature 003 writes one: the targets fixture's library file.
mkdir -p "$copies/single/src"
printf '[package]\nname = "single"\nversion = "0.1.0"\nedition = "2024"\n' > "$copies/single/Cargo.toml"
cp "$copies/targets/src/lib.rs" "$copies/single/src/lib.rs"

# Appendix A: a library, in the order usual, test, test, usual, test, which also shows whether cargo reuses
# a stale result when the two modes alternate in one build folder.
permissions lib-usual-1 usual targets src/lib.rs
permissions lib-test-1 test targets src/lib.rs
permissions lib-test-2 test targets src/lib.rs
permissions lib-usual-2 usual targets src/lib.rs
permissions lib-test-3 test targets src/lib.rs
# Appendix A: a binary with a test module.
permissions bin-usual usual bin-tests src/main.rs
permissions bin-test-1 test bin-tests src/main.rs
permissions bin-test-2 test bin-tests src/main.rs
# Appendix A: a single file, analysed with no --crate-of.
tool single-usual usual "$copies/single" "$targets/single" aquascope permissions
tool single-test test "$copies/single" "$targets/single" aquascope permissions

# D2, D3: dev-dependencies. The order a user's runs take: preload, the usual run, then the first and later
# test-mode runs, and the usual run again.
tool dev-deps-preload usual "$copies/dev-deps" "$targets/dev-deps" aquascope preload
permissions dev-deps-usual-1 usual dev-deps src/lib.rs
permissions dev-deps-test-1 test dev-deps src/lib.rs
permissions dev-deps-test-2 test dev-deps src/lib.rs
permissions dev-deps-usual-2 usual dev-deps src/lib.rs

# A library whose manifest says `test = false`.
permissions no-test-lib-usual usual no-test-lib src/lib.rs
permissions no-test-lib-test test no-test-lib src/lib.rs

# R4: a compile error inside the test module, and what cargo itself reports for it in each mode.
permissions broken-usual usual broken-test src/lib.rs
permissions broken-test test broken-test src/lib.rs
tool broken-check-usual usual "$copies/broken-test" "$targets/broken-check" check --message-format=json -p broken-test --lib
tool broken-check-test test "$copies/broken-test" "$targets/broken-check" check --message-format=json -p broken-test --lib

# A dev-dependency that resolves but was never downloaded: a cargo home that shares the user's index and
# links to every downloaded crate except itoa.
registry="$HOME/.cargo/registry"
if ls "$registry"/cache/*/itoa-* > /dev/null 2>&1; then
  home="$run/cargo-home"
  mkdir -p "$home/registry"
  ln -s "$registry/index" "$home/registry/index"
  for kind in cache src; do
    for source in "$registry/$kind"/*/; do
      name="$(basename "$source")"
      mkdir -p "$home/registry/$kind/$name"
      for entry in "$source"*; do
        case "$(basename "$entry")" in itoa-*) ;; *) ln -s "$entry" "$home/registry/$kind/$name/" ;; esac
      done
    done
  done
  cargo_home="$home"
  permissions not-downloaded-usual usual dev-dep-small src/lib.rs
  permissions not-downloaded-test test dev-dep-small src/lib.rs
  cargo_home="$HOME/.cargo"
else
  echo "itoa is not in the cargo cache; the not-downloaded case is skipped" >&2
fi

python3 -I "$here/report.py" "$results" | tee "$results/report.txt"
echo "results: $results"
