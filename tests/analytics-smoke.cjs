const assert=require('node:assert/strict');
const {summarize}=require('../analytics.js');
const events=[
  {name:'order_attempt',at:0},{name:'validation_error',at:1},
  {name:'order_attempt',at:2},{name:'order_accepted',orderId:'a',at:1000},
  {name:'order_attempt',at:2000},{name:'duplicate_blocked',at:2001},
  {name:'document_ready',orderId:'a',at:5000},{name:'download_started',orderId:'a',at:5200},{name:'download_started',orderId:'a',at:5300},
  {name:'order_attempt',at:6000},{name:'order_accepted',orderId:'b',at:6000},
  {name:'document_failed',orderId:'b',at:10000},{name:'retry_started',orderId:'b',at:11000},
  {name:'document_ready',orderId:'b',at:15000},{name:'download_started',orderId:'b',at:16000},
  {name:'document_ready',orderId:'old',at:20000}
];
assert.deepEqual(summarize(events),{attempts:4,validation:1,duplicates:1,accepted:2,ready:2,downloadStarted:2,failed:1,retried:1,medianReadySeconds:6.5,downloadRate:1});
assert.equal(summarize([]).downloadRate,null);
assert.equal(summarize([]).medianReadySeconds,null);
assert.equal(summarize([{name:'order_accepted',orderId:'c',at:0}]).downloadRate,0);
console.log('PASS: analytics counting, deduplication, retry, median, empty denominators. Synthetic events only.');
