// Feature 014 end to end: functions inside a `#[cfg(test)]` module, which a normal check leaves out, are
// analysed by a second run in test mode, against the development bundle. One test per automated criterion
// of a file in a package: AC1 to AC3 and AC5 to AC8, and R2 for Analyze This File Alone. AC4, a file in no
// package, is in feature 003's suite, and AC9 in the fork's.
import * as assert from 'assert';
import { readFileSync } from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import type { AnalysisOutput, AnalyzeResult } from '../../analysis/types';
import type { AquascopeApi } from '../../extension';
import type { PanelReport } from '../../visualization/panel';
import { fixtureProject, folderSnapshot, requireToolchain } from './harness';

const EXTENSION_ID = 'psyquy.aquascope-vscode-extension';
const COMMAND = 'aquascope.analyzeAtCursor';
/** The output channel's line for a run that was repeated in test mode (R8). */
const REPEATED = /no function at the cursor; analysing again in test mode/;

/** The zero-based line of the first line of `file` that contains `text`. */
function lineOf(file: string, text: string): number {
  const index = readFileSync(file, 'utf8').split('\n').findIndex((l) => l.includes(text));
  assert.ok(index >= 0, `no "${text}" in ${file}`);
  return index;
}

async function runAt(editor: vscode.TextEditor, line: number, character: number): Promise<AnalyzeResult> {
  editor.selection = new vscode.Selection(line, character, line, character);
  return (await vscode.commands.executeCommand<AnalyzeResult>(COMMAND)) as AnalyzeResult;
}

async function analyzeAt(file: string, line: number, character: number): Promise<AnalyzeResult> {
  return runAt(await vscode.window.showTextDocument(vscode.Uri.file(file), { viewColumn: vscode.ViewColumn.One }), line, character);
}

function failedWith(result: AnalyzeResult, code: string): Extract<AnalyzeResult, { kind: 'error' }> {
  assert.ok(result.kind === 'error' && result.code === code, JSON.stringify(result));
  return result as Extract<AnalyzeResult, { kind: 'error' }>;
}

function ok(result: AnalyzeResult): AnalysisOutput {
  assert.strictEqual(result.kind, 'ok', JSON.stringify(result));
  return (result as Extract<AnalyzeResult, { kind: 'ok' }>).output;
}

