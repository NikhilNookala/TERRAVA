export interface Profile {
  id: string;
  name: string;
  avatar_url: string | null;
  home_city: string;
  is_public: boolean;
  xp: number;
  level: number;
  created_at: string;
}

export interface Run {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  distance_km: number;
  duration_sec: number;
  avg_pace_sec_per_km: number;
  path: LatLng[];
  created_at: string;
}

export interface LatLng {
  lat: number;
  lng: number;
  timestamp?: number;
}

export interface Cell {
  cell_id: string;
  owner_id: string | null;
  owned_since: string | null;
  updated_at: string;
  polygon: [number, number][];
}

export interface CellClaim {
  id: string;
  cell_id: string;
  user_id: string;
  claim_date: string;
  touches: number;
}

export interface Activity {
  id: string;
  user_id: string;
  type: "run_completed" | "cell_captured" | "cell_stolen" | "level_up" | "club_joined";
  payload: Record<string, unknown>;
  created_at: string;
  profiles?: Profile;
}

export interface Club {
  id: string;
  name: string;
  city: string;
  owner_id: string;
  created_at: string;
  member_count?: number;
}

export interface ClubMember {
  club_id: string;
  user_id: string;
  role: string;
  created_at: string;
  profiles?: Profile;
}

export interface Competition {
  id: string;
  title: string;
  month: string;
  starts_at: string;
  ends_at: string;
  created_at: string;
  entry_count?: number;
  is_entered?: boolean;
}

export interface LeaderboardEntry {
  user_id: string;
  name: string;
  avatar_url: string | null;
  value: number;
  rank: number;
}

export interface TrainingPlan {
  level: "beginner" | "intermediate" | "advanced";
  weeks: TrainingWeek[];
}

export interface TrainingWeek {
  week: number;
  days: TrainingDay[];
}

export interface TrainingDay {
  day: string;
  type: "easy" | "tempo" | "interval" | "long" | "rest";
  description: string;
  distance_km: number;
}

export interface BBox {
  west: number;
  south: number;
  east: number;
  north: number;
}
