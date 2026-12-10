import './ui/styles.css';
import { detectWebGL } from './core/quality';
import { showNoWebGL } from './ui/overlay';

// Without WebGL the renderer cannot even be created: offer the video instead.
if (detectWebGL()) void import('./app');
else showNoWebGL();
