import { StatusBar } from 'expo-status-bar';
import TrackerScreen from './src/screens/TrackerScreen';

export default function App() {
  return (
    <>
      <StatusBar style="light" />
      <TrackerScreen />
    </>
  );
}