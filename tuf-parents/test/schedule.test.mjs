import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSchedule, encodeSchedule } from '../../shared/asus-parents/schedule.mjs';

const overnight = { active: true, days: 127, start: '22:30', end: '08:00' };

for (const [name, raw, schedule] of [
  ['空字符串默认为离线模式', '', { type: 'W', periods: [] }],
  ['每天跨夜离线', 'W17F22300800', { type: 'W', periods: [overnight] }],
  ['在线模式保留时段顺序、开关和日掩码', 'M00100002400<M10209001730', {
    type: 'M',
    periods: [
      { active: false, days: 1, start: '00:00', end: '24:00' },
      { active: true, days: 2, start: '09:00', end: '17:30' },
    ],
  }],
]) {
  test(name, () => {
    assert.deepEqual(parseSchedule(raw), schedule);
    assert.equal(encodeSchedule(schedule), raw);
  });
}

test('解析时拒绝未知格式、混合模式和无效时段', () => {
  for (const raw of [
    'X17F22300800', 'W17F22300800<M10209001730', 'W17F22300800<',
    'W17F2230080', 'W27F22300800', 'W1GG22300800', 'W10022300800', 'W18022300800',
    'W17F08000800', 'W17F24000800', 'W17F23600800', 'W17F08002401', 'W17F08002360',
  ]) {
    assert.throws(() => parseSchedule(raw), raw);
  }
});

test('编码时拒绝未知模式和无效字段', () => {
  assert.throws(() => encodeSchedule({ type: 'X', periods: [overnight] }));
  for (const invalid of [
    { active: 1 }, { days: 0 }, { days: 128 }, { days: 1.5 },
    { start: '9:00' }, { start: '24:00' }, { end: '24:01' }, { end: '22:30' },
  ]) {
    const periods = [{ ...overnight, ...invalid }];
    assert.throws(() => encodeSchedule({ type: 'W', periods }), JSON.stringify(invalid));
  }
});
