import type {
  AppDatabase,
  Classroom,
  Department,
  InstitutionInfo,
  RoomType,
  Semester,
  StudentGroup,
  Subject,
  Teacher,
  TeachingAssignment,
} from '../types/timetable';
import { DEFAULT_SOLVER_CONFIG } from './constants';

export function suggestSessionSplits(hours: number): number[] {
  if (hours <= 0) return [];
  if (hours <= 3) return [hours];
  if (hours === 4) return [2, 2];
  if (hours === 5) return [3, 2];
  const blocks: number[] = [];
  let rem = hours;
  while (rem > 0) {
    const chunk = rem >= 3 ? (rem === 4 ? 2 : 3) : rem;
    blocks.push(chunk);
    rem -= chunk;
  }
  return blocks;
}

const DEFAULT_INSTITUTION: InstitutionInfo = {
  id: 'inst-rayong-tech',
  name: 'วิทยาลัยเทคนิคระยอง',
  flagCeremonyTime: '08:00-08:30',
  signatories: [
    { role: 'หัวหน้าแผนกวิชา', name: 'นางสาวทัศนีย์ โชติภักดี' },
    { role: 'หัวหน้างานพัฒนาหลักสูตรฯ', name: 'นางสาวญาธิดา แสงรัตน์' },
    { role: 'รองผู้อำนวยการฝ่ายวิชาการ', name: 'นางรักชนก โคตรพันธ์' },
    { role: 'ผู้อำนวยการ', name: 'นายกิตติพงค์ อุตตมะเวทิน' },
  ],
};

const DEFAULT_SEMESTERS: Semester[] = [
  { id: 'sem-1-2569', term: 1, year: '2569', isActive: false },
  { id: 'sem-2-2569', term: 2, year: '2569', isActive: true },
];

const DEFAULT_DEPARTMENTS: Department[] = [
  { id: 'dept-901', code: '901', name: 'เทคโนโลยีสารสนเทศและการสื่อสาร' },
];

const DEFAULT_TEACHERS: Teacher[] = [
  {
    id: 't-901001',
    code: '901001',
    shortOrder: 1,
    name: 'นางสาวทัศนีย์ โชติภักดี',
    degree: 'ศึกษาศาสตรบัณฑิต',
    position: 'หัวหน้าแผนกวิชาเทคโนโลยีสารสนเทศ',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-692190101', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901002',
    code: '901002',
    shortOrder: 2,
    name: 'นายปริญญา จำเนียรพล',
    nickname: 'อ.โจ้',
    degree: 'วิทยาศาสตรมหาบัณฑิต',
    position: 'หัวหน้างานศูนย์ดิจิทัลและสื่อสารองค์กร',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: true, groupId: 'g-693190101', preferredDay: 'wed', preferredPeriod: 10 },
  },
  {
    id: 't-901003',
    code: '901003',
    shortOrder: 3,
    name: 'นายคมสรรค์ ภูทอง',
    nickname: 'อ.ต้อม',
    degree: 'ครุศาสตรอุตสาหกรรมดุษฎีบัณฑิต',
    position: '',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-693190102', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901004',
    code: '901004',
    shortOrder: 4,
    name: 'นางสาวปิติณัช พุกอ่อน',
    degree: 'วิทยาศาสตรมหาบัณฑิต',
    position: 'หัวหน้างานส่งเสริมธุรกิจและการเป็นผู้ประกอบการ',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-692190102', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901005',
    code: '901005',
    shortOrder: 5,
    name: 'นายสันติชัย มีชอบ',
    nickname: 'อ.สัน',
    degree: 'วิทยาศาสตรบัณฑิต',
    position: '',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-683190101', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901006',
    code: '901006',
    shortOrder: 6,
    name: 'นายจักรกฤษณ์ ทับทิมทอง',
    degree: 'วิทยาศาสตรบัณฑิต',
    position: '',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-682190101', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901007',
    code: '901007',
    shortOrder: 7,
    name: 'นายภูบดี แผ่ตระกูล',
    degree: 'Bachelor of Education',
    position: '',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-682190102', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901008',
    code: '901008',
    shortOrder: 8,
    name: 'นางสาวสุภัค พุ่มจำปา',
    degree: 'ครุศาสตรอุตสาหกรรมบัณฑิต',
    position: '',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-672190101', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901010',
    code: '901010',
    shortOrder: 9,
    name: 'นางสาวศิริอาภา ทองเพ็ง',
    degree: 'ครุศาสตรอุตสาหกรรมบัณฑิต',
    position: '',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-672190102', preferredDay: 'mon', preferredPeriod: 1 },
  },
  {
    id: 't-901009',
    code: '901009',
    shortOrder: 10,
    name: 'นายชนาวีร์ พรเอนก',
    degree: 'ครุศาสตรอุตสาหกรรมบัณฑิต',
    position: '',
    departmentId: 'dept-901',
    minHours: 18,
    maxHours: 50,
    unavailableSlots: [],
    homeroom: { enabled: false, groupId: 'g-683190102', preferredDay: 'mon', preferredPeriod: 1 },
  },
];