suite('feature 014 acceptance criteria, end to end', function () {
  this.timeout(120_000); // the first run on a project builds its dependencies
  let api: AquascopeApi;
  let projectsBefore: Record<string, string>;
  const lib = fixtureProject('targets', 'src', 'lib.rs');

  /** The output channel's lines of the latest run on a crate, which starts by naming the crate. */
  function latestRun(): string {
    const output = api.recentOutput();
    return output.slice(output.lastIndexOf('  crate '));
  }
  /** The Aquascope analyses the latest run made, as the flags after `permissions` in each command line. */
  function analyses(): string[] {
    return [...latestRun().matchAll(/aquascope --crate-of \S+ permissions( --test-mode)?/g)].map((m) => (m[1] ? 'test' : 'usual'));
  }

  suiteSetup(async function () {
    const bundle = requireToolchain(this);
    projectsBefore = folderSnapshot(fixtureProject());
    await vscode.workspace.getConfiguration('aquascope').update('toolchainPath', bundle, vscode.ConfigurationTarget.Global);
    const ext = vscode.extensions.getExtension<AquascopeApi>(EXTENSION_ID);
    assert.ok(ext);
    api = await ext.activate();
  });
  setup(() => vscode.commands.executeCommand('workbench.action.closeAllEditors'));
  suiteTeardown(async () => {
    await vscode.workspace.getConfiguration('aquascope').update('toolchainPath', undefined, vscode.ConfigurationTarget.Global);
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  test('AC1: a helper function inside the test module of a library is drawn, with its markers on its own lines', async () => {
    const output = ok(await analyzeAt(lib, lineOf(lib, 'String::from("test")'), 8));
    assert.strictEqual(output.file_path, 'src/lib.rs');
    assert.strictEqual(output.body_range.start.line, lineOf(lib, 'fn only_in_tests'));
    assert.ok(output.boundaries.length > 0, 'expected permission markers');
    const { start, end } = output.body_range;
    assert.ok(output.boundaries.every((b) => b.location.line >= start.line && b.location.line <= end.line), 'every marker is in the function');

    const report = (await api.latestPanelReport()) as Extract<PanelReport, { type: 'rendered' }>;
    assert.strictEqual(report.type, 'rendered', JSON.stringify(report));
    assert.deepStrictEqual(report.problems, []);
    const helperLines = readFileSync(lib, 'utf8').split('\n').slice(start.line, end.line + 1).join('\n');
    assert.strictEqual(report.code, helperLines, "the panel shows the helper's lines of lib.rs");
    assert.ok(report.boundaryMarkers > 0);
    assert.deepStrictEqual(analyses(), ['usual', 'test'], 'the usual run, then one in test mode');
    assert.match(latestRun(), REPEATED);
  });

  test('AC2: a #[test] function gets a result, not the no-function message', async () => {
    const output = ok(await analyzeAt(lib, lineOf(lib, 'assert_eq!(only_in_tests()'), 8));
    assert.strictEqual(output.file_path, 'src/lib.rs');
    assert.strictEqual(output.body_range.start.line, lineOf(lib, 'fn doubles'));
  });

  test("AC3: a #[test] function of ordinary statements in a binary's main.rs is drawn with its steps", async () => {
    const main = fixtureProject('test-modules', 'src', 'main.rs');
    const output = ok(await analyzeAt(main, lineOf(main, 'let out = greet(name)'), 8));
    assert.strictEqual(output.file_path, 'src/main.rs');
    assert.strictEqual(output.body_range.start.line, lineOf(main, 'fn greets'));
    assert.ok(output.steps.length > 0, 'expected step tables');
    assert.ok(output.boundaries.length > 0, 'expected permission markers');
    assert.match(latestRun(), /crate test-modules, bin target test-modules; src\/main\.rs in /);
  });

  test('AC5: a function outside the test module is analysed as before, in one run', async () => {
    const output = ok(await analyzeAt(lib, lineOf(lib, 'let mut out = v'), 8));
    assert.strictEqual(output.body_range.start.line, lineOf(lib, 'pub fn double'));
    assert.ok(output.steps.length > 0 && output.boundaries.length > 0);
    assert.deepStrictEqual(analyses(), ['usual']);
    assert.doesNotMatch(latestRun(), REPEATED);
  });

  test('AC6: outside every function, the message is the no-function one, after both runs', async () => {
    const result = failedWith(await analyzeAt(lib, lineOf(lib, 'mod tests'), 0), 'noFunction');
    assert.match(result.message, /no function at the cursor/);
    assert.notStrictEqual(result.offersFileAlone, true);
    assert.deepStrictEqual(analyses(), ['usual', 'test']);
  });

  test('AC7: a compile error inside the test module is named with its file and line', async () => {
    const editor = await vscode.window.showTextDocument(vscode.Uri.file(lib), { viewColumn: vscode.ViewColumn.One });
    try {
      const line = lineOf(lib, 'String::from("test")');
      const text = editor.document.lineAt(line).text;
      await editor.edit((e) => e.replace(new vscode.Range(line, 0, line, text.length), text.replace('let s =', 'let s: i32 =')));
      const result = failedWith(await runAt(editor, line, 8), 'compileErrors');
      // The edit makes two errors, the assignment and the function's return, and the message names both.
      assert.match(result.message, new RegExp(`the crate has compile errors, in src/lib\\.rs line ${line + 1}, src/lib\\.rs line ${line + 2}\\.`));
      assert.match(latestRun(), /check --message-format=json -p targets --lib --profile test/);

      // The error is in test code only, so a function outside the module is still analysed.
      ok(await runAt(editor, lineOf(lib, 'let mut out = v'), 8));
    } finally {
      await vscode.window.showTextDocument(vscode.Uri.file(lib), { viewColumn: vscode.ViewColumn.One });
      await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    }
  });

  test('R2: Analyze This File Alone finds a function of the test module too', async () => {
    const editor = await vscode.window.showTextDocument(vscode.Uri.file(lib), { viewColumn: vscode.ViewColumn.One });
    const line = lineOf(lib, 'String::from("test")');
    editor.selection = new vscode.Selection(line, 8, line, 8);
    const result = (await vscode.commands.executeCommand<AnalyzeResult>(COMMAND, vscode.Uri.file(lib), { alone: true })) as AnalyzeResult;
    assert.strictEqual(ok(result).body_range.start.line, lineOf(lib, 'fn only_in_tests'));
  });

  test('AC8: after every run above, the fixture projects are unchanged, with no Cargo.lock or target/ written', () => {
    const after = folderSnapshot(fixtureProject());
    assert.ok(!Object.keys(after).some((f) => f.split(path.sep).includes('target')), 'no build folder in the projects');
    assert.deepStrictEqual(after, projectsBefore);
  });
});
