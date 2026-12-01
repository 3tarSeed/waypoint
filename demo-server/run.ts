import { networkInterfaces } from 'node:os';
import { startDemoServer } from './server';

startDemoServer(8787).then(() => {
  const ip = Object.values(networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal)?.address ?? 'localhost';
  console.log(`Waypoint demo backend running. Business portal: http://${ip}:8787  (sample data only; stops when you close this window)`);
});
