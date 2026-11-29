export const GRADE_LEVELS = [
  'الأول الثانوي',
  'الثاني الثانوي',
  'الثالث الثانوي',
] as const;

export type GradeLevel = (typeof GRADE_LEVELS)[number];

export const STUDENT_GENDERS = ['male', 'female'] as const;

export type StudentGender = (typeof STUDENT_GENDERS)[number];

export const GENDER_LABELS: Record<StudentGender, string> = {
  male: 'بنين',
  female: 'بنات',
};

export const GENDER_SINGULAR_LABELS: Record<StudentGender, string> = {
  male: 'طالب',
  female: 'طالبة',
};

export const AVATAR_KEYS = [
  'monogram',
  'portrait_1',
  'portrait_2',
  'portrait_3',
  'portrait_4',
] as const;

export type AvatarKey = (typeof AVATAR_KEYS)[number];

export type StudentVisibility = 'public' | 'archived';

export interface StudentRecord {
  id: string;
  studentCode: string;
  fullName: string;
  gradeLevel: GradeLevel;
  gender?: StudentGender;
  avatarKey: AvatarKey;
  photoDataUrl?: string;
  visibility: StudentVisibility;
  isBaseStudent?: boolean;
  createdBy?: string;
  createdAtMs?: number;
}

export interface StudentFormValues {
  studentCode: string;
  fullName: string;
  gradeLevel: GradeLevel;
  gender: StudentGender;
  avatarKey: AvatarKey;
  photoDataUrl: string;
}

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 64,
  CODE_MIN: 2,
  CODE_MAX: 16,
  NAME_MIN: 2,
  NAME_MAX: 100,
  PHOTO_MAX: 120000,
} as const;

function normalizeArabicWord(word: string): string {
  return word
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة$/g, 'ه')
    .replace(/ى$/g, 'ي')
    .trim();
}

