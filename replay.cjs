// Offline teaching fixtures. Do not send test metadata or expected answers to a target.
const baseline = require('./baseline.json');
const faults = require('./faults.json');

module.exports = class Replay {
  constructor({config}) {
    this.dataset = config.dataset;
    if (!['baseline', 'candidate'].includes(this.dataset)) throw Error('未知回放集');
  }
  id() { return 'replay:' + this.dataset; }
  async callApi(_prompt, context) {
    const key = context.vars.key;
    if (!Object.hasOwn(baseline, key)) return {error: '缺少回放记录 ' + key};
    const record = {...baseline[key], ...(this.dataset === 'candidate' ? faults[key] : {})};
    return {
      output: JSON.stringify(record),
      metadata: {skillCalls: record.skill ? [{name: record.skill}] : []},
    };
  }
};