const DEFAULT_STUDENT_GROUPS: StudentGroup[] = [
  { id: 'g-692190101', code: '692190101', name: 'เทคโนโลยีสารสนเทศ 1/1', shortName: 'IT.1/1', level: 'ปวช.', year: 1, studentCount: 30, departmentId: 'dept-901' },
  { id: 'g-692190102', code: '692190102', name: 'เทคโนโลยีสารสนเทศ 1/2', shortName: 'IT.1/2', level: 'ปวช.', year: 1, studentCount: 30, departmentId: 'dept-901' },
  { id: 'g-682190101', code: '682190101', name: 'เทคโนโลยีสารสนเทศและการสื่อสาร 2/1', shortName: 'IT.2/1', level: 'ปวช.', year: 2, studentCount: 28, departmentId: 'dept-901' },
  { id: 'g-682190102', code: '682190102', name: 'เทคโนโลยีสารสนเทศและการสื่อสาร 2/2', shortName: 'IT.2/2', level: 'ปวช.', year: 2, studentCount: 28, departmentId: 'dept-901' },
  { id: 'g-682190103', code: '682190103', name: 'เทคโนโลยีสารสนเทศและการสื่อสาร 2/3', shortName: 'IT.2/3', level: 'ปวช.', year: 2, studentCount: 28, departmentId: 'dept-901' },
  { id: 'g-672190101', code: '672190101', name: 'เทคโนโลยีสารสนเทศ 3/1', shortName: 'IT.3/1', level: 'ปวช.', year: 3, studentCount: 25, departmentId: 'dept-901' },
  { id: 'g-672190102', code: '672190102', name: 'เทคโนโลยีสารสนเทศ 3/2', shortName: 'IT.3/2', level: 'ปวช.', year: 3, studentCount: 25, departmentId: 'dept-901' },
  { id: 'g-672190103', code: '672190103', name: 'เทคโนโลยีสารสนเทศ 3/3', shortName: 'IT.3/3', level: 'ปวช.', year: 3, studentCount: 25, departmentId: 'dept-901' },
  { id: 'g-693190101', code: '693190101', name: 'เทคโนโลยีสารสนเทศ 1/1', shortName: 'สIT.1/1', level: 'ปวส.', year: 1, studentCount: 17, departmentId: 'dept-901' },
  { id: 'g-693190102', code: '693190102', name: 'เทคโนโลยีสารสนเทศ 1/2', shortName: 'สIT.1/2', level: 'ปวส.', year: 1, studentCount: 29, departmentId: 'dept-901' },
  { id: 'g-683190101', code: '683190101', name: 'เทคโนโลยีสารสนเทศ 2/1', shortName: 'สIT.2/1', level: 'ปวส.', year: 2, studentCount: 25, departmentId: 'dept-901' },
  { id: 'g-683190102', code: '683190102', name: 'เทคโนโลยีสารสนเทศ 2/2', shortName: 'สIT.2/2', level: 'ปวส.', year: 2, studentCount: 36, departmentId: 'dept-901' },
];