const MALE_FIRST_NAMES = new Set<string>(
  [
    // Male names ending in ة / ه / ى / اء (explicit exceptions)
    'حمزه', 'الحمزه', 'اسامه', 'عباده', 'طلحه', 'قتيبه', 'معاويه', 'عطيه',
    'عرفه', 'سلامه', 'جمعه', 'خليفه', 'عكاشه', 'عقبه', 'شحاته', 'حذيفه',
    'عنتره', 'ربيعه', 'وهبه', 'بركه', 'صفوه', 'طه', 'يحيي', 'موسي', 'عيسي',
    'مصطفي', 'مرتضي', 'مجتبي', 'رضا', 'بهاء', 'علاء', 'ضياء', 'رجاء',
    'طلعت', 'مدحت', 'رفعت', 'ثروت', 'عصمت', 'نشات', 'بهجت', 'شوكت', 'صفوت',
    'رافت', 'جودت', 'عزت', 'فرحات', 'شحات', 'حشمت',
    // Common Arabic / Egyptian male first names
    'محمد', 'احمد', 'محمود', 'يوسف', 'عمر', 'علي', 'ابراهيم', 'خالد', 'طارق',
    'كريم', 'زياد', 'مازن', 'ياسين', 'ادم', 'ادهم', 'انس', 'بلال', 'تامر',
    'حازم', 'حسام', 'حسن', 'حسين', 'رامي', 'سيف', 'شريف', 'صلاح', 'عادل',
    'عمرو', 'فارس', 'كامل', 'مالك', 'مروان', 'مؤمن', 'مومن', 'نادر', 'ناصر',
    'وليد', 'ياسر', 'اسلام', 'اشرف', 'اكرم', 'امير', 'ايمن', 'اياد', 'باسل',
    'باسم', 'بدر', 'توفيق', 'جابر', 'جاسر', 'جمال', 'حاتم', 'حمدي', 'خليل',
    'داود', 'داوود', 'رامز', 'رشدي', 'رمضان', 'ريان', 'سامح', 'سامي', 'سعيد',
    'سلمان', 'سليم', 'سليمان', 'سمير', 'سيد', 'السيد', 'شادي', 'شعبان', 'صالح',
    'صبري', 'ضاحي', 'طاهر', 'عاصم', 'عامر', 'عباس', 'عثمان', 'عدنان', 'عز',
    'عصام', 'عماد', 'عوض', 'عيد', 'فادي', 'فاضل', 'فتحي', 'فريد', 'فهد',
    'فؤاد', 'فواد', 'قاسم', 'كرم', 'لؤي', 'لوي', 'ماجد', 'ماهر', 'مجدي',
    'محسن', 'مختار', 'مراد', 'مسعد', 'معتز', 'ممدوح', 'منتصر', 'منصور',
    'مهند', 'مينا', 'نبيل', 'نجيب', 'نصر', 'هادي', 'هاني', 'هشام', 'هيثم',
    'وائل', 'وحيد', 'وسيم', 'يزيد', 'يعقوب', 'يسري', 'يونس', 'معاذ', 'صهيب',
    'تميم', 'راشد', 'زين', 'مالك', 'براء', 'سراج', 'شهاب', 'محرز', 'عاطف',
    'عبدالله', 'عبدالرحمن', 'عبدالعزيز', 'عبدالقادر', 'عبدالكريم', 'عبدالمجيد',
    'عبدالحميد', 'عبدالسلام', 'عبدالفتاح', 'عبداللطيف', 'عبدالناصر', 'عبدالمنعم',
    'عبدالوهاب', 'عبدالحليم', 'عبدالستار', 'عبدالغني', 'عبدالمعبود', 'عبدالنبي',
    'عبدالرسول', 'عبدالرازق', 'عبدالسميع', 'عبدالتواب', 'عبدالباسط', 'عبدالواحد',
    'نورالدين', 'سيفالدين', 'علاءالدين', 'صلاحالدين', 'حسامالدين', 'عمادالدين',
    'كرم', 'بيشوي', 'جرجس', 'كيرلس', 'مينا', 'بيتر', 'فادي', 'مايكل', 'جورج',
    'مارك', 'ديفيد', 'ابرام', 'ابانوب', 'بولا', 'انطون', 'فيلوباتر', 'شنوده',
    'بدوي', 'عرابي', 'رجب', 'شوقي', 'صبحي', 'فتوح', 'فاروق', 'مرسي', 'محروس',
    'عوض', 'عطا', 'سعد', 'سعداوي', 'نوح', 'صقر', 'جلال', 'دسوقي', 'زكريا',
    'فرج', 'عبده', 'حمد', 'سلطان', 'شرف', 'عابد', 'عبدو', 'منذر', 'بشر',
    'تقي', 'حبيب', 'حليم', 'خضر', 'راضي', 'ربيع', 'رفيق', 'زاهر', 'زكي',
    'سالم', 'ساهر', 'شاكر', 'شعيب', 'صادق', 'صفوان', 'ضيغم', 'طلال', 'عابدين',
    'عاشور', 'عرفات', 'علاء', 'علوي', 'غالي', 'غانم', 'غيث', 'فؤاد', 'فخري',
    'فرغلي', 'فكري', 'فوزي', 'فيصل', 'قدري', 'كرم', 'لطفي', 'متولي', 'مجاهد',
    'محجوب', 'محيي', 'مخلوف', 'مرزوق', 'مروان', 'مشاري', 'مصعب', 'مطاوع',
    'مظهر', 'مغاوري', 'مفتاح', 'مقبل', 'مكرم', 'ملهم', 'منجي', 'منير', 'مهاب',
    'مهدي', 'ناجي', 'نادي', 'ناصح', 'نافع', 'نايف', 'نجم', 'نديم', 'نزار',
    'نشأت', 'نعمان', 'نعيم', 'نمر', 'نواف', 'نوح', 'هاشم', 'همام', 'هواري',
    'واصف', 'وجدي', 'وجيه', 'وضاح', 'وهبي', 'يوسف', 'ياسين', 'يمن', 'يعرب',
  ].map(normalizeArabicWord)
);

