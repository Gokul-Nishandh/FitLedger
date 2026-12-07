import { Linking } from 'react-native';
import { Button, Copy, Row, Title } from './ui';
export default function FormAnalysis() {
  return <><Title>Form camera</Title><Copy>Experimental pose tracking for squats, push-ups, and curls is available in the FitLedger web app. Camera frames are processed on the device running the browser.</Copy>
    <Row><Button label="Open FitLedger web" onPress={() => void Linking.openURL('https://fitledger-ebon.vercel.app')} /></Row>
  </>;
}
