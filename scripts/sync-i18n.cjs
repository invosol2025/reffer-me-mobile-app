const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { parse, TYPE } = require('@formatjs/icu-messageformat-parser');

const target = path.resolve(__dirname, '../src/i18n/generated');
const check = process.argv.includes('--check');
const source = process.argv.slice(2).find(arg => arg !== '--check');
const web = source && path.resolve(source, 'src');
const locales = ['en', 'ar', 'hi', 'ur'];
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const normalize = value => value.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const mobileDir = path.resolve(target, '../mobile');
const mobile = Object.fromEntries(locales.filter(locale => locale !== 'en').map(locale => [locale, readJson(path.join(mobileDir, locale + '.json'))]));

function checkMobile(index) {
  const keys = Object.keys(mobile.ar).sort();
  for (const [locale, catalog] of Object.entries(mobile)) {
    assert.deepEqual(Object.keys(catalog).sort(), keys, `${locale}: mobile-only keys differ`);
    for (const [source, message] of Object.entries(catalog)) {
      assert(message.trim(), `${locale}:${source}: empty translation`);
      assert.deepEqual(signature(message), signature(source), `${locale}:${source}: ICU arguments differ`);
    }
  }
  const root = path.resolve(__dirname, '../src');
  for (const name of fs.readdirSync(root, { recursive: true }).filter(name => name.endsWith('.tsx'))) {
    const file = ts.createSourceFile(name, fs.readFileSync(path.join(root, name), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ['t', 'copy'].includes(node.expression.text) && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
        const source = node.arguments[0].text.trim();
        const unmarked = source.replace(/\s*\*+$/, '');
        assert(Object.hasOwn(index, normalize(source)) || Object.hasOwn(index, normalize(unmarked))
          || Object.hasOwn(index, normalize(unmarked.replace(/[.!?]$/, '')))
          || Object.hasOwn(mobile.ar, source) || Object.hasOwn(mobile.ar, unmarked),
        `${name}: missing a translation for "${source}"`);
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
  }
  return keys.length;
}
const flat = (catalog, prefix = '') => Object.fromEntries(Object.entries(catalog).flatMap(([key, value]) => {
  const id = prefix + key;
  return typeof value === 'string' ? [[id, value]] : Object.entries(flat(value, id + '.'));
}));
function signature(message) {
  const args = new Set();
  function visit(nodes) {
    for (const node of nodes) {
      if ([TYPE.argument, TYPE.number, TYPE.date, TYPE.time, TYPE.select, TYPE.plural, TYPE.tag].includes(node.type)) {
        args.add(`${node.type}:${node.value}`);
      }
      if (node.type === TYPE.select) args.add(`${node.value}:${Object.keys(node.options).sort().join(',')}`);
      if (node.options) Object.values(node.options).forEach(option => visit(option.value));
      if (node.children) visit(node.children);
    }
  }
  visit(parse(message));
  return [...args].sort();
}
if (require.main === module) {
  const files = Object.fromEntries(locales.map(locale => [locale + '.json', readJson(web ? path.join(web, 'messages', locale + '.json') : path.join(target, locale + '.json'))]));
  const english = flat(files['en.json']);
  for (const locale of locales) {
    const messages = flat(files[locale + '.json']);
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(english).sort(), `${locale}: catalog keys differ`);
    for (const [key, message] of Object.entries(messages)) {
      assert(message.trim(), `${locale}:${key}: empty translation`);
      assert.deepEqual(signature(message), signature(english[key]), `${locale}:${key}: ICU arguments differ`);
    }
  }
  if (web) {
    const sourcePath = path.join(web, 'i18n/source-index.ts');
    const ast = ts.createSourceFile(sourcePath, fs.readFileSync(sourcePath, 'utf8'), ts.ScriptTarget.Latest);
    const expression = ast.statements.find(ts.isExportAssignment)?.expression;
    const index = expression && ts.isAsExpression(expression) ? expression.expression : expression;
    assert(index && ts.isObjectLiteralExpression(index), 'Unexpected web source-index format');
    files['source-index.json'] = Object.fromEntries(index.properties.map(property => {
      assert(ts.isPropertyAssignment(property) && ts.isStringLiteral(property.name) && ts.isStringLiteral(property.initializer));
      return [property.name.text, property.initializer.text];
    }));
    files['error-codes.json'] = readJson(path.join(web, 'i18n/error-codes.json'));
  } else {
    for (const name of ['source-index', 'error-codes']) files[name + '.json'] = readJson(path.join(target, name + '.json'));
  }
  for (const [source, key] of Object.entries(files['source-index.json'])) assert(key in english, `Missing key ${key} for ${source}`);
  const mobileCount = checkMobile(files['source-index.json']);
  for (const [name, value] of Object.entries(files)) {
    const serialized = JSON.stringify(value, null, 2) + '\n';
    const file = path.join(target, name);
    if (check) assert.equal(fs.readFileSync(file, 'utf8'), serialized, `${name} is out of sync`);
    else fs.writeFileSync(file, serialized);
  }
  console.log(`Validated ${Object.keys(english).length} shared messages across ${locales.length} catalogs and ${mobileCount} mobile messages.`);
}
module.exports = { flat, signature };
