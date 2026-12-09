import { ServiceNavigator, type UserProfile } from '../components/service-navigator';
import { useAuth } from '../auth/useAuth';

const DEFAULT_PROFILE: UserProfile = {
  city: 'Hamburg',
  hasChildren: false,
  employmentStatus: 'employed',
  completedSteps: [],
};

export function Map() {
  const { isLoading } = useAuth();

  if (isLoading) return null;

  return <ServiceNavigator profile={DEFAULT_PROFILE} />;
}

export default Map;
