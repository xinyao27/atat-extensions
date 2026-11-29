// Every user-visible string for Apple Calendar, written natively per language.

export interface Strings {
  title: string;
  event: string;
  titlePlaceholder: string;
  extracting: string;
  calendar: string;
  allDay: string;
  starts: string;
  ends: string;
  location: string;
  locationPlaceholder: string;
  notes: string;
  when: string;
  add: string;
  adding: string;
  added: string;
  emptyTitle: string;
  invalidRange: string;
  noWritableCalendars: string;
  addFailed: string;
  cannotReach: string;
}

const EN: Strings = {
  title: "Add to Calendar",
  event: "Event",
  titlePlaceholder: "Event title",
  extracting: "Reading event details…",
  calendar: "Calendar",
  allDay: "All-day",
  starts: "Starts",
  ends: "Ends",
  location: "Location",
  locationPlaceholder: "Optional",
  notes: "Notes",
  when: "When",
  add: "Add",
  adding: "Adding…",
  added: "Added to Calendar",
  emptyTitle: "Give the event a title first.",
  invalidRange: "End time has to be after start time.",
  noWritableCalendars: "No writable calendars found in Calendar.",
  addFailed: "Couldn’t add the event. Try again.",
  cannotReach:
    "Allow @@ to use Calendar in System Settings › Privacy & Security › Automation, then try again.",
};

const ZH_HANS: Strings = {
  title: "加到日历",
  event: "日程",
  titlePlaceholder: "日程标题",
  extracting: "正在提取日程信息…",
  calendar: "日历",
  allDay: "全天",
  starts: "开始",
  ends: "结束",
  location: "地点",
  locationPlaceholder: "选填",
  notes: "备注",
  when: "时间",
  add: "添加",
  adding: "正在添加…",
  added: "已加到日历",
  emptyTitle: "先给这条日程写个标题。",
  invalidRange: "结束时间不能早于开始时间。",
  noWritableCalendars: "「日历」里没有可写入的日历。",
  addFailed: "没能添加日程，再试一次。",
  cannotReach:
    "先到系统设置 › 隐私与安全性 › 自动化里允许 @@ 使用「日历」，再试一次。",
};

export function stringsFor(locale: string): Strings {
  return String(locale).toLowerCase().startsWith("zh") ? ZH_HANS : EN;
}
