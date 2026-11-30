#!/usr/bin/env python3
"""CI comparison guards. No test execution, edits, or snapshot updates."""
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import sys

mode = sys.argv[1]
repo, experiment, output = map(lambda value: Path(value).resolve(), sys.argv[2:5])
runner = sys.argv[5] if len(sys.argv) > 5 else None
baseline_sha = 'f92e6f0463f7cd4d9cb3784acc98f473b7d605ce43a6d1537c4607d5fb99b375'
package_sha = '556afc1180346cc0eb22686efc1b9ce138a93b097f312f1302a9185ae75238f9'
source_path = repo / 'curriculum/src/test/test-challenges.js'
served_path = repo / 'tools/client-plugins/browser-scripts/dist/js/test-runner/9.0.1/index.js'
package_dir = repo / 'tools/client-plugins/browser-scripts/node_modules/@freecodecamp/curriculum-helpers'
assets_dir = repo / 'tools/client-plugins/browser-scripts/dist/js'
binary = Path(os.environ['CARGO_TARGET_DIR']) / 'release/fcc-rust-curriculum-runner'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def snapshots():
    return {str(file.relative_to(repo)): sha(file.read_bytes())
            for file in sorted((repo / 'curriculum').glob('**/__snapshots__/*'))
            if file.is_file() and 'node_modules' not in file.parts}


def tree_hashes(root):
    assert root.is_dir(), f'Missing asset/source directory: {root}'
    return {str(file.relative_to(root)): sha(file.read_bytes())
            for file in sorted(root.rglob('*')) if file.is_file()}


def immutable_inputs():
    # The portable source folder contains only checked-in source, scripts, and
    # documentation. Cargo target and all run output live under runner.temp.
    sources = tree_hashes(experiment)
    required = {'worker.mjs', 'loader.mjs', 'assertions.mjs', 'vitest-shim.mjs',
                'bootstrap.mjs', 'compare-results.py', 'ci-guard.py',
                'ci-compare.sh', 'ci-queue.mjs', 'runner/Cargo.toml', 'runner/Cargo.lock',
                'runner/src/main.rs'}
    assert required <= sources.keys(), 'Incomplete experimental runner sources'
    return {
        'experimentSources': sources,
        'runnerBinarySha256': sha(binary.read_bytes()),
        'builtBrowserAssets': tree_hashes(assets_dir),
        'installedHelperAssets': tree_hashes(package_dir / 'dist/test-runner'),
        'lockfileSha256': sha((repo / 'pnpm-lock.yaml').read_bytes()),
    }


def validate_queue(candidate):
    queue = candidate['queueOrdering']
    assert queue['reference'] == 'Vitest 4.1.12 BaseSequencer.sort'
    assert queue['referenceSource'] == 'vitest/dist/chunks/coverage.DM_a_rWm.js:48'
    assert queue['resultsCacheEnabled'] is False and queue['groupOrder'] == 0
    assert queue['projectOrder'] == ['@freecodecamp/curriculum', 'test']
    assert queue['withinProject'] == 'descending on-disk file size, then ascending file path'
    assert queue['dispatch'] == 'Shared FIFO queue consumed by three scheduler slots; no fixed file-to-worker assignment'
    assert 'tinyglobby 0.2.17' in queue['tieProvenance']
    assert 'not a portable tinyglobby sorting guarantee' in queue['tieProvenance']
    files = [row['file'] for row in candidate['results']]
    assert len(set(files)) == len(files) == 1139
    expected = []
    for file in files:
        # The scheduler uses this same current-checkout project assignment.
        content = file.startswith('src/test/blocks-generated/')
        path = (repo / 'curriculum' / file).resolve()
        assert path.is_relative_to(repo / 'curriculum')
        expected.append({'file': file, 'sizeBytes': path.stat().st_size,
                         'project': 'test' if content else '@freecodecamp/curriculum'})
    assert sum(row['project'] == 'test' for row in expected) == 1129
    expected.sort(key=lambda row: (row['project'] == 'test', -row['sizeBytes'], row['file']))
    for index, row in enumerate(expected):
        row['queueIndex'] = index
    assert queue['entries'] == expected, 'Recorded dispatch queue does not match this checkout'
    assert candidate['selectedFiles'] == [row['file'] for row in expected]
    for runner_name in ['vitest', 'rust']:
        proof = json.loads((output / f'{runner_name}-queue-proof.json').read_text())
        assert proof['matchesStableVitestSizeSort'] is True
        assert proof['vitestVersion'] == '4.1.12' and proof['tinyglobbyVersion'] == '0.2.17'
        assert proof['entries'] == expected, 'Hosted discovery tie order differs from the Rust queue'