const DEFAULT_ROOMS: Classroom[] = [
  { id: 'room-it1', code: 'IT1', name: 'ห้องปฏิบัติการ IT1', type: 'lab', capacity: 45 },
  { id: 'room-it2', code: 'IT2', name: 'ห้องปฏิบัติการ IT2', type: 'lab', capacity: 45 },
  { id: 'room-it3', code: 'IT3', name: 'ห้องปฏิบัติการ IT3', type: 'lab', capacity: 45 },
  { id: 'room-it4', code: 'IT4', name: 'ห้องปฏิบัติการ IT4', type: 'lab', capacity: 40 },
  { id: 'room-it5', code: 'IT5', name: 'ห้องปฏิบัติการ IT5', type: 'lab', capacity: 40 },
  { id: 'room-it6', code: 'IT6', name: 'ห้องบรรยาย IT6', type: 'lecture', capacity: 65 },
  { id: 'room-company', code: 'สถานประกอบการ', name: 'สถานประกอบการ (ทวิภาคี)', type: 'company', capacity: 60 },
  { id: 'room-activity', code: 'ลานกิจกรรม', name: 'ลานกิจกรรม / หอประชุม', type: 'activity', capacity: 300 },
];

const RAW_SUBJECTS: Array<[string, string, number, number, number, number, RoomType]> = [
  // ปวช. 1
  ['20001-1004', 'กฎหมายแรงงาน', 1, 0, 1, 1, 'lecture'],
  ['21900-1001', 'การเขียนโปรแกรมคอมพิวเตอร์', 1, 2, 2, 3, 'lab'],
  ['21900-1004', 'หลักการวิเคราะห์และออกแบบระบบเชิงวัตถุ', 1, 2, 2, 3, 'lab'],
  ['21901-2008', 'การออกแบบส่วนติดต่อผู้ใช้', 1, 2, 2, 3, 'lab'],
  ['21901-2001', 'ภาษาสอบถามข้อมูลเชิงโครงสร้างเบื้องต้น', 1, 2, 2, 3, 'lab'],
  ['21901-2004', 'การซ่อมและบำรุงรักษาคอมพิวเตอร์', 1, 3, 2, 4, 'lab'],
  ['21901-2010', 'การสร้างภาพเคลื่อนไหวเบื้องต้น', 1, 4, 3, 5, 'lab'],
  ['21910-2005', 'โปรแกรมตารางคำนวณ', 1, 2, 2, 3, 'lab'],
  // ปวช. 2
  ['20001-1001', 'สุขภาพความปลอดภัยและสิ่งแวดล้อม', 1, 2, 2, 3, 'lecture'],
  ['20001-1002', 'การพัฒนาอย่างยั่งยืน', 1, 2, 2, 3, 'lecture'],
  ['20001-1003', 'ธุรกิจเบื้องต้น', 1, 2, 2, 3, 'lecture'],
  ['21901-2007', 'เทคโนโลยีระบบสมองกลฝังตัวและไอโอที', 1, 2, 2, 3, 'lab'],
  ['21901-2015', 'การติดตั้งระบบเครือข่ายคอมพิวเตอร์เบื้องต้น', 1, 3, 2, 4, 'lab'],
  ['21901-2017', 'เทคโนโลยีการนำเข้าข้อมูลเข้าสู่ระบบคอมพิวเตอร์', 1, 2, 2, 3, 'lab'],
  ['21910-2021', 'สื่อโมชันกราฟิก', 2, 2, 3, 4, 'lab'],
  // ปวช. 3
  ['21901-2019', 'ปฏิบัติงานซ่อมและบำรุงรักษาคอมพิวเตอร์', 0, 6, 2, 2, 'lab'],
  ['21901-2020', 'ปฏิบัติงานบริการคอมพิวเตอร์และเทคโนโลยีสารสนเทศ', 0, 6, 2, 2, 'lab'],
  ['21901-2009', 'การสร้างเกมคอมพิวเตอร์', 1, 4, 3, 5, 'lab'],
  ['21901-2011', 'การพัฒนาแอปพลิเคชันบนอุปกรณ์เคลื่อนที่', 1, 4, 3, 5, 'lab'],
  ['21901-2012', 'การพัฒนาระบบร่วมกันด้วยแพลตฟอร์ม', 1, 2, 2, 3, 'lab'],
  ['21901-2021', 'โครงงานด้านเทคโนโลยีสารสนเทศ', 0, 12, 4, 4, 'lab'],
  // ปวส. 1
  ['31901-2002', 'ระบบปฏิบัติการเครื่องแม่ข่าย', 1, 4, 3, 5, 'lab'],
  ['31901-2005', 'การพัฒนาซอฟต์แวร์ด้วยเทคโนโลยี Back-End', 1, 4, 3, 5, 'lab'],
  ['31901-2006', 'การพัฒนาซอฟต์แวร์เชิงวัตถุ', 1, 4, 3, 5, 'lab'],
  ['31901-2011', 'การจัดการระบบเครือข่าย', 1, 4, 3, 5, 'lab'],
  ['31901-2013', 'การพัฒนาไฮบริดแอพพลิเคชั่น', 1, 4, 3, 5, 'lab'],
  ['31901-2008', 'การพัฒนาซอฟต์แวร์รูปแบบเดฟออฟส์ (DevOps)', 1, 4, 3, 5, 'lab'],
  ['31906-2014', 'การสร้างสรรค์งานศิลปะด้วยเจเนอเรทีฟเอไอ', 1, 4, 3, 5, 'lab'],
  ['31900-0003', 'ระบบฐานข้อมูลและการประยุกต์', 1, 4, 3, 5, 'lab'],
  ['31900-0004', 'ระบบเครือข่ายคอมพิวเตอร์', 1, 4, 3, 5, 'lab'],
  // ปวส. 2
  ['31900-1003', 'การสร้างสื่อดิจิทัล', 1, 4, 3, 2, 'company'],
  ['31901-2003', 'การวิเคราะห์และออกแบบระบบเชิงวัตถุ', 1, 4, 3, 2, 'company'],
  ['31901-2012', 'การวิเคราะห์และนำเสนอข้อมูล', 1, 4, 3, 2, 'company'],
  ['31901-2017', 'โครงงานด้านเทคโนโลยีสารสนเทศ 2', 0, 6, 2, 2, 'company'],
];

