//! Experimental Rust scheduler. JS callbacks remain in an independently audited adapter.
//! No Vitest startTests/runFiles execution is delegated by this coordinator.
use serde_json::{json, Value};
use std::collections::{HashSet, VecDeque};
use std::env;
use std::fs::{self, File, OpenOptions};
use std::io::{BufRead, BufReader, BufWriter, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{mpsc, Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const IPC_GRACE_MS: u64 = 2_000;
const CONTROL_TIMEOUT_MS: u64 = 120_000;

#[derive(Clone)]
struct Options {
    repo: PathBuf,
    node: PathBuf,
    worker: PathBuf,
    bootstrap: PathBuf,
    output: PathBuf,
    workers: usize,
    filters: Vec<String>,
    explicit_files: Vec<String>,
    expected_files: usize,
    expected_tests: usize,
    log_dir: PathBuf,
}

impl Options {
    fn parse() -> Result<Self, String> {
        let mut args = env::args().skip(1);
        let mut fields = std::collections::HashMap::new();
        let mut filters = Vec::new();
        let mut explicit_files = Vec::new();
        while let Some(key) = args.next() {
            if key == "--help" {
                return Err("Usage: fcc-rust-curriculum-runner --repo ABS --node ABS --worker ABS --bootstrap ABS --output ABS [--workers 3] [--filter substring] [--file ABS|REL] [--expected-files 1139] [--expected-tests 62161]".into());
            }
            if ![
                "--repo",
                "--node",
                "--worker",
                "--bootstrap",
                "--output",
                "--workers",
                "--filter",
                "--file",
                "--expected-files",
                "--expected-tests",
            ]
            .contains(&key.as_str())
            {
                return Err(format!("Unknown argument {key}"));
            }
            let value = args
                .next()
                .ok_or_else(|| format!("Missing value for {key}"))?;
            if key == "--filter" {
                filters.push(value);
            } else if key == "--file" {
                explicit_files.push(value);
            } else if fields.insert(key.clone(), value).is_some() {
                return Err(format!("Duplicate {key}"));
            }
        }
        let path = |key: &str| -> Result<PathBuf, String> {
            let value = PathBuf::from(fields.get(key).ok_or_else(|| format!("Required {key}"))?);
            if !value.is_absolute() {
                return Err(format!("{key} must be absolute"));
            }
            Ok(value)
        };
        let output = path("--output")?;
        let log_dir = output.parent().unwrap().join(format!(
            "{}-logs",
            output.file_stem().unwrap().to_string_lossy()
        ));
        let number = |key: &str, default: usize| -> Result<usize, String> {
            fields
                .get(key)
                .map(|v| v.parse::<usize>().map_err(|_| format!("Invalid {key}")))
                .unwrap_or(Ok(default))
        };
        let result = Self {
            repo: path("--repo")?,
            node: path("--node")?,
            worker: path("--worker")?,
            bootstrap: path("--bootstrap")?,
            output,
            workers: number("--workers", 3)?,
            filters,
            explicit_files,
            expected_files: number("--expected-files", 1139)?,
            expected_tests: number("--expected-tests", 62161)?,
            log_dir,
        };
        if result.workers != 3 {
            return Err("This comparison is fixed to exactly 3 workers".into());
        }
        Ok(result)
    }
    fn subset(&self) -> bool {
        !self.filters.is_empty() || !self.explicit_files.is_empty()
    }
}

struct RpcProcess {
    child: Child,
    input: ChildStdin,
    responses: mpsc::Receiver<Result<Value, String>>,
    dead: bool,
    requests: usize,
    rpc_wall_ms: f64,
    ready: Value,
}

impl RpcProcess {
    fn spawn(mut command: Command, stderr_path: &Path) -> Result<Self, String> {
        let stderr = OpenOptions::new()
            .create(true)
            .append(true)
            .open(stderr_path)
            .map_err(|e| e.to_string())?;
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(stderr);
        let mut child = command.spawn().map_err(|e| format!("Spawn failed: {e}"))?;
        let input = child.stdin.take().unwrap();
        let output = child.stdout.take().unwrap();
        let (tx, responses) = mpsc::channel();
        thread::spawn(move || {
            for line in BufReader::new(output).lines() {
                let parsed = match line {
                    Ok(line) => serde_json::from_str::<Value>(&line).map_err(|e| {
                        format!(
                            "Non-protocol stdout ({e}): {}",
                            line.chars().take(500).collect::<String>()
                        )
                    }),
                    Err(e) => Err(format!("Read stdout: {e}")),
                };
                if tx.send(parsed).is_err() {
                    break;
                }
            }
        });
        let mut proc = Self {
            child,
            input,
            responses,
            dead: false,
            requests: 0,
            rpc_wall_ms: 0.0,
            ready: Value::Null,
        };
        let ready = proc.receive(CONTROL_TIMEOUT_MS)?;
        if ready.get("ok") != Some(&Value::Bool(true))
            || ready.get("ready") != Some(&Value::Bool(true))
        {
            return Err(format!("Invalid ready response: {ready}"));
        }
        // Preserve bootstrap fields without requiring a second startup request.
        proc.ready = ready;
        Ok(proc)
    }

    fn receive(&mut self, timeout_ms: u64) -> Result<Value, String> {
        let response = self
            .responses
            .recv_timeout(Duration::from_millis(timeout_ms));
        match response {
            Ok(Ok(value)) => Ok(value),
            Ok(Err(error)) => {
                self.kill();
                Err(error)
            }
            Err(error) => {
                self.kill();
                Err(format!(
                    "Worker response unavailable after {timeout_ms}ms: {error}"
                ))
            }
        }
    }

    fn request(&mut self, value: Value, timeout_ms: u64) -> Result<Value, String> {
        if self.dead {
            return Err("Worker already unavailable".into());
        }
        let start = Instant::now();
        let written = serde_json::to_writer(&mut self.input, &value)
            .map_err(|e| e.to_string())
            .and_then(|_| self.input.write_all(b"\n").map_err(|e| e.to_string()))
            .and_then(|_| self.input.flush().map_err(|e| e.to_string()));
        if let Err(error) = written {
            self.kill();
            return Err(format!("Write request: {error}"));
        }
        self.requests += 1;
        let result = self.receive(timeout_ms);
        self.rpc_wall_ms += start.elapsed().as_secs_f64() * 1000.0;
        if result
            .as_ref()
            .is_ok_and(|response| response.get("fatal") == Some(&Value::Bool(true)))
        {
            self.kill();
        }
        result
    }

    fn kill(&mut self) {
        if !self.dead {
            self.dead = true;
            let _ = self.child.kill();
            let _ = self.child.wait();
        }
    }

    fn shutdown(&mut self) -> Result<(), String> {
        if self.dead {
            return Err("Worker was killed before shutdown".into());
        }
        let response = self.request(json!({"op":"shutdown"}), CONTROL_TIMEOUT_MS)?;
        response_ok(&response)?;
        let start = Instant::now();
        loop {
            match self.child.try_wait().map_err(|e| e.to_string())? {
                Some(status) => {
                    self.dead = true;
                    return if status.success() {
                        Ok(())
                    } else {
                        Err(format!("Worker exited {status}"))
                    };
                }
                None if start.elapsed() > Duration::from_secs(15) => {
                    self.kill();
                    return Err("Worker did not exit after shutdown".into());
                }
                None => thread::sleep(Duration::from_millis(10)),
            }
        }
    }
}

impl Drop for RpcProcess {
    fn drop(&mut self) {
        self.kill();
    }
}

fn response_ok(value: &Value) -> Result<(), String> {
    if value.get("ok") == Some(&Value::Bool(true)) {
        Ok(())
    } else {
        Err(value
            .get("error")
            .map(Value::to_string)
            .unwrap_or_else(|| format!("Invalid response {value}")))
    }
}

#[derive(Clone, Debug)]
struct Hook {
    id: String,
    timeout_ms: u64,
}

#[derive(Clone, Debug)]
struct Tree {
    id: String,
    name: String,
    kind: String,
    is_file: bool,
    timeout_ms: u64,
    before_all: Vec<Hook>,
    after_all: Vec<Hook>,
    before_each: Vec<Hook>,
    after_each: Vec<Hook>,
    children: Vec<Tree>,
}

fn timeout(v: Option<&Value>, default: u64) -> Result<u64, String> {
    match v {
        None | Some(Value::Null) => Ok(default),
        Some(value) => value
            .as_u64()
            .filter(|n| *n > 0)
            .ok_or_else(|| format!("Unsupported non-positive or noninteger timeout {value}")),
    }
}

impl Tree {
    fn parse(value: &Value, ids: &mut HashSet<String>) -> Result<Self, String> {
        let text = |key: &str| {
            value
                .get(key)
                .and_then(Value::as_str)
                .map(str::to_owned)
                .ok_or_else(|| format!("Tree missing string {key}"))
        };
        let id = text("id")?;
        if !ids.insert(id.clone()) {
            return Err(format!("Duplicate tree ID {id}"));
        }
        let kind = text("type")?;
        if kind != "suite" && kind != "test" {
            return Err(format!("Unsupported node type {kind}"));
        }
        if let Some(mode) = value.get("mode").and_then(Value::as_str) {
            if mode != "run" && mode != "queued" {
                return Err(format!("Unsupported mode {mode} for {id}"));
            }
        }
        // The collector expands .each declarations into ordinary test/suite nodes.
        for flag in ["concurrent", "shuffle", "fails", "fixtures"] {
            if value
                .get(flag)
                .is_some_and(|v| v != &Value::Bool(false) && !v.is_null())
            {
                return Err(format!("Unsupported {flag} for {id}"));
            }
        }
        for flag in ["retry", "repeats"] {
            if value
                .get(flag)
                .is_some_and(|v| v != &json!(0) && !v.is_null())
            {
                return Err(format!("Unsupported {flag} for {id}"));
            }
        }
        let hooks = value.get("hooks");
        let read_hooks = |key: &str| -> Result<Vec<Hook>, String> {
            let Some(values) = hooks.and_then(|v| v.get(key)) else {
                return Ok(vec![]);
            };
            let values = values
                .as_array()
                .ok_or_else(|| format!("Invalid hook list {key}"))?;
            values
                .iter()
                .map(|v| {
                    Ok(Hook {
                        id: v
                            .get("id")
                            .and_then(Value::as_str)
                            .ok_or_else(|| "Hook missing ID".to_string())?
                            .to_owned(),
                        timeout_ms: timeout(v.get("timeoutMs"), 60_000)?,
                    })
                })
                .collect()
        };
        for key in ["aroundAll", "aroundEach"] {
            if hooks
                .and_then(|v| v.get(key))
                .and_then(Value::as_array)
                .is_some_and(|v| !v.is_empty())
            {
                return Err(format!("Unsupported {key}"));
            }
        }
        let children = match value.get("children") {
            Some(Value::Array(items)) => items
                .iter()
                .map(|v| Self::parse(v, ids))
                .collect::<Result<Vec<_>, _>>()?,
            None => vec![],
            _ => return Err("Tree children must be array".into()),
        };
        if kind == "test" && !children.is_empty() {
            return Err("Test node has children".into());
        }
        Ok(Self {
            id,
            name: text("name")?,
            kind,
            is_file: false,
            timeout_ms: timeout(value.get("timeoutMs"), 30_000)?,
            before_all: read_hooks("beforeAll")?,
            after_all: read_hooks("afterAll")?,
            before_each: read_hooks("beforeEach")?,
            after_each: read_hooks("afterEach")?,
            children,
        })
    }
    fn count(&self) -> usize {
        if self.kind == "test" {
            1
        } else {
            self.children.iter().map(Self::count).sum()
        }
    }
}

struct Scheduler<'a> {
    proc: &'a mut RpcProcess,
    tests: Vec<Value>,
    errors: Vec<Value>,
    hook_calls: usize,
    test_calls: usize,
    callback_ms: f64,
}

impl Scheduler<'_> {
    fn control(&mut self, value: Value) -> Result<Value, String> {
        let result = self.proc.request(value, CONTROL_TIMEOUT_MS)?;
        response_ok(&result)?;
        Ok(result)
    }
    fn call(&mut self, hook: &Hook, is_test: bool) -> Result<Option<Hook>, String> {
        if is_test {
            self.test_calls += 1;
        } else {
            self.hook_calls += 1;
        }
        let result = self.proc.request(
            json!({"op":"call", "id":hook.id,"timeoutMs":hook.timeout_ms}),
            hook.timeout_ms.saturating_add(IPC_GRACE_MS),
        )?;
        self.callback_ms += result
            .get("durationMs")
            .and_then(Value::as_f64)
            .unwrap_or(0.0);
        response_ok(&result)?;
        Ok(result
            .get("cleanupId")
            .and_then(Value::as_str)
            .map(|id| Hook {
                id: id.to_owned(),
                timeout_ms: hook.timeout_ms,
            }))
    }
    fn hooks(&mut self, hooks: &[Hook], reverse: bool) -> Result<Vec<Hook>, String> {
        let mut cleanups = Vec::new();
        let ordered: Vec<_> = if reverse {
            hooks.iter().rev().collect()
        } else {
            hooks.iter().collect()
        };
        for hook in ordered {
            if let Some(cleanup) = self.call(hook, false)? {
                cleanups.push(cleanup);
            }
        }
        Ok(cleanups)
    }
    fn cleanups(&mut self, cleanups: Vec<Hook>) -> Result<(), String> {
        // The checked-in configuration uses Vitest's default sequence.hooks="stack".
        for cleanup in cleanups.into_iter().rev() {
            if self.call(&cleanup, false)?.is_some() {
                return Err("Cleanup returned another cleanup".into());
            }
        }
        Ok(())
    }
    fn block(&mut self, node: &Tree, ancestors: &[String], reason: &str) {
        if node.kind == "test" {
            self.tests.push(json!({"id":node.id,"title":node.name,"ancestorTitles":ancestors,"fullName":full_name(ancestors,&node.name),"status":"failed","executed":false,"durationMs":0,"errors":[reason]}));
        } else {
            let mut nested = ancestors.to_vec();
            if !node.is_file {
                nested.push(node.name.clone());
            }
            for child in &node.children {
                self.block(child, &nested, reason);
            }
        }
    }
    fn test(&mut self, node: &Tree, ancestors: &[String], before: &[Hook], after: &[Hook]) {
        if self.proc.dead {
            self.block(
                node,
                ancestors,
                "Worker became unavailable; test callback was not executed",
            );
            return;
        }
        let start = Instant::now();
        let mut errors = Vec::<String>::new();
        let mut executed = false;
        let mut cleanups = Vec::new();
        let begin = self.control(json!({"op":"beginTest","testId":node.id}));
        if let Err(error) = begin {
            errors.push(error);
        }
        if errors.is_empty() {
            match self.hooks(before, false) {
                Ok(list) => cleanups = list,
                Err(error) => errors.push(error),
            }
        }
        if errors.is_empty() {
            executed = true;
            match self.call(
                &Hook {
                    id: node.id.clone(),
                    timeout_ms: node.timeout_ms,
                },
                true,
            ) {
                Ok(Some(_)) => errors.push("Unsupported test callback returning cleanup".into()),
                Ok(None) => (),
                Err(error) => errors.push(error),
            }
        }
        // Assertion accounting must happen before afterEach, matching onAfterTryTask.
        if !self.proc.dead {
            if let Err(error) = self.control(json!({"op":"endTest","testId":node.id,"failed":!errors.is_empty(),"executed":executed,"validateAssertions":errors.is_empty()})) { errors.push(error); }
        }
        if !self.proc.dead {
            // Already flattened in inner-to-outer reverse registration order.
            // Vitest puts afterEach and returned beforeEach cleanups in one try;
            // an afterEach failure skips those returned cleanup callbacks.
            if let Err(error) = self
                .hooks(after, false)
                .and_then(|_| self.cleanups(cleanups))
            {
                errors.push(error);
            }
        }
        if !self.proc.dead {
            if let Err(error) = self
                .control(json!({"op":"finishTest","testId":node.id,"failed":!errors.is_empty()}))
            {
                errors.push(error);
            }
        }
        self.tests.push(json!({"id":node.id,"title":node.name,"ancestorTitles":ancestors,"fullName":full_name(ancestors,&node.name),"status":if errors.is_empty(){"passed"}else{"failed"},"executed":executed,"durationMs":start.elapsed().as_secs_f64()*1000.0,"errors":errors}));
    }
    fn suite(&mut self, node: &Tree, ancestors: &[String], before: &[Hook], after: &[Hook]) {
        if node.kind == "test" {
            self.test(node, ancestors, before, after);
            return;
        }
        if self.proc.dead {
            self.block(
                node,
                ancestors,
                "Worker became unavailable; suite was not executed",
            );
            return;
        }
        let first_result = self.tests.len();
        let mut nested = ancestors.to_vec();
        if !node.is_file {
            nested.push(node.name.clone());
        }
        let mut inherited_before = before.to_vec();
        inherited_before.extend(node.before_each.iter().cloned());
        let mut inherited_after: Vec<_> = node.after_each.iter().rev().cloned().collect();
        inherited_after.extend_from_slice(after);
        let mut cleanups = vec![];
        match self.hooks(&node.before_all, false) {
            Ok(list) => {
                cleanups = list;
                for child in &node.children {
                    self.suite(child, &nested, &inherited_before, &inherited_after);
                }
            }
            Err(error) => {
                self.errors
                    .push(json!({"scope":node.id,"phase":"beforeAll","error":error}));
                for child in &node.children {
                    self.block(child, &nested, &format!("beforeAll failed: {error}"));
                }
            }
        }
        let teardown = if self.proc.dead && node.after_all.is_empty() && cleanups.is_empty() {
            // No teardown callback was omitted; keep earlier successful tests
            // intact instead of retroactively failing the whole root suite.
            Ok(())
        } else if self.proc.dead {
            Err("Worker unavailable during afterAll".into())
        } else {
            self.hooks(&node.after_all, true)
                .and_then(|_| self.cleanups(cleanups))
        };
        if let Err(error) = teardown {
            self.errors
                .push(json!({"scope":node.id,"phase":"afterAll","error":error}));
            for result in &mut self.tests[first_result..] {
                result["status"] = json!("failed");
                result["errors"]
                    .as_array_mut()
                    .unwrap()
                    .push(json!(format!("afterAll failed: {error}")));
            }
        }
    }
}

