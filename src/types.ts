export type StatType = 'goal' | 'assist';
export type ActivityStatType = StatType | 'match';
export type ActivityAction = 'added' | 'removed' | 'updated';

export interface Period {
  id: string;
  name: string;
  start_date: string;
  end_date: string | null;
  created_at: string;
}

export interface Player {
  id: string;
  name: string;
  created_at: string;
}

export interface StatEvent {
  id: string;
  player_id: string;
  period_id: string;
  type: StatType;
  created_at: string;
}

export interface MatchDay {
  id: string;
  period_id: string;
  match_date: string;
  actor: string;
  created_at: string;
  player_ids: string[];
}

export interface ActivityLog {
  id: string;
  period_id: string;
  player_name: string;
  stat_type: ActivityStatType;
  action: ActivityAction;
  actor: string;
  created_at: string;
}
