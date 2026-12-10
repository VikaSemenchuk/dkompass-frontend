import { ServiceNavigator } from '../components/service-navigator';
import { useAuth } from '../auth/useAuth';

export function Map() {
  const { isLoading } = useAuth();

  if (isLoading) return null;

  return <ServiceNavigator />;
}

export default Map;