const DEFAULT_SUBJECTS: Subject[] = RAW_SUBJECTS.map(([code, name, theoryHours, practiceHours, credits, totalHours, roomType]) => ({
  id: `sub-${code}`,
  code,
  name,
  theoryHours,
  practiceHours,
  credits,
  totalHours,
  roomType,
}));

const makeAssign = (
  idx: number,
  subjectCode: string,
  teacherId: string,
  groupIds: string[],
  mode: 'combined' | 'split',
  hoursPerGroup: number,
  preferredRoomId?: string,
  note?: string,
): TeachingAssignment => ({
  id: `assign-${idx}`,
  semesterId: 'sem-2-2569',
  subjectId: `sub-${subjectCode}`,
  teacherIds: [teacherId],
  groupIds,
  mode,
  hoursPerGroup,
  sessionSplits: suggestSessionSplits(hoursPerGroup),
  preferredRoomId,
  note,
});

// อ้างอิงตามชีต วิชา+ครูผู้สอน (ปวช.1-3 เรียนรวม, ปวส.1-2 เรียนแยก)
const DEFAULT_ASSIGNMENTS: TeachingAssignment[] = [
  // ปวช. 1 (1/1, 1/2 เรียนรวม)
  makeAssign(1, '20001-1004', 't-901001', ['g-692190101', 'g-692190102'], 'combined', 1, 'room-it6'),
  makeAssign(2, '21900-1001', 't-901006', ['g-692190101', 'g-692190102'], 'combined', 3),
  makeAssign(3, '21900-1004', 't-901008', ['g-692190101', 'g-692190102'], 'combined', 3),
  makeAssign(4, '21901-2008', 't-901008', ['g-692190101', 'g-692190102'], 'combined', 3),
  makeAssign(5, '21901-2001', 't-901004', ['g-692190101', 'g-692190102'], 'combined', 3),
  makeAssign(6, '21901-2004', 't-901006', ['g-692190101', 'g-692190102'], 'combined', 4),
  makeAssign(7, '21901-2010', 't-901007', ['g-692190101', 'g-692190102'], 'combined', 5),
  makeAssign(8, '21910-2005', 't-901004', ['g-692190101', 'g-692190102'], 'combined', 3),

  // ปวช. 2 (2/1, 2/2 เรียนรวม — ในชีตเขียน 2/1, 2/2)
  makeAssign(9, '20001-1001', 't-901006', ['g-682190101', 'g-682190102'], 'combined', 3),
  makeAssign(10, '20001-1002', 't-901001', ['g-682190101', 'g-682190102'], 'combined', 3),
  makeAssign(11, '20001-1003', 't-901004', ['g-682190101', 'g-682190102'], 'combined', 3),
  makeAssign(12, '21901-2001', 't-901004', ['g-682190101', 'g-682190102'], 'combined', 3),
  makeAssign(13, '21901-2007', 't-901009', ['g-682190101', 'g-682190102'], 'combined', 3),
  makeAssign(14, '21901-2015', 't-901006', ['g-682190101', 'g-682190102'], 'combined', 4),
  makeAssign(15, '21901-2017', 't-901001', ['g-682190101', 'g-682190102'], 'combined', 3),
  makeAssign(16, '21910-2021', 't-901001', ['g-682190101', 'g-682190102'], 'combined', 4),

  // ปวช. 3 (3/1, 3/2 เรียนรวม)
  makeAssign(17, '21901-2019', 't-901001', ['g-672190101', 'g-672190102'], 'combined', 2),
  makeAssign(18, '21901-2020', 't-901007', ['g-672190101', 'g-672190102'], 'combined', 2),
  makeAssign(19, '20001-1004', 't-901001', ['g-672190101', 'g-672190102'], 'combined', 1, 'room-it6'),
  makeAssign(20, '21901-2009', 't-901008', ['g-672190101', 'g-672190102'], 'combined', 5),
  makeAssign(21, '21901-2011', 't-901009', ['g-672190101', 'g-672190102'], 'combined', 5),
  makeAssign(22, '21901-2012', 't-901009', ['g-672190101', 'g-672190102'], 'combined', 3),
  makeAssign(23, '21901-2021', 't-901001', ['g-672190101', 'g-672190102'], 'combined', 4),

  // ปวส. 1 (1/1, 1/2 เรียนแยก)
  makeAssign(24, '31901-2002', 't-901005', ['g-693190101', 'g-693190102'], 'split', 5),
  makeAssign(25, '31901-2005', 't-901002', ['g-693190101', 'g-693190102'], 'split', 5, 'room-it4'),
  makeAssign(26, '31901-2006', 't-901003', ['g-693190101', 'g-693190102'], 'split', 5),
  makeAssign(27, '31901-2011', 't-901003', ['g-693190101', 'g-693190102'], 'split', 5),
  makeAssign(28, '31901-2013', 't-901005', ['g-693190101', 'g-693190102'], 'split', 5),
  makeAssign(29, '31901-2008', 't-901002', ['g-693190101', 'g-693190102'], 'split', 5, 'room-it4'),
  makeAssign(30, '31906-2014', 't-901002', ['g-693190101', 'g-693190102'], 'split', 5, 'room-it4'),
  makeAssign(31, '31900-0003', 't-901003', ['g-693190102'], 'split', 5, undefined, 'ปวส.1 กลุ่ม ม.6/ต่างสาขา'),
  makeAssign(32, '31900-0004', 't-901005', ['g-693190102'], 'split', 5, undefined, 'ปวส.1 กลุ่ม ม.6/ต่างสาขา'),

  // ปวส. 2 (2/1, 2/2 เรียนแยก / สถานประกอบการ)
  makeAssign(33, '31900-1003', 't-901005', ['g-683190101', 'g-683190102'], 'split', 2, 'room-company'),
  makeAssign(34, '31901-2003', 't-901003', ['g-683190101', 'g-683190102'], 'split', 2, 'room-company'),
  makeAssign(35, '31901-2008', 't-901002', ['g-683190101', 'g-683190102'], 'split', 2, 'room-company'),
  makeAssign(36, '31901-2012', 't-901005', ['g-683190101', 'g-683190102'], 'split', 2, 'room-company'),
  makeAssign(37, '31901-2017', 't-901003', ['g-683190101'], 'split', 2, 'room-company'),
  makeAssign(38, '31901-2017', 't-901005', ['g-683190102'], 'split', 2, 'room-company'),
];