const FEMALE_FIRST_NAMES = new Set<string>(
  [
    // Common Arabic / Egyptian female first names
    'مريم', 'فاطمه', 'عائشه', 'خديجه', 'زينب', 'رقيه', 'ساره', 'سلمي', 'ندي',
    'منه', 'هبه', 'هاجر', 'ياسمين', 'بسمله', 'رحمه', 'نورهان', 'شروق', 'تسنيم',
    'رنا', 'الاء', 'اسراء', 'شيماء', 'اسماء', 'دعاء', 'نداء', 'صفاء', 'وفاء',
    'هناء', 'سناء', 'ايه', 'ايات', 'امنيه', 'ملك', 'جني', 'حبيبه', 'شهد',
    'حنين', 'روان', 'ريماس', 'ريتاج', 'رتاج', 'لوجين', 'لجين', 'جودي', 'كارما',
    'فريده', 'نور', 'نورا', 'نوره', 'نوران', 'مي', 'ميار', 'مياده', 'ندين',
    'نادين', 'يارا', 'يمني', 'هند', 'دينا', 'داليا', 'رانيا', 'رغد', 'رغده',
    'ريهام', 'رهام', 'سمر', 'سما', 'سماح', 'سحر', 'سهيله', 'غاده', 'فيروز',
    'كنزي', 'ليلي', 'لمياء', 'لينا', 'مارينا', 'مروه', 'مكه', 'مها', 'ميرا',
    'ميرنا', 'نجلاء', 'نجوي', 'نرمين', 'نسمه', 'نهي', 'نهال', 'هايدي', 'هدير',
    'هدي', 'هاله', 'ولاء', 'وسام', 'ايمان', 'امل', 'اميره', 'اروي', 'ايناس',
    'افنان', 'احلام', 'اخلاص', 'بشري', 'تقي', 'تقوي', 'جهاد', 'جمانه', 'جويريه',
    'حسناء', 'حفصه', 'خلود', 'دانه', 'دنيا', 'رحاب', 'رشا', 'رضوي', 'رنين',
    'ريم', 'زهره', 'ساجده', 'سجي', 'سندس', 'سهام', 'سوسن', 'شذي', 'صباح',
    'ضحي', 'علا', 'علياء', 'غزل', 'فاتن', 'فرح', 'فرحه', 'قمر', 'كريمه',
    'كوثر', 'لطيفه', 'لميس', 'لؤلؤه', 'لولوه', 'ماجده', 'ماريا', 'مرام', 'مرح',
    'مروج', 'مسك', 'منار', 'منال', 'مني', 'منيره', 'موده', 'نبيله', 'نجاه',
    'نسرين', 'نعمه', 'نوال', 'نورين', 'همس', 'همسه', 'هنا', 'وعد', 'يسرا',
    'يسري', 'بسنت', 'بثينه', 'تالا', 'تالين', 'تولين', 'جنه', 'جوليا', 'حلا',
    'حور', 'حوريه', 'دارين', 'ديمه', 'راما', 'رحيق', 'رزان', 'رسيل', 'رفيده',
    'رميساء', 'روضه', 'رؤي', 'روي', 'رؤيه', 'سالي', 'ساندرا', 'سدن', 'سديم',
    'سري', 'سماهر', 'سميه', 'سميره', 'سها', 'سوار', 'شمس', 'صابرين', 'صافيه',
    'صفيه', 'عبير', 'عزه', 'عفاف', 'عهود', 'غفران', 'فاطيما', 'فدوي', 'فضه',
    'فوزيه', 'قطر', 'كادي', 'كرمه', 'لارا', 'لانه', 'ليان', 'ماسه', 'مايا',
    'ملاك', 'ملكه', 'مهجه', 'ميس', 'ميساء', 'ميسون', 'ناهد', 'نجود', 'نرجس',
    'نسيبه', 'نعيمه', 'نفين', 'نيفين', 'نهاد', 'نهله', 'نورسين', 'هديل', 'هيا',
    'هيام', 'وداد', 'ورد', 'ورده', 'وسن', 'وئام', 'يامنه', 'اسيل', 'ايتن',
    'اماني', 'انجي', 'انعام', 'انوار', 'ابرار', 'اثير', 'اريج', 'ازهار',
    'اسمهان', 'اشجان', 'اشراق', 'اصاله', 'اعتماد', 'اكرام', 'الهام', 'امال',
    'امنه', 'انتصار', 'انشراح', 'انصاف', 'زهراء', 'الزهراء', 'الشيماء',
    'بتول', 'البتول', 'سيرين', 'سلسبيل', 'صفا', 'مروه', 'ريتال', 'روان',
    'رودينا', 'ردينه', 'رودينه', 'سيلين', 'سيلا', 'تاليا', 'تقي', 'تبارك',
    'جوري', 'جولي', 'حسناء', 'حياة', 'حياه', 'خوله', 'دره', 'دعاء', 'دينا',
    'راندا', 'رانده', 'راويه', 'رباب', 'رجاء', 'رحمه', 'رغده', 'رؤي', 'رولا',
    'زاهيه', 'زمزم', 'سعاد', 'سعيده', 'سلوي', 'سماح', 'سميحه', 'سناء', 'سهام',
    'سهير', 'سوزان', 'شادية', 'شاديه', 'شاهيناز', 'شروق', 'شيرين', 'شرين',
    'صبا', 'صفاء', 'ضحي', 'طيف', 'عاليه', 'عزه', 'عزيزه', 'عطيات', 'علا',
    'علياء', 'عنود', 'عواطف', 'غاده', 'فاتن', 'فاديه', 'فاطمه', 'فايزه',
    'فتحيه', 'فريال', 'فوزيه', 'كاميليا', 'كريمان', 'كلثوم', 'كوثر', 'لبيبه',
    'لمياء', 'ليلي', 'ماجده', 'مادلين', 'ماري', 'ماريان', 'مارينا', 'ماهي',
    'ماهيتاب', 'محاسن', 'مديحه', 'مرام', 'مرفت', 'ميرفت', 'مريم', 'مشيره',
    'معالي', 'مفيده', 'ملك', 'مليكه', 'منار', 'منال', 'منه', 'مني', 'مهيره',
    'مها', 'مي', 'مياده', 'ميار', 'ميرنا', 'ميرهان', 'ميساء', 'ناديه', 'نادين',
    'ناريمان', 'نازك', 'ناهد', 'نبيله', 'نجاه', 'نجلاء', 'نجوي', 'ندي', 'نرجس',
    'نرمين', 'نريمان', 'نسرين', 'نشوي', 'نعمات', 'نعمه', 'نفين', 'نها', 'نهاد',
    'نهال', 'نهله', 'نهي', 'نوال', 'نورا', 'نوران', 'نورهان', 'نيرمين', 'هاجر',
    'هاله', 'هايدي', 'هبه', 'هدي', 'هدير', 'هديل', 'هناء', 'هند', 'هنيه',
    'هويدا', 'هيام', 'هيفاء', 'وداد', 'ورده', 'وسام', 'وفاء', 'ولاء', 'يارا',
    'ياسمين', 'يسرا', 'يمني', 'بوسي', 'توتا', 'دودو', 'سوسو', 'شيري', 'فرح',
    'كرستينا', 'كريستينا', 'كلارا', 'مارتينا', 'مارينا', 'مونيكا', 'ميري',
    'نانسي', 'نيفين', 'هيلين', 'يوستينا', 'فيرونيكا', 'دميانه', 'تريزا',
  ].map(normalizeArabicWord)
);

