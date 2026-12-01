// Feature 007 end to end: Show Stack and Heap against a bundle with the Miri-built library, seen through the
// command's result, the panel's reports and the output channel, one test per automated criterion (AC8).
import * as assert from 'assert';
import { readFileSync } from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import type { MValue } from '../../analysis/bindings/MValue';
import type { StackHeapResult } from '../../analysis/types';
import type { AquascopeApi } from '../../extension';
import type { PanelReport } from '../../visualization/panel';
import { STEP_LIMIT, TRACE_TITLE } from '../../visualization/traceInput';
import { fixture, requireMiri } from './harness';

const EXTENSION_ID = 'psyquy.aquascope-vscode-extension';
const COMMAND = 'aquascope.showStackAndHeap';

async function open(file: string): Promise<vscode.TextEditor> {
  return vscode.window.showTextDocument(fixture(file), { viewColumn: vscode.ViewColumn.One });
}

async function run(): Promise<StackHeapResult> {
  return (await vscode.commands.executeCommand<StackHeapResult>(COMMAND)) as StackHeapResult;
}

function traced(result: StackHeapResult): Extract<StackHeapResult, { kind: 'ok' }> {
  assert.ok(result.kind === 'ok', JSON.stringify(result));
  return result as Extract<StackHeapResult, { kind: 'ok' }>;
}

