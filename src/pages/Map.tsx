import { ServiceNavigator, type UserProfile } from '../components/service-navigator';

const DEFAULT_PROFILE: UserProfile = {
  city: 'Hamburg',
  hasChildren: false,
  employmentStatus: 'employed',
  completedSteps: [],
};

export function Map() {
  return <ServiceNavigator profile={DEFAULT_PROFILE} />;
}

export default Map;
