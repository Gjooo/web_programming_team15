// Canvas 내보내기 파일의 필요한 일정 정보만 이 브라우저에 보관한다.
const feedKey = studentId => 'team15.canvas.ics.v1.' + studentId;
function readFeed(studentId) {
  const value = localStorage.getItem(feedKey(studentId));
  return value === null ? null : JSON.parse(value);
}

function parseCanvasFeed(text) {
  const root = new ICAL.Component(ICAL.parse(text.trim()));
  if (root.name !== 'vcalendar') throw new Error('캘린더 파일이 아닙니다.');
  const items = new Map();
  let skipped = 0;
  const zones = new Map(root.getAllSubcomponents('vtimezone').map(component => [
    component.getFirstPropertyValue('tzid'), new ICAL.Timezone(component)
  ]));
  for (const event of root.getAllSubcomponents('vevent')) {
    if (event.getFirstPropertyValue('status') === 'CANCELLED') continue;
    const summary = event.getFirstPropertyValue('summary');
    const prop = event.getFirstProperty('dtstart');
    if (!summary || !prop || event.hasProperty('rrule') || event.hasProperty('rdate')) {
      skipped++;
      continue;
    }
    const start = prop.getFirstValue().clone();
    const tzid = prop.getParameter('tzid');
    let due = start.toString().replace(/Z$/, '');
    if (!start.isDate) {
      if (zones.has(tzid)) start.zone = zones.get(tzid);
      if (start.zone !== ICAL.Timezone.localTimezone) {
        due = new Date((start.toUnixTime() + 9 * 3600) * 1000).toISOString().slice(0, 19);
      } else if (tzid && tzid !== 'Asia/Seoul') {
        skipped++;
        continue;
      }
    }
    const rawUrl = String(event.getFirstPropertyValue('url') || '');
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
    const match = summary.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
    const title = match?.[1] || summary;
    const course = match?.[2] || 'LMS';
    const isAssignment = /\/assignments\//.test(url) || /assignment/i.test(event.getFirstPropertyValue('uid') || '');
    const type = /영상.*마감|동영상.*기한/.test(title) ? 'video'
      : isAssignment || /과제/.test(title) ? 'assignment'
      : /시험|고사/.test(title) ? 'exam' : 'event';
    const id = event.getFirstPropertyValue('uid') || summary;
    items.set(id + '|' + due, {type, title, course, due, url, allDay:start.isDate});
  }
  return {items:[...items.values()].sort((a,b) => a.due.localeCompare(b.due)), skipped};
}