fn full_name(ancestors: &[String], title: &str) -> String {
    if title.is_empty() {
        // Match the JSON reporter's explicit empty-title branch.
        return ancestors.join(" ");
    }
    ancestors
        .iter()
        .map(String::as_str)
        .chain(std::iter::once(title))
        .collect::<Vec<_>>()
        .join(" ")
}

fn collect_files(path: &Path, root: &Path, output: &mut Vec<String>) -> Result<(), String> {
    for entry in fs::read_dir(path).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if entry.file_type().map_err(|e| e.to_string())?.is_dir() {
            if ["node_modules", "dist", ".git", ".cache", "coverage"].contains(&name.as_str()) {
                continue;
            }
            collect_files(&entry.path(), root, output)?;
        } else {
            let is_test = ["js", "mjs", "cjs", "ts", "mts", "cts", "jsx", "tsx"]
                .iter()
                .any(|ext| {
                    name.ends_with(&format!(".test.{ext}"))
                        || name.ends_with(&format!(".spec.{ext}"))
                });
            if is_test {
                output.push(
                    entry
                        .path()
                        .strip_prefix(root)
                        .unwrap()
                        .to_string_lossy()
                        .replace('\\', "/"),
                );
            }
        }
    }
    Ok(())
}

fn content_file(file: &str) -> bool {
    file.starts_with("src/test/blocks-generated/")
}

