#!/bin/bash
# Stands in for `cargo` on the probe's PATH (T-079). The pinned fork has no test-mode option yet, so this adds
# `--profile test` to the `cargo check` the fork starts when PROBE_TEST_MODE is set, and passes everything else
# through to the bundled cargo. It logs the command it runs, which the probe keeps with the run's stderr.
# macOS drops DYLD_LIBRARY_PATH when a protected program such as /bin/bash starts, so it is set again here.
export DYLD_LIBRARY_PATH="$PROBE_LIB"
extra=()
if [ -n "$PROBE_TEST_MODE" ] && [ "$1" = "check" ]; then extra=(--profile test); fi
echo "shim: cargo $* ${extra[*]}" >&2
exec "$PROBE_CARGO" "$@" "${extra[@]}"
