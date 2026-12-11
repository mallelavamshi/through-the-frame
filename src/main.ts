import './ui/styles.css';
import { detectWebGL } from './core/quality';
import { showNoWebGL } from './ui/overlay';

const params = new URLSearchParams(location.search);
// Without WebGL the renderer cannot even be created: offer the video instead.
if (!detectWebGL()) showNoWebGL();
// ?capture renders one model for the Behind the Frame stills (tools/capture-behind.mjs)
else if (params.has('capture')) {
  document.getElementById('poster')?.remove();
  document.getElementById('headset')?.remove();
  void import('./dev/capture').then((m) => m.runCapture(params));
}
// a browser that passed the check but still cannot start the app gets the same card, not a blank page
else import('./app').catch(() => showNoWebGL());