/**
 * Infers student gender from an Arabic full name when no explicit gender is stored yet.
 * Explicit admin-selected gender always takes precedence via resolveStudentGender().
 */
export function inferArabicGender(fullName: string): StudentGender {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'male';

  const words = cleaned.split(' ').filter(Boolean);
  const rawFirst = words[0] ?? '';
  const first = normalizeArabicWord(rawFirst);
  const second = words[1] ? normalizeArabicWord(words[1]) : '';

  // Compound Arabic male prefixes
  if (first === 'عبد' || first === 'ابو') {
    return 'male';
  }
  if (second === 'الدين') {
    return 'male';
  }

  // Compound Arabic female prefixes
  if (
    first === 'ام' ||
    first === 'بنت' ||
    (first === 'نور' && (second === 'الهدي' || second === 'العين' || second === 'الايمان')) ||
    ((first === 'منه' || first === 'هبه' || first === 'ايه' || first === 'نعمه' || first === 'رحمه') &&
      second === 'الله')
  ) {
    return 'female';
  }

  const withoutAl = first.startsWith('ال') && first.length > 3 ? first.slice(2) : first;

  if (MALE_FIRST_NAMES.has(first) || MALE_FIRST_NAMES.has(withoutAl)) {
    return 'male';
  }

  if (FEMALE_FIRST_NAMES.has(first) || FEMALE_FIRST_NAMES.has(withoutAl)) {
    return 'female';
  }

  // Morphological Arabic feminine markers (after male exceptions are already excluded above)
  if (/ة$/.test(rawFirst)) {
    return 'female';
  }
  if (first.length >= 4 && first.endsWith('اء')) {
    return 'female';
  }

  return 'male';
}

