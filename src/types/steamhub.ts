export type RoleKey =
  | 'super_admin'
  | 'admin'
  | 'regional_manager'
  | 'teacher'
  | 'learner'
  | 'parent'
  | 'billing_officer';

export type NavSection =
  | 'overview'
  | 'analytics'
  | 'hub'
  | 'content'
  | 'groups'
  | 'users'
  | 'meetings'
  | 'messages'
  | 'billing'
  | 'leaderboard'
  | 'notifications'
  | 'audit'
  | 'profile';

export type RegionName =
  | 'Gauteng North'
  | 'Limpopo'
  | 'Western Cape'
  | 'KwaZulu-Natal'
  | 'All Regions';

export type AppCategory = 'Coding' | 'Robotics' | 'Design' | 'Science' | 'Maths' | 'Skills';

export interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: RoleKey;
  status: 'active' | 'disabled';
  region: Exclude<RegionName, 'All Regions'>;
  avatarEmoji: string;
  avatarUrl?: string;
  bio?: string;
  points: number;
  streakDays: number;
  courseIds: string[];
  appIds: string[];
  linkedLearnerIds: string[];
  lastActiveAt: string;
  createdAt: string;
}

export interface SteamApp {
  id: string;
  name: string;
  description: string;
  category: AppCategory;
  /** Only populated for authenticated administrators; omitted for all other roles */
  url?: string;
  framePolicy?: 'direct' | 'restricted' | 'builtin';
  enabled: boolean;
  launchCount: number;
  weeklyDelta: number;
  accentColor: string;
  iconKey: string;
}

export type ContentKind = 'course' | 'lesson' | 'homework' | 'quiz';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface ContentItem {
  id: string;
  title: string;
  kind: ContentKind;
  courseName: string;
  region: RegionName;
  authorId: string;
  authorName: string;
  summary: string;
  body: string;
  dueDate?: string;
  status: 'published' | 'draft' | 'archived';
  views: number;
  completions: number;
  weeklyDelta: number;
  offlineSaved?: boolean;
  questions?: QuizQuestion[];
  updatedAt: string;
}

export interface SubmissionRecord {
  id: string;
  contentId: string;
  contentTitle: string;
  learnerId: string;
  learnerName: string;
  score: number;
  maxScore: number;
  feedback?: string;
  submittedAt: string;
  status: 'submitted' | 'graded';
}

export interface GroupProject {
  id: string;
  name: string;
  courseName: string;
  region: Exclude<RegionName, 'All Regions'>;
  teacherName: string;
  memberIds: string[];
  notes: string;
  messages: {
    id: string;
    senderName: string;
    text: string;
    sentAt: string;
  }[];
}

export interface InvoiceRecord {
  id: string;
  accountCode: string;
  learnerId: string;
  learnerName: string;
  parentId?: string;
  courseName: string;
  amountZar: number;
  status: 'paid' | 'pending' | 'overdue';
  dueDate: string;
  paidAt?: string;
}

export interface MeetingRecord {
  id: string;
  requesterId: string;
  requesterName: string;
  learnerName: string;
  topic: string;
  preferredDate: string;
  region: Exclude<RegionName, 'All Regions'>;
  status: 'requested' | 'approved' | 'declined';
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: RoleKey;
  recipientId: string;
  recipientName: string;
  subject: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  targetRole: 'all' | RoleKey;
  targetRegion: RegionName;
  targetUserId?: string;
  severity: 'info' | 'success' | 'warning';
  senderId: string;
  senderName: string;
  readBy: string[];
  createdAt: string;
}

export interface ActiveSession {
  id: string;
  userId: string;
  userName: string;
  role: RoleKey;
  region: Exclude<RegionName, 'All Regions'>;
  device: 'Desktop' | 'Mobile' | 'Tablet';
  browser: string;
  currentView: string;
  status: 'active' | 'idle' | 'revoked';
  durationMinutes: number;
  startedAt: string;
  lastActiveAt: string;
}

export interface ActivityPoint {
  date: string;
  activeUsers: number;
  sessions: number;
  learners: number;
  teachers: number;
  contentViews: number;
  completions: number;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface OfflineQueueItem {
  id: string;
  type: 'save_lesson' | 'submit_quiz' | 'update_profile' | 'send_message' | 'group_note';
  label: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AppStateData {
  users: UserRecord[];
  apps: SteamApp[];
  content: ContentItem[];
  submissions: SubmissionRecord[];
  groups: GroupProject[];
  invoices: InvoiceRecord[];
  meetings: MeetingRecord[];
  messages: DirectMessage[];
  notifications: NotificationItem[];
  sessions: ActiveSession[];
  activityTimeline: ActivityPoint[];
  auditLogs: AuditLogEntry[];
  offlineQueue: OfflineQueueItem[];
}
