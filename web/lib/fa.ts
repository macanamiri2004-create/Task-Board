import { toFaDigits } from './digits'
import type { ActivityEntry, Priority, Status } from './types'

// why: names are Latin ("MR T"). A first-strong isolate stops them from reordering the surrounding RTL sentence
// when a name is interpolated into a plain string (JSX should use <PersonName> instead).
const isolate = (name: string) => `⁨${name}⁩`

const priority: Record<Priority, string> = {
  urgent: 'فوری',
  high: 'بالا',
  medium: 'متوسط',
  low: 'کم',
}

const status: Record<Status, string> = {
  todo: 'انجام نشده',
  doing: 'در حال انجام',
  blocked: 'مسدود',
  done: 'انجام شد',
}

export const fa = {
  app: {
    name: 'TEM Board',
    description: 'برد وظایف تیم TEM',
  },

  common: {
    save: 'ذخیره',
    cancel: 'انصراف',
    delete: 'حذف',
    close: 'بستن',
    retry: 'تلاش دوباره',
    loading: 'در حال بارگذاری…',
    login: 'ورود',
    logout: 'خروج',
    add: 'افزودن',
    me: 'من',
  },

  login: {
    title: 'ورود',
    subtitle: 'برای دیدن برد تیم وارد شو',
    username: 'نام کاربری',
    password: 'گذرواژه',
    submit: 'ورود',
    submitting: 'در حال ورود…',
    usernameHint: 'می‌توانی با MR M یا m وارد شوی',
    forgot: 'گذرواژه را فراموش کرده‌ای؟',
    forgotHelp: 'از کسی که سرور را اجرا می‌کند بخواه با دستور user:reset گذرواژه‌ات را تازه کند.',
  },

  theme: {
    toLight: 'حالت روشن',
    toDark: 'حالت تیره',
  },

  password: {
    open: 'تغییر گذرواژه',
    current: 'گذرواژه فعلی',
    next: 'گذرواژه جدید',
    confirm: 'تکرار گذرواژه جدید',
    rule: 'حداقل ۸ نویسه',
    mismatch: 'تکرار گذرواژه با گذرواژه جدید یکی نیست',
    submit: 'ذخیره گذرواژه',
    success: 'گذرواژه عوض شد. نشست‌های دیگر بسته شدند',
  },

  priority: { ...priority, label: 'اولویت' },
  status: { ...status, label: 'وضعیت' },

  filter: {
    label: 'فیلتر',
    all: 'همه',
    mine: 'فقط تسک‌هایی که من ساختم',
    urgent: 'فقط فوری‌ها',
  },

  board: {
    title: 'برد تیم',
    laneRegion: (name: string) => `ستون ${isolate(name)}`,
    loadFailed: 'برد بارگذاری نشد',
    updatedByOther: 'به‌روزرسانی از طرف همکار',
    noResults: 'تسکی با این فیلتر پیدا نشد',
    dnd: {
      pickedUp: (title: string) => `تسک «${title}» برداشته شد. با کلیدهای جهت‌دار ستون را انتخاب و با Space رها کن`,
      over: (title: string, name: string) => `تسک «${title}» روی ستون ${isolate(name)}`,
      dropped: (title: string, name: string) => `تسک «${title}» به ستون ${isolate(name)} منتقل شد`,
      droppedBack: (title: string) => `تسک «${title}» سر جای خودش ماند`,
      cancelled: (title: string) => `انتقال تسک «${title}» لغو شد`,
    },
  },

  lane: {
    openCount: (n: number) => `${toFaDigits(n)} تسک باز`,
    workload: 'بار کاری',
    workloadValue: (open: number, full: number) => `${toFaDigits(open)} از ${toFaDigits(full)}`,
    addTask: (name: string) => `افزودن تسک برای ${isolate(name)}`,
    emptyTitle: 'اینجا هنوز تسکی نیست',
    doneCount: (n: number) => `انجام‌شده (${toFaDigits(n)})`,
  },

  card: {
    from: 'از',
    noDue: 'بدون مهلت',
    overdue: 'عقب‌افتاده',
    dueSoon: 'نزدیک مهلت',
    markDone: 'علامت‌گذاری به‌عنوان انجام‌شده',
    markNotDone: 'برگرداندن به انجام نشده',
    changeStatus: 'تغییر وضعیت',
    open: (title: string) => `باز کردن تسک: ${title}`,
    dragHint: 'برای انتقال به ستون دیگر بکش، یا Space را بزن و با کلیدهای جهت‌دار جابه‌جا کن. روش دیگر: مسئول را در جزئیات تسک عوض کن',
  },

  task: {
    new: 'تسک جدید',
    edit: 'ویرایش تسک',
    title: 'عنوان',
    titlePlaceholder: 'چه کاری باید انجام شود؟',
    description: 'توضیحات',
    descriptionPlaceholder: 'جزئیات بیشتر (اختیاری)',
    assignee: 'مسئول',
    creator: 'سازنده',
    priority: 'اولویت',
    status: 'وضعیت',
    dueDate: 'مهلت',
    pickDate: 'انتخاب تاریخ',
    clearDate: 'حذف مهلت',
    createdAt: 'ایجاد شده',
    activity: 'تاریخچه',
    noActivity: 'هنوز تغییری ثبت نشده',
    activityLoadFailed: 'تاریخچه بارگذاری نشد',
    deleteTitle: 'حذف تسک',
    deleteBody: 'این تسک و تاریخچه‌اش برای همیشه حذف می‌شود. ادامه می‌دهی؟',
    deleteConfirm: 'بله، حذف کن',
    titleRequired: 'عنوان را وارد کن',
    newShortcutHint: 'برای تسک جدید N را بزن',
  },

  activity: {
    created: (by: string) => `${isolate(by)} این تسک را ساخت`,
    status: (by: string, to: Status) => `${isolate(by)} وضعیت را به «${status[to]}» تغییر داد`,
    priority: (by: string, to: Priority) => `${isolate(by)} اولویت را به «${priority[to]}» تغییر داد`,
    reassigned: (by: string, from: string, to: string) =>
      `${isolate(by)} تسک را از ${isolate(from)} به ${isolate(to)} منتقل کرد`,
    unknownUser: 'کاربر حذف‌شده',
  },

  toast: {
    created: 'تسک ساخته شد',
    updated: 'تغییرات ذخیره شد',
    deleted: 'تسک حذف شد',
    reassigned: 'تسک منتقل شد',
    saveFailed: 'ذخیره نشد، دوباره تلاش کن',
    createFailed: 'تسک ساخته نشد، دوباره تلاش کن',
    deleteFailed: 'حذف نشد، دوباره تلاش کن',
    moveFailed: 'انتقال انجام نشد، دوباره تلاش کن',
    conflict: 'همزمان کس دیگری این تسک را تغییر داد، دوباره تلاش کن',
    notFound: 'این تسک دیگر وجود ندارد',
    dismiss: 'بستن پیام',
  },

  errors: {
    INVALID_CREDENTIALS: 'نام کاربری یا گذرواژه درست نیست',
    RATE_LIMITED: 'تلاش‌های زیاد. چند دقیقه صبر کن و دوباره امتحان کن',
    WRONG_PASSWORD: 'گذرواژه فعلی درست نیست',
    SAME_PASSWORD: 'گذرواژه جدید باید با گذرواژه فعلی فرق داشته باشد',
    UNAUTHENTICATED: 'نشست تو تمام شده، دوباره وارد شو',
    NETWORK: 'اتصال به سرور برقرار نشد. اینترنت را بررسی کن',
    VALIDATION: 'اطلاعات واردشده درست نیست',
    NOT_FOUND: 'پیدا نشد',
    CONFLICT: 'همزمان کس دیگری این را تغییر داد، دوباره تلاش کن',
    UNKNOWN_ASSIGNEE: 'مسئول انتخاب‌شده وجود ندارد',
    PAYLOAD_TOO_LARGE: 'متن خیلی طولانی است',
    BAD_ORIGIN: 'درخواست نامعتبر است',
    INTERNAL: 'مشکلی در سرور پیش آمد، دوباره تلاش کن',
    UNKNOWN: 'مشکلی پیش آمد، دوباره تلاش کن',
  },

  time: {
    today: 'امروز',
    tomorrow: 'فردا',
    yesterday: 'دیروز',
    daysAhead: (n: number) => `${toFaDigits(n)} روز دیگر`,
    daysAgo: (n: number) => `${toFaDigits(n)} روز گذشته`,
    justNow: 'هم‌اکنون',
    minutesAgo: (n: number) => `${toFaDigits(n)} دقیقه پیش`,
    hoursAgo: (n: number) => `${toFaDigits(n)} ساعت پیش`,
    daysAgoShort: (n: number) => `${toFaDigits(n)} روز پیش`,
  },

  a11y: {
    skipToContent: 'پرش به محتوا',
    userMenu: 'منوی کاربر',
  },
} as const

export type ErrorCode = keyof typeof fa.errors

export function activitySentence(entry: ActivityEntry): string {
  const by = entry.by.displayName
  switch (entry.type) {
    case 'created':
      return fa.activity.created(by)
    case 'status':
      return fa.activity.status(by, entry.to as Status)
    case 'priority':
      return fa.activity.priority(by, entry.to as Priority)
    case 'reassigned':
      return fa.activity.reassigned(
        by,
        entry.fromName || fa.activity.unknownUser,
        entry.toName || fa.activity.unknownUser,
      )
  }
}
