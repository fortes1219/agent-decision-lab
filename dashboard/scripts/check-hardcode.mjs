// Fails the build when a component, module or template writes a number itself instead of reading it
// from the exported data (spec 5.5). Numbers 0 and 1 are allowed (indexes, empty checks, step signs).
// Display precision, unit conversions, data shapes, layout sizes, class names and labels live in the
// files EXEMPT matches, which are not scanned. Text may contain digits only inside the fixed terms below.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { parse } from 'vue/compiler-sfc';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
const EXEMPT = [
  /^src\/constants\.ts$/,
  /^src\/format\//,
  /^src\/service\/schema\//,
  /^src\/views\/[^/]+\/constants\.ts$/
];
const ALLOWED_NUMBERS = new Set([0, 1]);
/** Names and fixed terms that contain digits but are not measurements. */
const TERMS = ['95%', 'Q4_K_M', '2×2', 'CPX31', 'SHA-256', 'F16', 'E1', 'F1', 'p95', 'UTF-8'];
const DIGIT = /\p{Nd}/u;
const NODE = { ELEMENT: 1, TEXT: 2, INTERPOLATION: 5, ATTRIBUTE: 6, DIRECTIVE: 7 };
/** Static attributes whose value is a name, not a number on screen. */
const NAME_ATTRIBUTES = new Set(['class', 'id', 'icon', 'data-test', 'target', 'type', 'name', 'role']);
const FALLBACK_OPERATORS = new Set([ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken]);

const problems = [];

const report = (file, line, message) => problems.push(`${file}:${line}: ${message}`);
const stripTerms = text => TERMS.reduce((rest, term) => rest.split(term).join(''), text);
const hasDigits = text => DIGIT.test(stripTerms(text));

/** `x ?? 0` and `x || 0`: a missing value shown as a number. Missing values must stay missing. */
function isNumericFallback(node) {
  if (!ts.isBinaryExpression(node) || !FALLBACK_OPERATORS.has(node.operatorToken.kind)) return false;
  const right = ts.isPrefixUnaryExpression(node.right) ? node.right.operand : node.right;
  return ts.isNumericLiteral(right);
}

/** The text of a string or template piece; null for any other node. */
function textOf(node) {
  const isText =
    ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
  return isText ? node.text : null;
}

/** What is wrong with one node, each check a rule name and its finding; null when it passes. */
const NODE_RULES = [
  node => (ts.isNumericLiteral(node) && !ALLOWED_NUMBERS.has(Number(node.text)) ? `number ${node.text}` : null),
  node => (ts.isBigIntLiteral(node) ? `number ${node.text}` : null),
  (node, source) => (isNumericFallback(node) ? `numeric fallback "${node.getText(source)}"` : null),
  node => {
    const text = textOf(node);
    return text !== null && hasDigits(text) ? `digits in text "${text}"` : null;
  }
];

/** Numeric literals, numeric fallbacks and digit-bearing strings in a piece of TypeScript. */
function checkCode(file, code, firstLine) {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const lineOf = node => firstLine + source.getLineAndCharacterOfPosition(node.getStart(source)).line;
  const visit = node => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    NODE_RULES.map(rule => rule(node, source))
      .filter(Boolean)
      .forEach(message => report(file, lineOf(node), message));
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/** `v-for="x in list"` keeps only the list expression. */
function expressionOf(directive) {
  const content = directive.exp?.content ?? '';
  if (directive.name !== 'for') return content;
  const match = /\s(?:in|of)\s([\s\S]*)$/.exec(content);
  return match ? match[1] : content;
}

/** What to check in each kind of template node. */
const TEMPLATE_RULES = {
  [NODE.TEXT]: (file, node) =>
    hasDigits(node.content) && report(file, node.loc.start.line, `digits in text "${node.content.trim()}"`),
  [NODE.INTERPOLATION]: (file, node) => checkCode(file, node.content.content, node.loc.start.line),
  [NODE.ATTRIBUTE]: (file, node) =>
    !NAME_ATTRIBUTES.has(node.name) &&
    node.value &&
    hasDigits(node.value.content) &&
    report(file, node.loc.start.line, `digits in attribute ${node.name}="${node.value.content}"`),
  [NODE.DIRECTIVE]: (file, node) => node.exp && checkCode(file, expressionOf(node), node.loc.start.line)
};

function checkTemplate(file, node) {
  TEMPLATE_RULES[node.type]?.(file, node);
  (node.props ?? []).forEach(prop => checkTemplate(file, prop));
  (node.children ?? []).forEach(child => checkTemplate(file, child));
}

function checkVue(file, text) {
  const { descriptor } = parse(text, { filename: file });
  [descriptor.script, descriptor.scriptSetup]
    .filter(Boolean)
    .forEach(block => checkCode(file, block.content, block.loc.start.line));
  if (descriptor.template) checkTemplate(file, descriptor.template.ast);
}

function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

const CHECKERS = { '.vue': checkVue, '.ts': (file, text) => checkCode(file, text, 1) };

for (const path of filesUnder(SRC)) {
  const file = relative(ROOT, path).replaceAll('\\', '/');
  const checker = CHECKERS[file.slice(file.lastIndexOf('.'))];
  if (!checker || EXEMPT.some(pattern => pattern.test(file))) continue;
  checker(file, readFileSync(path, 'utf8'));
}

if (problems.length) {
  console.error(`check-hardcode: ${problems.length} number(s) written in the page instead of read from data`);
  problems.forEach(problem => console.error(`  ${problem}`));
  process.exit(1);
}
console.log('check-hardcode: no numbers written in the page');
