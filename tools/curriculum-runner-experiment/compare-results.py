#!/usr/bin/env python3
"""Compare exact Vitest/Rust test identity multisets; never deduplicate names."""
import argparse
from collections import Counter
import json
from pathlib import Path
import sys


def file_name(raw, curriculum):
    if not isinstance(raw, str) or not raw:
        raise ValueError(f"Missing/nonstring file name: {raw!r}")
    path = Path(raw)
    if path.is_absolute():
        try:
            return path.relative_to(curriculum).as_posix()
        except ValueError:
            return path.as_posix()  # External fixture names stay absolute.
    return path.as_posix()


def identity(file, case):
    ancestors = case.get("ancestorTitles")
    if not isinstance(ancestors, list) or not all(isinstance(x, str) for x in ancestors):
        raise ValueError(f"Invalid ancestorTitles in {file}: {ancestors!r}")
    title = case.get("title")
    full = case.get("fullName")
    if not isinstance(title, str) or not isinstance(full, str):
        raise ValueError(f"Missing exact title/fullName in {file}")
    # Do not remove the root suite, trim whitespace, replace separators or
    # reconstruct fullName. Both reporters must supply precisely the same names.
    return file, tuple(ancestors), title, full


def readable(key, count):
    result = {"file": key[0], "ancestorTitles": list(key[1]), "title": key[2],
              "fullName": key[3], "count": count}
    if len(key) == 5:
        result["status"] = key[4]
    return result


def diff(left, right, kind="test"):
    missing = left - right
    extra = right - left
    def rows(counter):
        if kind == "test":
            return [readable(key, count) for key, count in sorted(counter.items())]
        if kind == "file_status":
            return [{"file": key[0], "status": key[1], "count": count}
                    for key, count in sorted(counter.items())]
        return [{"file": key, "count": count} for key, count in sorted(counter.items())]
    return {"equivalent": not missing and not extra,
            "missingCount": sum(missing.values()), "extraCount": sum(extra.values()),
            "missingFromCandidate": rows(missing), "extraInCandidate": rows(extra)}


def compare(baseline, candidate):
    if not isinstance(candidate.get("repo"), str):
        raise ValueError("Candidate must record its absolute repo path")
    curriculum = Path(candidate["repo"]) / "curriculum"
    if not curriculum.is_absolute():
        raise ValueError("Candidate repo must be absolute")
    base_files, cand_files = Counter(), Counter()
    base_file_status, cand_file_status = Counter(), Counter()
    base_cases, cand_cases = Counter(), Counter()
    base_status, cand_status = Counter(), Counter()
    baseline_status_counts, candidate_status_counts = Counter(), Counter()
    issues = []
    executed = 0
    blocked = 0
    missing_execution_flag = 0
    for module in baseline["testResults"]:
        file = file_name(module.get("name"), curriculum)
        base_files[file] += 1
        base_file_status[(file, module.get("status"))] += 1
        for case in module["assertionResults"]:
            key = identity(file, case)
            status = case.get("status")
            if not isinstance(status, str):
                raise ValueError(f"Missing baseline status: {key!r}")
            base_cases[key] += 1
            base_status[(*key, status)] += 1
            baseline_status_counts[status] += 1
    for module in candidate["results"]:
        file = file_name(module.get("file"), curriculum)
        cand_files[file] += 1
        cand_file_status[(file, module.get("status"))] += 1
        for case in module["tests"]:
            key = identity(file, case)
            status = case.get("status")
            if not isinstance(status, str):
                raise ValueError(f"Missing candidate status: {key!r}")
            cand_cases[key] += 1
            cand_status[(*key, status)] += 1
            candidate_status_counts[status] += 1
            if case.get("executed") is True:
                executed += 1
            elif case.get("executed") is False:
                blocked += 1
            else:
                missing_execution_flag += 1

    baseline_count = sum(base_cases.values())
    candidate_count = sum(cand_cases.values())
    for label, actual, reported in [
        ("baseline numTotalTests", baseline_count, baseline.get("numTotalTests")),
        ("baseline numPassedTests", baseline_status_counts["passed"], baseline.get("numPassedTests")),
        ("baseline numFailedTests", baseline_status_counts["failed"], baseline.get("numFailedTests")),
        ("candidate tests", candidate_count, candidate.get("tests")),
        ("candidate files", sum(cand_files.values()), candidate.get("files")),
        ("candidate passed", candidate_status_counts["passed"], candidate.get("passed")),
        ("candidate failed", candidate_status_counts["failed"], candidate.get("failed")),
        ("candidate executed", executed, candidate.get("executed")),
        ("candidate blocked", blocked, candidate.get("blocked")),
    ]:
        if actual != reported:
            issues.append(f"{label}: counted {actual}, reported {reported!r}")
    if not candidate_count:
        issues.append("No candidate test cases")
    if missing_execution_flag:
        issues.append(f"{missing_execution_flag} candidate cases lack boolean executed flags")
    files = diff(base_files, cand_files, "file")
    cases = diff(base_cases, cand_cases)
    statuses = diff(base_status, cand_status)
    file_statuses = diff(base_file_status, cand_file_status, "file_status")
    equivalent = (files["equivalent"] and cases["equivalent"] and statuses["equivalent"]
                  and file_statuses["equivalent"] and not issues)
    all_executed = executed == candidate_count and not blocked and not missing_execution_flag
    passing_parity = (equivalent and all_executed
                     and candidate_status_counts["passed"] == candidate_count
                     and baseline.get("success") is True and candidate.get("success") is True)
    return {
        "schemaVersion": 1,
        "equivalent": equivalent,
        "completePassingParity": passing_parity,
        "allCandidateCallbacksExecuted": all_executed,
        "baseline": {"files": sum(base_files.values()), "tests": baseline_count,
                     "statusCounts": dict(baseline_status_counts), "success": baseline.get("success")},
        "candidate": {"files": sum(cand_files.values()), "tests": candidate_count,
                      "statusCounts": dict(candidate_status_counts), "executed": executed,
                      "blocked": blocked, "missingExecutionFlag": missing_execution_flag,
                      "success": candidate.get("success"), "subset": candidate.get("subset")},
        "files": files, "identities": cases, "statuses": statuses,
        "fileStatuses": file_statuses, "validationIssues": issues,
        "method": "Exact Counter comparison of (curriculum-relative file, ancestorTitles tuple, title, fullName); status is an additional Counter key. Only filesystem paths beneath the recorded curriculum root are made relative. External fixture paths remain absolute. Names and duplicate occurrences are preserved.",
        "limits": ["Identical passing identities are necessary but do not prove implementation equivalence; adverse-case compatibility checks are also required.",
                   "Blocked descendants are reported failed by the experimental runner. This may differ from Vitest pending statuses in intentionally failing fixtures; mismatches are reported without normalization."]
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    try:
        result = compare(json.loads(args.baseline.read_text()), json.loads(args.candidate.read_text()))
    except (ValueError, KeyError, TypeError, OSError) as error:
        result = {"equivalent": False, "completePassingParity": False,
                  "validationIssues": [f"Cannot compare malformed or incomplete reports: {error}"]}
    result["inputs"] = {"baseline": str(args.baseline.absolute()), "candidate": str(args.candidate.absolute())}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({key: result.get(key) for key in ["equivalent", "completePassingParity", "allCandidateCallbacksExecuted", "baseline", "candidate", "validationIssues"]}, indent=2))
    return 0 if result["completePassingParity"] else 1


if __name__ == "__main__":
    sys.exit(main())
