// Persisted field names and endpoint records match the original Habits v1 contract.
export interface Goal {
  [field: string]: unknown;
  kind: number;
  low: number;
  high: number;
}

export interface Schedule {
  [field: string]: unknown;
  from: number;
  repeat: number;
  every: number;
  start: number;
  weekdays: number;
  month_days: number;
  last_day: number;
  week_of_month: number;
  formula: string;
}

export interface Question {
  [field: string]: unknown;
  id: number;
  answer_type: number;
  text: string;
  goal: Goal;
}

export interface Answer {
  [field: string]: unknown;
  id: number;
  answer_type: number;
  question: string;
  value: string;
}

export interface HabitRecord {
  [field: string]: unknown;
  id: string;
  name: string;
  description: string;
  color_r: number;
  color_g: number;
  color_b: number;
  sort_order: number;
  sync_mode: number;
  sync_activity: number;
  linked_targets?: string[];
  // Android launcher shortcuts are independent of automatic tracking.
  linked_apps?: string[];
  counter_enabled: boolean;
  counter_target: number;
  weekdays: number;
  reminder_hour: number;
  deactivated: boolean;
  icon: number;
  difficulty: number;
  custom_coins: boolean;
  coin_halves: number;
  coins_from: number;
  schedules: Schedule[];
  questions: Question[];
  span: boolean;
  span_goal: Goal;
  updated_at: number;
  deleted_at: number;
}

export interface DayRecord {
  [field: string]: unknown;
  habit_id: string;
  local_date: number;
  completed: boolean;
  count: number;
  session_count: number;
  updated_at: number;
  completion_minute: number;
}

export interface EntryRecord {
  [field: string]: unknown;
  id: string;
  habit_id: string;
  local_date: number;
  started_at: number;
  ended_at: number;
  start_minute: number;
  answers: Answer[];
  updated_at: number;
  deleted_at: number;
}

export interface ChangeRecord {
  [field: string]: unknown;
  id: string;
  habit_id: string;
  changed_at: number;
  kind: number;
  question: number;
  question_text: string;
  old_value: string;
  new_value: string;
  updated_at: number;
  deleted_at: number;
}

export interface RewardRecord {
  [field: string]: unknown;
  id: string;
  name: string;
  price: number;
  icon: number;
  updated_at: number;
  deleted_at: number;
}

export interface WalletRecord {
  [field: string]: unknown;
  id: string;
  kind: number;
  reward_id: string;
  name: string;
  coins: number;
  at: number;
  local_date: number;
  updated_at: number;
  deleted_at: number;
}

export interface SettingRecord {
  [field: string]: unknown;
  key: string;
  value: string;
  updated_at: number;
}

export interface Records {
  [field: string]: unknown;
  revision: string;
  initialized: boolean;
  habits: HabitRecord[];
  days: DayRecord[];
  entries: EntryRecord[];
  changes: ChangeRecord[];
  rewards: RewardRecord[];
  wallet: WalletRecord[];
  settings: SettingRecord[];
}

export interface Commit {
  [field: string]: unknown;
  base: string;
  id: string;
  records: Records;
}

export interface Account {
  [field: string]: unknown;
  id: string;
  name: string;
}

export interface EntityEvent {
  [field: string]: unknown;
  id: string;
  kind: number;
  habit_id: string;
  reward_id: string;
  halves: number;
  local_date: number;
  at: number;
}

export type {
  LinkDay,
  LinkDetails,
  LinkEdit,
  LinkOpen,
  LinkTarget,
  Links,
  LinkView
} from "../links/contracts";