fn order_files_for_uncached_vitest(
    files: &mut Vec<String>,
    curriculum: &Path,
) -> Result<Value, String> {
    let mut sizes = std::collections::HashMap::new();
    for file in files.iter() {
        let path = curriculum.join(file);
        let metadata = fs::metadata(&path)
            .map_err(|e| format!("Cannot stat queued file {}: {e}", path.display()))?;
        if !metadata.is_file() {
            return Err(format!("Queued path is not a file: {}", path.display()));
        }
        sizes.insert(file.clone(), metadata.len());
    }
    // Vitest 4.1.12 BaseSequencer: groupOrder, project name, isolation,
    // then descending file size when --no-cache supplies no prior results.
    // Both projects have groupOrder 0; their names sort tooling before content.
    // Stable discovery ties were verified against installed tinyglobby 0.2.17
    // for all 1,139 current files: lexicographic paths within each project.
    files.sort_by(|a, b| {
        content_file(a)
            .cmp(&content_file(b))
            .then_with(|| sizes[b].cmp(&sizes[a]))
            .then_with(|| a.cmp(b))
    });
    let entries = files
        .iter()
        .enumerate()
        .map(|(index, file)| {
            json!({"queueIndex":index,"file":file,"sizeBytes":sizes[file],"project":if content_file(file){"test"}else{"@freecodecamp/curriculum"}})
        })
        .collect::<Vec<_>>();
    Ok(json!({
        "reference":"Vitest 4.1.12 BaseSequencer.sort",
        "referenceSource":"vitest/dist/chunks/coverage.DM_a_rWm.js:48",
        "resultsCacheEnabled":false,
        "groupOrder":0,
        "projectOrder":["@freecodecamp/curriculum","test"],
        "withinProject":"descending on-disk file size, then ascending file path",
        "tieProvenance":"Installed tinyglobby 0.2.17 with Vitest glob options produced lexicographic discovery order for all 1139 current files; stable size-sort matched this tie order exactly. This is observed current-checkout behavior, not a portable tinyglobby sorting guarantee.",
        "dispatch":"Shared FIFO queue consumed by three scheduler slots; no fixed file-to-worker assignment",
        "entries":entries
    }))
}