export function isAlhamzaStudent(fullName: string): boolean {
  const normalized = fullName
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim()
    .replace(/\s+/g, ' ');
  if (!normalized) return false;
  if (
    normalized === 'الحمزه' ||
    normalized.startsWith('الحمزه ') ||
    normalized === 'ال حمزه' ||
    normalized.startsWith('ال حمزه ')
  ) {
    return true;
  }
  if (normalized.startsWith('حمزه ') && normalized.includes('الفول')) {
    return true;
  }
  return false;
}

export function resolveStudentGender(
  student: Pick<StudentRecord, 'fullName' | 'gender'>
): StudentGender {
  if (isAlhamzaStudent(student.fullName)) {
    return 'male';
  }
  if (student.gender === 'male' || student.gender === 'female') {
    return student.gender;
  }
  return inferArabicGender(student.fullName);
}

export function isSafePhotoUrl(url?: string): boolean {
  if (!url) return false;
  if (url.length > BLUEPRINT_LIMITS.PHOTO_MAX) return false;
  if (/^https:\/\/.+/i.test(url)) return true;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) return true;
  return false;
}

export function validateStudentForm(values: StudentFormValues): string | null {
  const code = values.studentCode.trim();
  const name = values.fullName.trim();
  const photo = values.photoDataUrl.trim();

  if (code.length < BLUEPRINT_LIMITS.CODE_MIN || code.length > BLUEPRINT_LIMITS.CODE_MAX) {
    return `رقم الطالب يجب أن يكون بين ${BLUEPRINT_LIMITS.CODE_MIN} و ${BLUEPRINT_LIMITS.CODE_MAX} حرفاً.`;
  }
  if (name.length < BLUEPRINT_LIMITS.NAME_MIN || name.length > BLUEPRINT_LIMITS.NAME_MAX) {
    return `اسم الطالب يجب أن يكون بين ${BLUEPRINT_LIMITS.NAME_MIN} و ${BLUEPRINT_LIMITS.NAME_MAX} حرفاً.`;
  }
  if (!GRADE_LEVELS.includes(values.gradeLevel)) {
    return 'يرجى اختيار الصف الثانوي الصحيح.';
  }
  if (!STUDENT_GENDERS.includes(values.gender)) {
    return 'يرجى تحديد نوع الطالب (بنين أو بنات).';
  }
  if (!AVATAR_KEYS.includes(values.avatarKey)) {
    return 'يرجى اختيار نمط صورة صالح.';
  }
  if (photo && !isSafePhotoUrl(photo)) {
    return 'صيغة أو حجم الصورة غير مدعوم. يرجى رفع صورة JPEG/PNG/WebP أصغر أو استخدام رابط https.';
  }
  return null;
}
