// Prints synthetic, current-time example data. Never connects to an agent or writes a file.
import { createDemoSnapshot } from '../src/model.mjs';
console.log(JSON.stringify(createDemoSnapshot(),null,2));
