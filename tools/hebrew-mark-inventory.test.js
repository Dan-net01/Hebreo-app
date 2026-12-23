'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {inventory}=require('./hebrew-mark-inventory');
for(const [token,name] of [['גָּ','qamats'],['גֶּ','segol'],['מַ','patah'],['מֵ','tsere'],['פְּ','sheva'],['וּ','dagesh or shuruq'],['שׁ','shin dot'],['שׂ','sin dot']])test(token+' '+name,()=>a.ok(inventory(token)[0].marks.some(m=>m.name===name)));
test('canonical order equivalent',()=>a.deepEqual(inventory('גָּ'),inventory('גָּ')));
test('unmarked letter retained',()=>a.deepEqual(inventory('ם'),[{letter:'ם',marks:[]}]));
test('unattached mark rejected',()=>a.throws(()=>inventory('ָג')));
test('unsupported character rejected',()=>a.throws(()=>inventory('גa')));
test('empty input rejected',()=>a.throws(()=>inventory('')));
