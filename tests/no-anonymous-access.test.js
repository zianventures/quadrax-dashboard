// No anonymous access (qx-v84). Usage: node tests/no-anonymous-access.test.js [file.html]
// Static guard: no standalone / guest path, the engine starts only after a verified MASTER/READER claim.
const fs = require('fs'), path = require('path');
const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const src = fs.readFileSync(file, 'utf8');
let fails = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fails++; };

for (const s of ['qxAuthStandalone', 'Continue in Standalone', 'Standalone Mode', '__qxStandalone', '__qxStart', '__qxAuthOverride',
  'startEngine', 'running standalone', 'NO_ROLE', 'NO ROLE · PUBLIC'])
  check(`no "${s}"`, !src.includes(s));
check('no STANDALONE label or state', !/STANDALONE/.test(src));

check('body locked from first paint', /<body class="qx-auth-locked"/.test(src));
check('CSS hard gate: signed-out renders only the login gate',
  src.includes('body:not(.qx81-desk) #qx-v59-host>:not(#qxAuthGate),body:not(.qx81-desk) #quadrax-shell,body:not(.qx81-desk) .wrap{display:none!important}'));
check('start() runs once and only when FirebaseSync is configured',
  /let _started=false;\s*async function start\(\)\{\s*if\(_started\|\|!FirebaseSync\.configured\)return;\s*_started=true;/.test(src));
check('start() holds no sign-in path of its own', !/FirebaseSync\.init\(|__qxAuthOverride|secureMode/.test(src.slice(src.indexOf('async function start(){'), src.indexOf('window.__qxAuthLogin='))));
check('__qxAuthLogin: no start() unless the claim was accepted',
  /window\.__qxAuthLogin=async function\(cfg,em,pw\)\{\s*await FirebaseSync\.init\(cfg,em,pw\);\s*window\.__qxAuthConfigured=FirebaseSync\.configured;\s*if\(!FirebaseSync\.configured\)return;\s*if\(!_started\)await start\(\);/.test(src));
check('start() has exactly one caller: __qxAuthLogin', (src.match(/(?<!function )\bstart\(\);/g) || []).length === 1);
check('settings save signs in through __qxAuthLogin only', /await window\.__qxAuthLogin\(fbConfig,fbEmail,fbPass\)/.test(src) && (src.match(/FirebaseSync\.init\(/g) || []).length === 1);
check('gate unlocks only on CONNECTED MASTER/READER',
  /fs && fs\.configured && st && st\.state==='CONNECTED' && \(st\.role==='MASTER'\|\|st\.role==='READER'\)/.test(src));
check('FirebaseSync denies every claim except MASTER/READER',
  /tok\.claims\.role==="MASTER"\?"MASTER":tok\.claims\.role==="READER"\?"READER":null;\s*if\(!role\)\{[^\n]*\n\s*_teardown\(\);try\{await auth\.signOut\(\);\}/.test(src));
check('v81 gate hidden only for the Desk', /g\.hidden=isDesk\(\);/.test(src) && !/g\.hidden=auth\(\)\.state==="CONNECTED"/.test(src));
check('v64 bridge boot starts no engine, feed or Centroid connection',
  (b => b && !/Market\.connect\(/.test(b) && !/unlockScroll\(\); setTimeout\(unlockScroll,300\); setTimeout\(unlockScroll,1200\)/.test(b))(
    (src.match(/qx-v84: no anonymous engine, feed or Centroid start[\s\S]{0,600}/) || [])[0]));
check('Twelve Data RSI fetch requires a signed-in session',
  /if\(window\.FirebaseSync&&window\.FirebaseSync\.configured\) await fetchTwelveDataRSI\(\);/.test(src) && (src.match(/await fetchTwelveDataRSI\(\)/g) || []).length === 1);
check('restored sessions purged at boot with the baked config', /FirebaseSync\.purgePersisted\(settings\.fbConfig\|\|\{apiKey:"%%FB_API_KEY%%"/.test(src));
check('sync button / "s" key fetch nothing without a MASTER session', /if\(syncing\|\|!FirebaseSync\.isMaster\)return;syncing=true;/.test(src));
check('spot compute runs only for MASTER', /if\(!FirebaseSync\.isMaster\)return; \/\/ qx-v84: no compute/.test(src));
check('snapshot export requires a signed-in session', /function exportSnapshot\(\)\{if\(!FirebaseSync\.configured\)return;/.test(src));
check('no self-registration', !/createUserWithEmailAndPassword|signInAnonymously/.test(src));
check('no access by email match', !/\.email\s*===?\s*["']/.test(src));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
