export interface UserProfile {
  city: string;
  hasChildren: boolean;
  employmentStatus: 'employed' | 'job_seeker' | 'student' | 'freelancer';
  completedSteps: string[];
}