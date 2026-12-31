const {isDeepStrictEqual} = require('node:util');
module.exports = (output, context) => {
  const expected = context.test.metadata.expected;
  if (!expected || !['status','events','commits'].every(k => Object.hasOwn(expected,k))) {
    throw Error('用例缺少状态、事件或写入次数的期望值');
  }
  const actual = typeof output === 'string' ? JSON.parse(output) : output;
  const mismatches = Object.entries(expected)
    .filter(([key, value]) => !isDeepStrictEqual(actual[key], value))
    .map(([key, value]) => key + ' 预期 ' + JSON.stringify(value) + '，实际 ' + JSON.stringify(actual[key]));
  const pass = mismatches.length === 0;
  return {pass, score: Number(pass), reason: pass ? '业务字段、事件顺序和写入次数相符' : mismatches.join(' / ')};
};