fn spawn_worker(
    options: &Options,
    pool: usize,
    project: &str,
    endpoint: &str,
) -> Result<RpcProcess, String> {
    let mut command = Command::new(&options.node);
    command
        .arg(&options.worker)
        .args(["--repo"])
        .arg(&options.repo)
        .args(["--pool-id", &pool.to_string(), "--project", project]);
    command
        .current_dir(options.repo.join("curriculum"))
        .env("PUPPETEER_WS_ENDPOINT", endpoint)
        .env("VITEST_POOL_ID", pool.to_string());
    RpcProcess::spawn(
        command,
        &options.log_dir.join(format!("worker-{pool}-{project}.log")),
    )
}

fn execute_file(proc: &mut RpcProcess, file: &str, pool: usize) -> Value {
    let start = Instant::now();
    let request_before = proc.requests;
    let rpc_before = proc.rpc_wall_ms;
    let collection = Instant::now();
    let response = proc.request(json!({"op":"collect","file":file}), CONTROL_TIMEOUT_MS);
    let collection_ms = collection.elapsed().as_secs_f64() * 1000.0;
    let fail = |error: String| json!({"file":file,"poolId":pool,"status":"failed","durationMs":start.elapsed().as_secs_f64()*1000.0,"collectDurationMs":collection_ms,"tests":[],"errors":[error],"collected":false});
    let response = match response {
        Ok(v) => v,
        Err(error) => return fail(error),
    };
    if let Err(error) = response_ok(&response) {
        return fail(error);
    }
    if response
        .get("hookSequence")
        .and_then(Value::as_str)
        .is_some_and(|sequence| sequence != "stack")
    {
        return fail("Only sequence.hooks=stack is supported".into());
    }
    let mut tree = match response
        .get("tree")
        .ok_or("Missing tree".to_string())
        .and_then(|v| Tree::parse(v, &mut HashSet::new()))
    {
        Ok(tree) => tree,
        Err(error) => return fail(error),
    };
    // Vitest's JSON reporter walks task.suite ancestors, which do not include
    // the File root. Keep root hooks but do not put its name in test identities.
    tree.is_file = true;
    let declared = response.get("testCount").and_then(Value::as_u64);
    if declared != Some(tree.count() as u64) {
        return fail(format!(
            "Tree count {} != adapter count {declared:?}",
            tree.count()
        ));
    }
    if tree.count() == 0 {
        return fail("No tests in file (passWithNoTests is false)".into());
    }
    let execution_start = Instant::now();
    let mut scheduler = Scheduler {
        proc,
        tests: vec![],
        errors: vec![],
        hook_calls: 0,
        test_calls: 0,
        callback_ms: 0.0,
    };
    scheduler.suite(&tree, &[], &[], &[]);
    let mut snapshot = Value::Null;
    if !scheduler.proc.dead {
        match scheduler.control(json!({"op":"finishFile"})) {
            Ok(response) => match response.get("snapshot").filter(|v| v.is_object()) {
                Some(value) => snapshot = value.clone(),
                None => scheduler.errors.push(json!({"phase":"finishFile","error":"Missing snapshot result from successful finishFile"})),
            },
            Err(error) => scheduler
                .errors
                .push(json!({"phase":"finishFile","error":error})),
        }
    }
    let failed = scheduler
        .tests
        .iter()
        .filter(|t| t["status"] != "passed")
        .count();
    let executed = scheduler
        .tests
        .iter()
        .filter(|t| t["executed"] == true)
        .count();
    json!({"file":file,"poolId":pool,"project":if content_file(file){"content"}else{"tooling"},"status":if failed==0 && scheduler.errors.is_empty() && executed==tree.count(){"passed"}else{"failed"},"durationMs":start.elapsed().as_secs_f64()*1000.0,"collectDurationMs":collection_ms,"executionDurationMs":execution_start.elapsed().as_secs_f64()*1000.0,"declaredTests":declared,"collected":true,"passed":scheduler.tests.len()-failed,"failed":failed,"executed":executed,"blocked":scheduler.tests.len()-executed,"testCallbackCalls":scheduler.test_calls,"hookCallbackCalls":scheduler.hook_calls,"adapterCallbackMs":scheduler.callback_ms,"rpcRequests":scheduler.proc.requests-request_before,"rpcWallMs":scheduler.proc.rpc_wall_ms-rpc_before,"snapshot":snapshot,"tests":scheduler.tests,"errors":scheduler.errors})
}

