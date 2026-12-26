'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {upperBound}=require('./api-cost-bound');
const url='https://api.openai.com/v1/responses';
const body={model:'gpt-4.1-mini',input:'שלום',max_output_tokens:100};
test('conservative integer microdollar bound',()=>assert.equal(upperBound(url,JSON.stringify(body)),419191));
test('reject unknown models and unbounded output',()=>{
 for(const patch of [{model:'unknown'},{max_output_tokens:undefined},{max_output_tokens:0},{max_output_tokens:32769}])assert.throws(()=>upperBound(url,JSON.stringify({...body,...patch})));
});
test('reject tools, multimodal input and unknown endpoints',()=>{
 for(const patch of [{tools:[]},{input:[{type:'input_image'}]},{service_tier:'priority'}])assert.throws(()=>upperBound(url,JSON.stringify({...body,...patch})));
 assert.throws(()=>upperBound('https://api.openai.com/v1/audio/speech',JSON.stringify(body)));
});
