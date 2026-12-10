'use strict';
// Public service address only. Credentials are created per guest and never bundled.
window.LifePilotConfig={apiUrl:['localhost','127.0.0.1'].includes(location.hostname)?'http://127.0.0.1:4174':'https://lifepilot-ai-sync.embarko.app'};
