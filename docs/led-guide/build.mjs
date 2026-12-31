#!/usr/bin/env node
// 把教學打包成可離線雙擊開啟的單一 HTML。用法：node docs/led-guide/build.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import './check.mjs';

const here = new URL('.', import.meta.url), out = new URL('../CITY2127_LED_WIRING.html', here);
const r = await build({ entryPoints: [new URL('main.js', here).pathname], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', legalComments: 'inline' });
// 避免提早結束 script；去除行尾空白以通過 git diff --check
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/[ \t]+$/gm, '').replace(/^ +(?=\t)/gm, '');
writeFileSync(out, readFileSync(new URL('template.html', here), 'utf8').replace('/*BUNDLE*/', () => js));
console.log(`${out.pathname} ${(js.length / 1024).toFixed(0)} KB`);
