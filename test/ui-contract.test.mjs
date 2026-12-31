import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('UI declares local read route, decorative interactions, and accessibility hooks',async()=>{
  const [html,script,css]=await Promise.all(['index.html','app.mjs','style.css'].map(file=>readFile(new URL('../web/'+file,import.meta.url),'utf8')));
  assert.match(html,/id="mode"/);
  assert.match(html,/aria-live="polite"/);
  assert.match(html,/data-filter="incident"/);
  assert.match(script,/\btextContent\b/);
  assert.doesNotMatch(script,/\b(?:innerHTML|outerHTML|insertAdjacentHTML|eval)\s*(?:=|\()/);
  assert.doesNotMatch(html,/https?:\/\/|src="\/\//);
  assert.doesNotMatch(css,/url\s*\(/);
  assert.match(script,/fetch\('\/api\/snapshot'/);
  assert.match(script,/method:'GET'/);
  assert.match(script,/If-None-Match/);
  assert.match(script,/visibilitychange/);
  assert.match(script,/animationend/);
  assert.match(css,/prefers-reduced-motion/);
  // Static contract only: browser interaction must be tested separately.
});
