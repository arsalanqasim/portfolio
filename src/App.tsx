import Portfolio from './editorial/Portfolio';
import { SpeedInsights } from '@vercel/speed-insights/react';

export default function App() {
  return <><Portfolio />{!['localhost', '127.0.0.1'].includes(window.location.hostname) && <SpeedInsights />}</>;
}
