import { useLocalSearchParams } from 'expo-router';
import LiveTrip from '../../components/LiveTrip';
import NewTrip from '../../components/NewTrip';
import { useTrip } from '../../lib/tracking';

// "Trajet" tab: the live tracking when a trip is running, otherwise the trip creation form.
export default function TripTab() {
  const { live } = useTrip();
  const { favId, groupId } = useLocalSearchParams();
  return live ? <LiveTrip /> : <NewTrip key={`${favId || ''}-${groupId || ''}`} favId={favId} groupId={groupId} />;
}
