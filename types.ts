export enum ParentRole {
  MOTHER = 'Mother',
  FATHER = 'Father',
  GUARDIAN = 'Guardian'
}

export enum ChildAgeGroup {
  PREGNANCY = 'Pregnancy (Expecting)',
  NEWBORN = 'Newborn (0-3 months)',
  INFANT = 'Infant (3-12 months)',
  TODDLER = 'Toddler (1-3 years)',
  PRESCHOOL = 'Preschool (3-5 years)',
  SCHOOL_AGE = 'School Age (5+ years)'
}

export interface ChildProfile {
  id: string;
  name: string;
  ageGroup: ChildAgeGroup;
  gender: string;
  ageYears?: number;
  weightKg?: number;
  heightCm?: number;
  healthStatus?: string;
  activityLevel?: 'Low' | 'Moderate' | 'High';
  allergies?: string;
  conditions?: string;
  needs: string[];
}

export interface ParentProfile {
  role: ParentRole;
  name: string;
  age?: number;
  weightKg?: number;
  heightCm?: number;
  healthStatus?: string;
  activityLevel?: 'Sedentary' | 'Active' | 'Athletic';
  conditions?: string;
  concerns: string[];
}

export interface Memory {
  id: string;
  date: string;
  title: string;
  description: string;
  thumbnail: string; // Base64 string
  safetyNote?: string;
  photos: string[]; // Array of base64 strings
}

export interface VoiceLog {
  id: string;
  date: string;
  summary: string;
  wins: string[];
  learnings: string[];
  mood?: string;
}

export interface UserProfile {
  children: ChildProfile[];
  parent: ParentProfile;
  secondaryParent?: ParentProfile;
  isFirstTimeParent: boolean;
  streak: number;
  lastActiveDate: string;
  activityHistory?: string[]; // Array of YYYY-MM-DD strings
  location?: { lat: number; lng: number };
  memories: Memory[];
  voiceLogs: VoiceLog[];
}

export interface AdviceItem {
  title: string;
  description: string;
  category: 'Health' | 'Bonding' | 'Sleep' | 'Nutrition' | 'Self-Care' | 'Financial' | 'Activity' | 'Safety' | 'Remedy' | 'Medication';
  duration?: string;
  target: 'Child' | 'Mother' | 'Father' | 'Couple' | 'Family' | 'Partner';
  checklist?: string[];
  locationUrl?: string; // For Maps
}

export interface Milestone {
  title: string;
  description: string;
  category: 'Development' | 'Health' | 'Bonding' | 'Parenting Win';
}

export interface ActionPlan {
  createdAt: number; // Timestamp
  dailyQuote: string;
  childActions: AdviceItem[];
  parentActions: AdviceItem[];
  partnerActions?: AdviceItem[];
  coupleActions: AdviceItem[];
  communityEvents: AdviceItem[];
  babyProofing: AdviceItem[];
  milestones: Milestone[];
  nutritionTips: string[];
  remedies: { symptom: string; advice: string }[];
}