suite('feature 007 acceptance criteria, end to end', function () {
  this.timeout(60_000);
  let api: AquascopeApi;

  /** The panel's latest report, which must be a trace drawn without problems. */
  async function drawn(): Promise<Extract<PanelReport, { type: 'trace' }>> {
    const report = await api.latestPanelReport();
    assert.strictEqual(report.type, 'trace', JSON.stringify(report));
    assert.deepStrictEqual(report.problems, [], 'no policy violation or script error');
    return report as Extract<PanelReport, { type: 'trace' }>;
  }

  /** The tab title of the open Aquascope panel. */
  function panelTitle(): string | undefined {
    return vscode.window.tabGroups.all.flatMap((g) => g.tabs).find((t) => t.input instanceof vscode.TabInputWebview)?.label;
  }

  suiteSetup(async function () {
    const bundle = requireMiri(this);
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

  test('AC1: the move example opens the panel with four steps: s1, then s1 and s2, then nothing', async () => {
    await open('01_move_string.rs');
    const { trace } = traced(await run());
    const report = await drawn();
    assert.deepStrictEqual([report.steps, report.markers, report.failed], [4, 4, 0]);
    assert.strictEqual(panelTitle(), TRACE_TITLE);
    const frames = trace.steps.map((s) => s.stack.frames);
    assert.ok(frames.every((f) => f.length === 1 && f[0].name === 'main'), 'only main on the stack');
    assert.deepStrictEqual(frames[0][0].locals.map((l) => l.name), ['s1']);
    assert.strictEqual(trace.steps[0].heap.locations.length, 1);
    assert.deepStrictEqual(frames[1][0].locals.map((l) => l.name), ['s1', 's2']);
    assert.deepStrictEqual(frames[3][0].locals, []);
    assert.strictEqual(trace.steps[3].heap.locations.length, 0);
  });

  test('AC2: a method call shows a frame for grow above the frame for main', async () => {
    await open('05_method_mut_borrow.rs');
    const { trace } = traced(await run());
    const stacks = trace.steps.map((s) => s.stack.frames.map((f) => f.name));
    assert.ok(stacks.some((names) => names.length === 2 && names[0] === 'main' && names[1] === 'Rect::grow'), JSON.stringify(stacks));
    assert.strictEqual((await drawn()).steps, trace.steps.length);
  });

  test('AC3: a file with no main is told it needs one, in a notification and the panel', async () => {
    await open('01_move_string.rs');
    await run();
    await drawn(); // the panel is open, so the message replaces the diagram
    await open('i6_no_main.rs');
    const result = await run();
    assert.ok(result.kind === 'error' && result.code === 'noMain', JSON.stringify(result));
    assert.match(result.message, /needs a `main` function/);
    assert.doesNotMatch(result.message, /E0601|error\[/, 'not a raw compiler error');
    const report = await api.latestPanelReport();
    assert.ok(report.type === 'message' && report.text === result.message, JSON.stringify(report));
  });

  test('AC4: a panicking program is said to have stopped while running, and the log holds the interpreter output', async () => {
    await open('i1_panic.rs');
    const result = await run();
    assert.ok(result.kind === 'error' && result.code === 'programFailed', JSON.stringify(result));
    assert.match(result.message, /stopped while running/);
    // The interpreter's bare build error; the fork adds `"file_path":null` to it (ADR 0004).
    assert.match(api.recentOutput(), /interpreter output: \{"Err":\{"type":"BuildError","range":null[,}]/, api.recentOutput().slice(-2000));
  });

  test('AC5: an unsaved edit is run', async () => {
    const editor = await open('01_move_string.rs');
    try {
      await editor.edit((e) => e.insert(new vscode.Position(3, 0), '    let extra = 7;\n'));
      assert.ok(editor.document.isDirty);
      const { trace } = traced(await run());
      assert.strictEqual(trace.steps.length, 5, 'one more statement, one more step');
      assert.ok(trace.steps.some((s) => s.stack.frames[0].locals.some((l) => l.name === 'extra')));
      assert.ok((await drawn()).code.includes('let extra = 7;'));
    } finally {
      await vscode.window.showTextDocument(editor.document, vscode.ViewColumn.One);
      await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    }
  });

  test(`AC10: a run of more than ${STEP_LIMIT} steps draws exactly ${STEP_LIMIT} and says it stopped there`, async () => {
    await open('i10_calls_in_loop.rs');
    const { trace } = traced(await run());
    assert.ok(trace.steps.length > STEP_LIMIT, `${trace.steps.length} steps`);
    const report = await drawn();
    assert.deepStrictEqual([report.steps, report.markers, report.failed], [STEP_LIMIT, STEP_LIMIT, 0]);
    const note = report.notes[0] ?? '';
    assert.ok(note.startsWith(`Showing the first ${STEP_LIMIT} of ${trace.steps.length} steps.`), note);
  });

  test('AC11: a use after free is drawn with its four steps, the last marked failed, and named', async () => {
    await open('i4_use_after_free.rs');
    const { trace } = traced(await run());
    assert.strictEqual(trace.result.type, 'Error');
    const report = await drawn();
    assert.deepStrictEqual([report.steps, report.markers, report.failed], [4, 4, 1]);
    assert.match(report.notes[0] ?? '', /used after the memory it points to was freed/);
  });

  // Feature 013: the diagrams beside the code in a panel at least as wide as the stylesheet's threshold, and
  // under it in a narrower one. The panel's width follows the test window, so each report is checked against
  // the layout its own width calls for, and the panel is then maximised to see the other width.
  test('feature 013 AC1 and AC4: the diagrams are beside the code in a wide panel and under it in a narrow one, without a new run', async function () {
    const css = readFileSync(path.join(__dirname, '..', '..', '..', 'media', 'panel.css'), 'utf8');
    const threshold = Number(/@media \(min-width: (\d+)px\)/.exec(css)?.[1]);
    assert.ok(threshold > 0, 'the stylesheet names the width');
    const layout = (report: Extract<PanelReport, { type: 'trace' }>): 'beside' | 'under' => {
      const { codeBox: code, diagramsBox: diagrams, width } = report;
      assert.ok(code && diagrams, JSON.stringify(report));
      const beside = diagrams.left >= code.right - 1 && diagrams.top < code.bottom;
      const under = diagrams.top >= code.bottom - 1;
      assert.ok(beside !== under, JSON.stringify({ code, diagrams }));
      assert.strictEqual(beside ? 'beside' : 'under', width >= threshold ? 'beside' : 'under', `at ${width}px, threshold ${threshold}px`);
      if (beside) assert.ok(code.right - code.left <= width / 2 + 1, 'the code takes at most half the panel');
      return beside ? 'beside' : 'under';
    };

    await open('01_move_string.rs');
    traced(await run());
    const first = await drawn();
    if (first.width === 0) {
      console.warn('    the test window is hidden, so the panel has no width to lay out in; skipping');
      this.skip();
    }
    const seen = new Set([layout(first)]);

    // Resize the panel across the threshold, without a new run: more editor groups narrow a wide panel, and
    // closing the editor beside a narrow one leaves it the whole window. The page reports again once it has settled.
    const crossed = async (): Promise<Extract<PanelReport, { type: 'trace' }>> => {
      let resized = first;
      for (let i = 0; i < 30 && resized.width >= threshold === first.width >= threshold; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        resized = await drawn();
      }
      return resized;
    };
    let resized = first;
    if (seen.has('beside')) {
      for (const viewColumn of [vscode.ViewColumn.Three, vscode.ViewColumn.Four]) {
        if (resized.width < threshold) break;
        await vscode.window.showTextDocument(fixture('01_move_string.rs'), { viewColumn, preserveFocus: true });
        await vscode.commands.executeCommand('workbench.action.evenEditorWidths');
        resized = await crossed();
      }
    } else {
      const editors = vscode.window.tabGroups.all.flatMap((g) => g.tabs).filter((t) => !(t.input instanceof vscode.TabInputWebview));
      await vscode.window.tabGroups.close(editors);
      resized = await crossed();
      // A small window, such as a CI runner's, needs the side bars' room as well.
      for (const close of ['workbench.action.closeSidebar', 'workbench.action.closeAuxiliaryBar']) {
        if (resized.width >= threshold) break;
        await vscode.commands.executeCommand(close);
        resized = await crossed();
      }
      if (resized.width < threshold) {
        // The whole window is narrower than the threshold, so only the narrow layout can be seen here.
        assert.strictEqual(layout(resized), 'under');
        console.warn(`    the test window gives the panel at most ${resized.width}px, under the ${threshold}px threshold: the wide layout was not checked`);
        return;
      }
    }
    assert.deepStrictEqual([resized.renderId, resized.steps, resized.markers], [first.renderId, 4, 4], 'the same page, still drawn');
    seen.add(layout(resized));
    assert.deepStrictEqual([...seen].sort(), ['beside', 'under'], `both layouts, at ${first.width}px and ${resized.width}px`);
  });

  test('issue #83: slices that start inside their text point into the whole text, and every diagram stays drawn', async () => {
    await open('l2_slice_inside.rs');
    const { trace } = traced(await run());
    const report = await drawn();
    assert.deepStrictEqual([report.steps, report.markers], [trace.steps.length, trace.steps.length]);

    // The first step in `show` for each call: its `s` and the text it points into.
    const inShow = trace.steps.filter((step) => step.stack.frames.at(-1)?.name === 'show');
    const text = (value: MValue): string => {
      assert.strictEqual(value.type, 'Array');
      const array = (value as Extract<MValue, { type: 'Array' }>).value;
      const chars = array.type === 'All' ? array.value : [...array.value[0], { type: 'Char', value: 0x2026 }, array.value[1]];
      return chars.map((c) => String.fromCodePoint(Number((c as Extract<MValue, { type: 'Char' }>).value))).join('');
    };
    const slices = [...new Map(inShow.map((step) => {
      const s = step.stack.frames.at(-1)?.locals.find((l) => l.name === 's')?.value;
      assert.ok(s?.type === 'Pointer' && s.value.path.segment.type === 'Heap', JSON.stringify(s));
      const heap = step.heap.locations[s.value.path.segment.value.index];
      return [JSON.stringify(s.value.path.parts), text(heap)];
    }))];
    // The literal is read whole and drawn as its first 11 characters and its last; the String as far as the slice ends.
    assert.deepStrictEqual(slices, [
      [JSON.stringify([{ type: 'Subslice', value: [2, 12] }]), '  hello the… '],
      [JSON.stringify([{ type: 'Subslice', value: [1, 2] }]), 'abc'],
    ]);
  });

  test('issue #88: a program with a reference into an enum\'s payload runs to its end and every step is drawn', async () => {
    await open('l3_option_ref.rs');
    const { trace } = traced(await run());
    assert.deepStrictEqual(trace.result, { type: 'Success' });
    // Past the match, whose `p` points at the Point after the Option's tag (the fork's enum-payload snapshot has its
    // path), to the last println!, where Point's derived Debug runs.
    const lastPrintln = readFileSync(fixture('l3_option_ref.rs').fsPath, 'utf8').split('\n').findIndex((l) => l.includes('{optional_point:?}'));
    assert.ok(trace.steps.some((s) => s.stack.frames[0].location.start.line === lastPrintln), 'a step at the last println!');
    assert.ok(trace.steps.some((s) => s.stack.frames.some((f) => f.name === '<Point as std::fmt::Debug>::fmt')), "Point's Debug runs");
    const report = await drawn();
    assert.deepStrictEqual([report.steps, report.markers], [trace.steps.length, trace.steps.length]);
  });

  test('issue #92: a program with a slice of a constant array runs to its end and every step is drawn', async () => {
    await open('l4_array_slice.rs');
    const { trace } = traced(await run());
    assert.deepStrictEqual(trace.result, { type: 'Success' });
    const lines = readFileSync(fixture('l4_array_slice.rs').fsPath, 'utf8').split('\n');
    const lastPrintln = lines.findIndex((l) => l.includes('Bob says'));
    assert.ok(trace.steps.some((s) => s.stack.frames[0].location.start.line === lastPrintln), 'a step at the last println!');
    // `chars_to_trim` points at both elements of the array, which is drawn with the heap as a string literal is.
    const withSlice = trace.steps.find((s) => s.stack.frames[0].locals.some((l) => l.name === 'chars_to_trim'));
    const slice = withSlice?.stack.frames[0].locals.find((l) => l.name === 'chars_to_trim')?.value;
    assert.ok(slice?.type === 'Pointer' && slice.value.path.segment.type === 'Heap', JSON.stringify(slice));
    assert.deepStrictEqual(slice.value.path.parts, [{ type: 'Subslice', value: [0, 1] }]);
    assert.deepStrictEqual(withSlice?.heap.locations[slice.value.path.segment.value.index], {
      type: 'Array',
      value: { type: 'All', value: [{ type: 'Char', value: 32 }, { type: 'Char', value: 44 }] },
    });
    const report = await drawn();
    assert.deepStrictEqual([report.steps, report.markers], [trace.steps.length, trace.steps.length]);
  });
});
