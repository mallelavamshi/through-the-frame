import './ui/styles.css';
import { detectWebGL } from './core/quality';
import { showNoWebGL } from './ui/overlay';

const params = new URLSearchParams(location.search);
// Without WebGL the renderer cannot even be created: offer the video instead.
if (!detectWebGL()) showNoWebGL();
// ?capture renders one model for the Behind the Frame stills (tools/capture-behind.mjs)
else if (params.has('capture')) void import('./dev/capture').then((m) => m.runCapture(params));
else void import('./app');