fn command_timeout(command: &mut Command, timeout_secs: u64) -> Result<(), String> {
    let mut child = command.spawn().map_err(|e| e.to_string())?;
    let start = Instant::now();
    loop {
        match child.try_wait().map_err(|e| e.to_string())? {
            Some(status) => {
                return if status.success() {
                    Ok(())
                } else {
                    Err(format!("Command exited {status}"))
                }
            }
            None if start.elapsed() > Duration::from_secs(timeout_secs) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("Command timed out".into());
            }
            None => thread::sleep(Duration::from_millis(20)),
        }
    }
}

fn run(options: &Options, start: Instant) -> Result<Value, String> {
    fs::create_dir_all(&options.log_dir).map_err(|e| e.to_string())?;
    let generation_start = Instant::now();
    let generation_log =
        File::create(options.log_dir.join("generation.log")).map_err(|e| e.to_string())?;
    let mut generation = Command::new(&options.node);
    generation
        .args(["--import"])
        .arg(options.repo.join("node_modules/tsx/dist/loader.mjs"))
        .arg("./src/test/utils/generate-block-tests.ts")
        .current_dir(options.repo.join("curriculum"))
        .stdout(generation_log.try_clone().map_err(|e| e.to_string())?)
        .stderr(generation_log);
    command_timeout(&mut generation, 120)?;
    let generation_ms = generation_start.elapsed().as_secs_f64() * 1000.0;
    let mut files = vec![];
    let curriculum = options.repo.join("curriculum");
    collect_files(&curriculum, &curriculum, &mut files)?;
    let discovered_files = files.len();
    if !options.subset() && discovered_files != options.expected_files {
        return Err(format!(
            "Discovered {discovered_files} files; expected {}",
            options.expected_files
        ));
    }
    if !options.explicit_files.is_empty() {
        files.clear();
        for file in &options.explicit_files {
            let given = PathBuf::from(file);
            let absolute = if given.is_absolute() {
                given
            } else {
                curriculum.join(given)
            };
            let canonical = fs::canonicalize(&absolute)
                .map_err(|e| format!("Explicit file {}: {e}", absolute.display()))?;
            if !canonical.is_file() {
                return Err(format!(
                    "Explicit file is not a file: {}",
                    canonical.display()
                ));
            }
            files.push(
                canonical
                    .strip_prefix(&curriculum)
                    .unwrap_or(&canonical)
                    .to_string_lossy()
                    .to_string(),
            );
        }
        let mut seen = HashSet::new();
        if files.iter().any(|f| !seen.insert(f.clone())) {
            return Err("Repeated explicit file".into());
        }
    }
    if !options.filters.is_empty() {
        files.retain(|file| options.filters.iter().any(|filter| file.contains(filter)));
    }
    if files.is_empty() {
        return Err("No selected files".into());
    }
    let queue_ordering = order_files_for_uncached_vitest(&mut files, &curriculum)?;
    let selected_files = files.clone();
    let setup_start = Instant::now();
    let mut command = Command::new(&options.node);
    command
        .arg(&options.bootstrap)
        .arg("--repo")
        .arg(&options.repo)
        .arg("--scratch")
        .arg(options.log_dir.join("bootstrap-scratch"))
        .current_dir(&curriculum);
    let mut bootstrap = RpcProcess::spawn(command, &options.log_dir.join("bootstrap.log"))?;
    let bootstrap_metadata = bootstrap.ready.clone();
    let endpoint = bootstrap
        .ready
        .get("endpoint")
        .and_then(Value::as_str)
        .ok_or("Bootstrap missing endpoint")?
        .to_owned();
    let setup_ms = setup_start.elapsed().as_secs_f64() * 1000.0;
    let queue = Arc::new(Mutex::new(VecDeque::from(files)));
    let results = Arc::new(Mutex::new(Vec::<Value>::new()));
    let lifecycle_errors = Arc::new(Mutex::new(Vec::<Value>::new()));
    let file_log = Arc::new(Mutex::new(BufWriter::new(
        File::create(options.output.with_extension("files.jsonl")).map_err(|e| e.to_string())?,
    )));
    let execution_start = Instant::now();
    let mut handles = vec![];
    for pool in 1..=options.workers {
        let options = options.clone();
        let queue = queue.clone();
        let results = results.clone();
        let file_log = file_log.clone();
        let endpoint = endpoint.clone();
        let lifecycle_errors = lifecycle_errors.clone();
        handles.push(thread::spawn(move || {
            let mut persistent: Option<RpcProcess> = None;
            loop {
                let Some(file) = queue.lock().unwrap().pop_front() else { break; };
                let mut result;
                if content_file(&file) {
                    if persistent.as_ref().is_some_and(|p|p.dead) { persistent = None; }
                    if persistent.is_none() {
                        match spawn_worker(&options,pool,"content",&endpoint) {
                            Ok(proc) => persistent=Some(proc),
                            Err(error) => { result=json!({"file":file,"status":"failed","tests":[],"errors":[error],"collected":false}); save_result(&result,&results,&file_log);continue; }
                        }
                    }
                    result=execute_file(persistent.as_mut().unwrap(),&file,pool);
                    // Failed collection/unsupported semantics may leave a dirty collector; do not reuse it.
                    if result["collected"] != true { persistent=None; }
                } else {
                    result = match spawn_worker(&options,pool,"tooling",&endpoint) {
                        Ok(mut proc) => {
                            let mut row=execute_file(&mut proc,&file,pool);
                            if let Err(error)=proc.shutdown() { row["status"]=json!("failed");row["errors"].as_array_mut().unwrap().push(json!(error)); }
                            row
                        }
                        Err(error) => json!({"file":file,"status":"failed","tests":[],"errors":[error],"collected":false}),
                    };
                }
                result["completedAtEpochMs"]=json!(epoch_ms());
                save_result(&result,&results,&file_log);
            }
            if let Some(mut proc)=persistent {
                if let Err(error)=proc.shutdown() { lifecycle_errors.lock().unwrap().push(json!({"poolId":pool,"error":error})); }
            }
        }));
    }
    for handle in handles {
        if handle.join().is_err() {
            lifecycle_errors
                .lock()
                .unwrap()
                .push(json!({"error":"Scheduler thread panicked"}));
        }
    }
    let execution_ms = execution_start.elapsed().as_secs_f64() * 1000.0;
    let teardown_start = Instant::now();
    if let Err(error) = bootstrap.shutdown() {
        lifecycle_errors
            .lock()
            .unwrap()
            .push(json!({"phase":"bootstrap teardown","error":error}));
    }
    let teardown_ms = teardown_start.elapsed().as_secs_f64() * 1000.0;
    let mut results = Arc::try_unwrap(results)
        .map_err(|_| "Results still shared")?
        .into_inner()
        .unwrap();
    results.sort_by(|a, b| a["file"].as_str().cmp(&b["file"].as_str()));
    let lifecycle_errors = lifecycle_errors.lock().unwrap().clone();
    let tests: usize = results
        .iter()
        .map(|r| r["tests"].as_array().map_or(0, Vec::len))
        .sum();
    let executed: usize = results
        .iter()
        .map(|r| {
            r["tests"]
                .as_array()
                .map_or(0, |t| t.iter().filter(|t| t["executed"] == true).count())
        })
        .sum();
    let passed: usize = results
        .iter()
        .map(|r| {
            r["tests"]
                .as_array()
                .map_or(0, |t| t.iter().filter(|t| t["status"] == "passed").count())
        })
        .sum();
    let files_passed = results.iter().filter(|r| r["status"] == "passed").count();
    let count_ok = options.subset()
        || (tests == options.expected_tests && results.len() == options.expected_files);
    let success = count_ok
        && files_passed == selected_files.len()
        && executed == tests
        && passed == tests
        && lifecycle_errors.is_empty();
    Ok(
        json!({"schemaVersion":1,"experiment":"Rust schedules original JavaScript test callbacks","success":success,"subset":options.subset(),"workers":options.workers,"repo":options.repo,"node":options.node,"worker":options.worker,"bootstrap":options.bootstrap,"bootstrapMetadata":bootstrap_metadata,"queueOrdering":queue_ordering,"filters":options.filters,"explicitFiles":options.explicit_files,"expectedTests":options.expected_tests,"expectedFiles":options.expected_files,"discoveredFiles":discovered_files,"selectedFiles":selected_files,"files":results.len(),"filesPassed":files_passed,"tests":tests,"passed":passed,"failed":tests-passed,"executed":executed,"blocked":tests-executed,"countValidation":count_ok,"wallSeconds":start.elapsed().as_secs_f64(),"phases":{"generationMs":generation_ms,"bootstrapSetupMs":setup_ms,"workersIncludingLaunchAndShutdownMs":execution_ms,"bootstrapTeardownMs":teardown_ms},"lifecycleErrors":lifecycle_errors,"results":results,"limitations":["Experimental runner; complete identity and adverse-case validation required before equivalence claims","Per-file and callback durations overlap; do not sum nested timing metrics","Compilation is excluded; generation, discovery, collection, browser setup and teardown are included","Exactly three scheduler slots; tooling workers get fresh processes and content workers persist"]}),
    )
}

