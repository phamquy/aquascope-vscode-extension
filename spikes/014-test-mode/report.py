"""Summarises a run of probe.sh (T-079): one line per case, with the function bodies each analysis returned.

    python3 -I report.py <results folder>
"""
import json
import pathlib
import sys

results = pathlib.Path(sys.argv[1])


def bodies(case: str) -> str:
    """The bodies of a case's output as `line:steps/boundaries`, by the line each starts on, counted from 1."""
    text = (results / f"{case}.json").read_text()
    try:
        output = json.loads(text)
    except ValueError:
        return "no JSON" if text.strip() else "no output"
    if not isinstance(output, list):
        return "not a list"
    found = []
    for result in output:
        if "Ok" in result:
            ok = result["Ok"]
            found.append((ok["body_range"]["start"]["line"] + 1, f"{len(ok['steps'])}/{len(ok['boundaries'])}"))
        else:
            err = result.get("Err")
            found.append((0, "Err " + (err if isinstance(err, str) else ",".join(err))))
    return f"{len(found)} bodies: " + " ".join(f"{line}:{what}" for line, what in sorted(found))


def errors(case: str) -> str:
    """The first error line of a case's stderr, without the shim's own lines."""
    for line in (results / f"{case}.log").read_text().splitlines():
        if line.startswith("error"):
            return line[:160]
    return ""


def check_errors(case: str) -> str:
    """The compiler errors in a `cargo check --message-format=json` output, as `file:line`."""
    found = []
    for line in (results / f"{case}.json").read_text().splitlines():
        try:
            message = json.loads(line).get("message") or {}
        except ValueError:
            continue
        if message.get("level") == "error" and message.get("spans"):
            span = message["spans"][0]
            found.append(f"{span['file_name']}:{span['line_start']}")
    return f"{len(found)} compiler errors: " + " ".join(found)


rows = [line.split("\t") for line in (results / "summary.tsv").read_text().splitlines()[1:]]
print(f"{'case':<24}{'mode':<7}{'exit':<6}{'ms':<8}{'written':<9}output")
for case, mode, code, ms, written in rows:
    if "check" in case:
        output = check_errors(case)
    elif "preload" in case:
        output = ""
    else:
        output = bodies(case)
    error = errors(case)
    print(f"{case:<24}{mode:<7}{code:<6}{ms:<8}{written:<9}{output}{'  | ' + error if error else ''}")
