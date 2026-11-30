import {mountVision} from './media.js';
const root = document.querySelector('#project');
root.innerHTML = '<header class="hero"><h1>Road surface inspection</h1><p>Load a road image, review candidate regions, correct the mask, and export your inspection.</p></header>';
mountVision(root);