def validate_snapshots(baseline, candidate):
    snapshot = baseline['snapshot']
    assert snapshot['matched'] == snapshot['total'] == 1
    assert snapshot['failure'] is False and snapshot['didUpdate'] is False
    for key in ['added', 'filesAdded', 'filesRemoved', 'filesUnmatched',
                'filesUpdated', 'unchecked', 'unmatched', 'updated']:
        assert snapshot[key] == 0, f'Vitest snapshot issue: {key}'
    assert snapshot['filesRemovedList'] == snapshot['uncheckedKeysByFile'] == []
    matched = 0
    for row in candidate['results']:
        snapshot = row['snapshot']
        assert Path(snapshot['filepath']).resolve() == (repo / 'curriculum' / row['file']).resolve()
        assert snapshot['fileDeleted'] is False
        assert snapshot['uncheckedKeys'] == []
        for key in ['added', 'unchecked', 'unmatched', 'updated']:
            assert snapshot[key] == 0, f'Rust snapshot issue: {key} in {row["file"]}'
        assert type(snapshot['matched']) is int and snapshot['matched'] >= 0
        matched += snapshot['matched']
    assert matched == 1, 'Rust must execute and match the existing schema snapshot exactly once'


def write_timing_summary():
    def elapsed(path):
        marker = 'Elapsed (wall clock) time (h:mm:ss or m:ss): '
        value = next(line.split(marker, 1)[1] for line in path.read_text().splitlines() if marker in line)
        seconds = 0
        for component in value.split(':'):
            seconds = seconds * 60 + float(component)
        return seconds
    setup = {name: elapsed(output / f'{name}.time.txt') for name in [
        'common-setup', 'rust-toolchain-install', 'rust-fetch', 'rust-build']}
    suites = {runner_name: elapsed(output / f'run-{index}-{runner_name}/time.txt')
              for index, runner_name in enumerate(os.environ['FCC_RUNNER_ORDER'].split(','), 1)}
    report = {
        'completePassingParity': True,
        'suiteCommandWallSeconds': suites,
        'preparationWallSeconds': setup,
        'rustPreparationWallSeconds': sum(setup[name] for name in setup if name.startswith('rust-')),
        'recordedSetupAndBothSuiteCommandsWallSeconds': sum(setup.values()) + sum(suites.values()),
        'scope': 'Suite commands include generation, collection, browser lifecycle and teardown. Preparation is separate. Recorded sum is not full job elapsed time: checkout, Node/pnpm/browser installation, guards and artifact upload also cost time.',
    }
    (output / 'timing-summary.json').write_text(json.dumps(report, indent=2) + '\n')


def check_source_assets():
    source = source_path.read_bytes()
    head = subprocess.check_output(['git', 'show', 'HEAD:curriculum/src/test/test-challenges.js'], cwd=repo)
    assert source == head, 'Working harness must equal the committed source loaded by Rust'
    assert sha((package_dir / 'package.json').read_bytes()) == package_sha, 'Helper package changed'
    assert sha((package_dir / 'dist/test-runner/index.js').read_bytes()) == baseline_sha
    assert sha(served_path.read_bytes()) == baseline_sha, 'Built helper must be the baseline for BOTH runs'
    assert os.environ.get('SHOW_UPCOMING_CHANGES') == 'true'
    assert os.environ.get('CURRICULUM_LOCALE') == 'english'
    assert all(name not in os.environ for name in [
        'FCC_PROFILE_BLOCKS', 'FCC_CHALLENGE_ID', 'FCC_BLOCK', 'FCC_SUPERBLOCK', 'RUST_COMPAT_FAIL'])
    return sha(source)


