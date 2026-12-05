const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePlate } = require('../src/validators/vehicleValidator');

test('plat dinormalkan ke huruf besar dengan spasi tunggal', () => {
  assert.equal(normalizePlate('  b  1234   xyz '), 'B 1234 XYZ');
  assert.equal(normalizePlate('D 2345 DEV'), 'D 2345 DEV');
});
