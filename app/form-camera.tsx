import { Redirect } from 'expo-router';
import { Platform } from 'react-native';
import FormAnalysis from '../src/form-analysis';
import { Screen } from '../src/ui';

export default function CameraSession() {
  return Platform.OS === 'web' ? <Screen><FormAnalysis standalone /></Screen> : <Redirect href="/" />;
}