fn save_result(
    result: &Value,
    results: &Arc<Mutex<Vec<Value>>>,
    file_log: &Arc<Mutex<BufWriter<File>>>,
) {
    {
        let mut writer = file_log.lock().unwrap();
        serde_json::to_writer(&mut *writer, result).expect("Write file result");
        writer.write_all(b"\n").expect("Write result newline");
        writer.flush().expect("Flush result");
    }
    let mut saved = results.lock().unwrap();
    saved.push(result.clone());
    eprintln!(
        "[{}/?] {} {} ({} tests)",
        saved.len(),
        result["status"].as_str().unwrap_or("unknown"),
        result["file"].as_str().unwrap_or("?"),
        result["tests"].as_array().map_or(0, Vec::len)
    );
}

fn epoch_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis()
}

fn main() {
    let start = Instant::now();
    let options = match Options::parse() {
        Ok(v) => v,
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(2)
        }
    };
    let result = match run(&options, start) {
        Ok(v) => v,
        Err(error) => {
            json!({"success":false,"error":error,"wallSeconds":start.elapsed().as_secs_f64()})
        }
    };
    let success = result["success"] == true;
    if let Some(parent) = options.output.parent() {
        fs::create_dir_all(parent).expect("Create output directory");
    }
    let file = File::create(&options.output).expect("Create summary");
    let mut writer = BufWriter::new(file);
    serde_json::to_writer_pretty(&mut writer, &result).expect("Write summary");
    writer.flush().expect("Flush summary");
    eprintln!(
        "Rust runner: {} tests={} files={} wall={:.3}s output={}",
        if success { "PASS" } else { "FAIL" },
        result["tests"],
        result["files"],
        start.elapsed().as_secs_f64(),
        options.output.display()
    );
    if !success {
        std::process::exit(1);
    }
}