def quiescent():
    # Fail a contaminated pair; do not silently clear a VM and quote the next
    # attempt as if it had the same starting conditions.
    try:
        with socket.create_connection(('127.0.0.1', 8080), timeout=0.3):
            raise AssertionError('Port 8080 still has a listener')
    except ConnectionRefusedError:
        pass
    except TimeoutError as error:
        raise AssertionError('Cannot verify the test-server port is free') from error
    targets = {str(experiment / 'worker.mjs'), str(experiment / 'bootstrap.mjs'),
               os.environ['PUPPETEER_EXECUTABLE_PATH']}
    for proc in Path('/proc').glob('[0-9]*/cmdline'):
        try:
            args = proc.read_bytes().decode(errors='replace').split('\0')
        except (FileNotFoundError, PermissionError, ProcessLookupError):
            continue
        assert not targets.intersection(args), f'Surviving browser/adapter process: {proc.parent.name}'


if mode == 'prepare':
    quiescent()
    source_sha = check_source_assets()
    assert not (output / 'vitest.json').exists() and not (output / 'rust.json').exists()
    record = {
        'checkout': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip(),
        'sourceSha256': source_sha,
        'sourceRule': 'Working harness equals git show HEAD from this exact checkout; profile env unset',
        'helperPackageSha256': package_sha, 'baselineHelperSha256': baseline_sha,
        'chrome': os.environ['PUPPETEER_EXECUTABLE_PATH'],
        'order': os.environ['FCC_RUNNER_ORDER'], 'workers': 3,
        'expectedFiles': 1139, 'expectedTests': 62161,
        'snapshots': snapshots(),
        'immutableInputs': immutable_inputs(),
    }
    (output / 'manifest.json').write_text(json.dumps(record, indent=2) + '\n')
elif mode in ('before', 'after'):
    quiescent()
    manifest = json.loads((output / 'manifest.json').read_text())
    assert check_source_assets() == manifest['sourceSha256'], 'Harness changed between runs'
    assert snapshots() == manifest['snapshots'], 'Snapshot files were added, changed or removed'
    assert immutable_inputs() == manifest['immutableInputs'], 'Runner source, binary or browser assets changed'
    if mode == 'after':
        if runner == 'vitest':
            copy_root = repo / 'curriculum/src/test/stubs/js'
        elif runner == 'rust':
            report = json.loads((output / 'rust.json').read_text())
            metadata = report['bootstrapMetadata']
            assert metadata['helperHash'] == baseline_sha
            assert metadata['helperVersion'] == '9.0.1'
            copy_root = Path(metadata['assets']) / 'js'
        else:
            raise AssertionError('Unknown runner')
        assert tree_hashes(copy_root) == manifest['immutableInputs']['builtBrowserAssets'], 'Served browser assets differ from baseline'
elif mode == 'reports':
    baseline = json.loads((output / 'vitest.json').read_text())
    candidate = json.loads((output / 'rust.json').read_text())
    parity = json.loads((output / 'parity.json').read_text())
    assert baseline['success'] is True and candidate['success'] is True
    assert len(baseline['testResults']) == candidate['files'] == 1139
    assert baseline['numTotalTests'] == baseline['numPassedTests'] == 62161
    assert candidate['tests'] == candidate['passed'] == candidate['executed'] == 62161
    assert candidate['blocked'] == candidate['failed'] == 0
    assert candidate['subset'] is False
    assert candidate['workers'] == 3
    assert candidate['expectedFiles'] == candidate['discoveredFiles'] == candidate['filesPassed'] == len(candidate['selectedFiles']) == 1139
    assert candidate['expectedTests'] == 62161 and candidate['countValidation'] is True
    assert candidate['filters'] == candidate['explicitFiles'] == candidate['lifecycleErrors'] == []
    assert len(candidate['results']) == 1139
    for row in candidate['results']:
        assert row['status'] == 'passed' and row['collected'] is True
        assert row['declaredTests'] == row['passed'] == row['executed'] == row['testCallbackCalls'] == len(row['tests'])
        assert row['declaredTests'] > 0 and row['poolId'] in [1, 2, 3]
        assert row['failed'] == row['blocked'] == 0 and row['errors'] == []
        assert all(test['status'] == 'passed' and test['executed'] is True for test in row['tests'])
        assert all(test['errors'] == [] for test in row['tests'])
    validate_queue(candidate)
    validate_snapshots(baseline, candidate)
    assert parity['completePassingParity'] is True
    assert parity['allCandidateCallbacksExecuted'] is True
    assert parity['identities']['missingCount'] == parity['identities']['extraCount'] == 0
    assert parity['validationIssues'] == []
    write_timing_summary()
    print('Complete passing parity: 1139 files, 62161 cases, exact identities and outcomes')
else:
    raise AssertionError(f'Unknown guard mode {mode}')
