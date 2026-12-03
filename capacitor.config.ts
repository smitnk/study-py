import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.smitnk.codecircuit',
  appName: 'CodeCircuit Academy',
  webDir: 'dist',
  plugins: { CapacitorHttp: { enabled: true } },
};
export default config;