export function createBalancedAssignmentsForAllTeachers(
  baseDb: AppDatabase,
  semesterId: string,
): TeachingAssignment[] {
  // Keep existing ปวส.1-2 split assignments (where 2,3,5 already have 31-35h)
  // and split/add ปวช.2/3, ปวช.3/3 + extra sections so teachers 1,4,6,7,8,9,10 all reach 18-30h
  const next = baseDb.assignments.map((a) => {
    if (a.semesterId !== semesterId) return a;
    // Switch ปวช.1 & ปวช.2 courses of 4,6,7,8,9 from combined -> split where helpful to reflect actual 2-room load
    if (['assign-2', 'assign-6', 'assign-9', 'assign-14'].includes(a.id)) {
      return { ...a, mode: 'split' as const }; // จักรกฤษณ์: 14 -> 28h
    }
    if (['assign-5', 'assign-8', 'assign-11', 'assign-12'].includes(a.id)) {
      return { ...a, mode: 'split' as const }; // ปิติณัช: 12 -> 24h
    }
    if (['assign-3', 'assign-4', 'assign-20'].includes(a.id)) {
      return { ...a, mode: 'split' as const }; // สุภัค: 11 -> 22h
    }
    if (['assign-7', 'assign-18'].includes(a.id)) {
      return { ...a, mode: 'split' as const }; // ภูบดี: 7 -> 14h
    }
    if (['assign-13', 'assign-21', 'assign-22'].includes(a.id)) {
      return { ...a, mode: 'split' as const }; // ชนาวีร์: 11 -> 22h
    }
    return a;
  });

  // Bring ภูบดี (14 -> 19) & ศิริอาภา (0 -> 18) up using ปวช.2/3 & ปวช.3/3 from กลุ่มเรียน
  const extra: TeachingAssignment[] = [
    {
      id: 'assign-bal-1',
      semesterId,
      subjectId: 'sub-21901-2010',
      teacherIds: ['t-901007'], // ภูบดี +5 = 19h
      groupIds: ['g-672190103'],
      mode: 'split',
      hoursPerGroup: 5,
      sessionSplits: [3, 2],
    },
    {
      id: 'assign-bal-2',
      semesterId,
      subjectId: 'sub-21900-1001',
      teacherIds: ['t-901010'], // ศิริอาภา +6
      groupIds: ['g-682190103', 'g-672190103'],
      mode: 'split',
      hoursPerGroup: 3,
      sessionSplits: [3],
    },
    {
      id: 'assign-bal-3',
      semesterId,
      subjectId: 'sub-21901-2004',
      teacherIds: ['t-901010'], // ศิริอาภา +8 = 14
      groupIds: ['g-682190103', 'g-672190103'],
      mode: 'split',
      hoursPerGroup: 4,
      sessionSplits: [2, 2],
    },
    {
      id: 'assign-bal-4',
      semesterId,
      subjectId: 'sub-21901-2012',
      teacherIds: ['t-901010'], // ศิริอาภา +6 = 20
      groupIds: ['g-682190103', 'g-672190103'],
      mode: 'split',
      hoursPerGroup: 3,
      sessionSplits: [3],
    },
  ];

  // Filter out duplicates if already run
  const baseOnly = next.filter((a) => !a.id.startsWith('assign-bal-'));
  return [...baseOnly, ...extra];
}

export function createSeedDatabase(): AppDatabase {
  return {
    institution: structuredClone(DEFAULT_INSTITUTION),
    semesters: structuredClone(DEFAULT_SEMESTERS),
    departments: structuredClone(DEFAULT_DEPARTMENTS),
    teachers: structuredClone(DEFAULT_TEACHERS),
    studentGroups: structuredClone(DEFAULT_STUDENT_GROUPS),
    rooms: structuredClone(DEFAULT_ROOMS),
    subjects: structuredClone(DEFAULT_SUBJECTS),
    assignments: structuredClone(DEFAULT_ASSIGNMENTS),
    timetable: null,
    solverConfig: structuredClone(DEFAULT_SOLVER_CONFIG),
  };
}
