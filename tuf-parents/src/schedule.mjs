const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function encodeSchedule({ type, periods }) {
  if (!['W', 'M'].includes(type) || !Array.isArray(periods)) throw Error('计划类型无效');
  return periods.map(({ active, days, start, end }) => {
    if (typeof active !== 'boolean' || !Number.isInteger(days) || days < 1 || days > 127) throw Error('请至少选择一天');
    if (!clock.test(start) || !(clock.test(end) || end === '24:00')) throw Error('请填写有效时间');
    if (start === end) throw Error('起止时间不能相同，全天请用 00:00 至 24:00');
    const mask = days.toString(16).padStart(2, '0').toUpperCase();
    return type + Number(active) + mask + (start + end).replace(/:/g, '');
  }).join('<');
}

export function parseSchedule(raw) {
  if (raw === '') return { type: 'W', periods: [] };
  const type = raw[0];
  const periods = raw.split('<').map(entry => {
    const m = /^([WM])([01])([\dA-Fa-f]{2})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(entry);
    if (!m || m[1] !== type) throw Error('存在不兼容的时间安排，请在路由器原页检查');
    return { active: m[2] === '1', days: parseInt(m[3], 16), start: m[4] + ':' + m[5], end: m[6] + ':' + m[7] };
  });
  encodeSchedule({ type, periods });
  return { type, periods };
}

export function dayLabel(mask) {
  if (mask === 127) return '每天';
  if (mask === 62) return '周一至周五';
  if (mask === 65) return '周末';
  return ['一', '二', '三', '四', '五', '六', '日'].filter((_, i) => mask & (1 << ((i + 1) % 7))).map(d => '周' + d).join('、');
}
