// Note Atlas: the optional guided analysis. Seven steps that follow Chapter 2's method, each with a
// short explanation, the chapter that teaches it, a checklist, the parts of the notes where the
// findings go, and a place for the step's own notes. Learners can leave guided mode at any time;
// nothing in the notes depends on it.
'use strict';

const DOCS = '#/manual/docs/chapters/';   // the Manual page shows the chapters

const GUIDE_STEPS = [
  { id: 'identify', title: 'Identify the executable', chapter: 2, doc: '02-approaching-an-unknown-program.md',
    explain: 'Record exactly which file you are analyzing, so every later note refers to the same bytes. A rebuild is a different file.',
    checks: [['file', 'Note the file name and where it came from'], ['hash', 'Record its size and SHA-256 (Read the file does both)'], ['goal', 'Write down the goal you were given']],
    go: ['target'] },
  { id: 'inspect', title: 'Inspect the file format, sections, imports and strings', chapter: 2, doc: '02-approaching-an-unknown-program.md',
    explain: 'Triage tells you what kind of program it is and where to look, before you read any code. Unusual sections, a short import list or high entropy can mean packing.',
    checks: [['kind', 'PE32 or PE32+, console or window, .exe or .dll'], ['die', 'Ask Detect It Easy what built it and whether it is packed (diec)'], ['sections', 'Look at the sections: names, permissions, sizes, entropy'], ['imports', 'Tick the imports that matter'], ['strings', 'Keep the strings that matter, with their RVAs; run floss for built and decoded ones'], ['capa', 'Run capa and note the capabilities in the program\'s own code'], ['packed', 'Decide: packed, not packed, or unsure, and why']],
    go: ['triage', 'sections', 'imports', 'strings'] },
  { id: 'run', title: 'Run the program and record its behavior', chapter: 2, doc: '02-approaching-an-unknown-program.md',
    explain: 'Run it in the VM with a few inputs. What it prints and its exit code are your first evidence, and the messages are strings you can search for.',
    checks: [['run1', 'Run it once with an obviously wrong input'], ['runs', 'Record input, output and exit code in Runs'], ['msgs', 'Note which printed messages appear in your strings'], ['procmon', 'Watch one run in Process Monitor: which files and registry keys does it touch?']],
    go: ['runs'] },
  { id: 'functions', title: 'Identify interesting functions', chapter: 7, doc: '07-first-steps-in-ghidra.md',
    explain: 'Follow an interesting string to the code that uses it (its XREF). The function that prints the success message is usually near the decision.',
    checks: [['xref', 'Follow a string\'s XREF to a function'], ['record', 'Record the function with its RVA and a first guess at its purpose'], ['link', 'Link the function to the strings it uses']],
    go: ['functions', 'strings'] },
  { id: 'hypotheses', title: 'Form hypotheses about their behavior', chapter: 2, doc: '02-approaching-an-unknown-program.md',
    explain: 'Write each guess as something you could test: "the input is compared with a stored string in this function". A guess is not a fact until you have tested it.',
    checks: [['write', 'Write at least one hypothesis'], ['why', 'Say what made you think it (evidence)'], ['how', 'Plan a test that could prove it wrong']],
    go: ['hypotheses'] },
  { id: 'test', title: 'Gather evidence and test the hypotheses', chapter: 8, doc: '08-first-steps-in-x64dbg.md',
    explain: 'Test each hypothesis: read the code in Ghidra, break on the compare in x64dbg, or try an input. Record what you saw as evidence, and link it to the hypothesis it supports or contradicts.',
    checks: [['evidence', 'Record an evidence item for each observation'], ['link', 'Link each one to the hypothesis it supports or contradicts'], ['result', 'Set each hypothesis to confirmed or refuted'], ['revise', 'When a guess was wrong, write the revised conclusion']],
    go: ['evidence', 'hypotheses', 'branches'] },
  { id: 'conclude', title: 'Document conclusions and unresolved questions', chapter: 2, doc: '02-approaching-an-unknown-program.md',
    explain: 'State what you established and how you know it, and what is still open. The Report tab shows the notes laid out like the course template.',
    checks: [['answer', 'Write the answer and the shortest way to show it is right'], ['confidence', 'Set each function\'s confidence: hypothesis, supported or verified'], ['open', 'List what you saw but could not explain'], ['report', 'Read the Report tab once, as someone else would']],
    go: ['answer', 'functions', 'questions'] },
];

function guideProgress(doc) {
  const g = doc.guide || { steps: {} };
  const done = GUIDE_STEPS.filter(s => (g.steps[s.id] || {}).done).length;
  return { done, total: GUIDE_STEPS.length };
}
