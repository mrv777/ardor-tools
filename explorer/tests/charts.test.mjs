import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
const require = createRequire(import.meta.url);

const source = fs.readFileSync(new URL("../components/ardor/charts.tsx", import.meta.url), "utf8");
const output = ts.transpileModule(source, { compilerOptions: {
  jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
} }).outputText;
const loaded = { exports: {} };
vm.runInNewContext(output, { require, module: loaded, exports: loaded.exports });

for (const name of ["AreaChart", "Spark", "BarChart"]) {
  for (const data of [[], [1], [1, 3, 2]]) {
    test(`${name} renders ${data.length} history points without invalid SVG`, () => {
      const markup = renderToStaticMarkup(loaded.exports[name]({ data }));
      assert.match(markup, /<svg/);
      assert.doesNotMatch(markup, /NaN|Infinity|undefined/);
    });
  }
}
