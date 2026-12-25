/*
 * Le navigateur des tests : Chrome sur un ordinateur, ou celui des iPhone (WebKit, le moteur de Safari) sur un écran d'iPhone.
 * NAVIGATEUR=iphone node tests/browser/toutes-les-fenetres.mjs   (il faut : npx playwright-core install webkit)
 */
import {chromium, devices, webkit} from 'playwright-core';

const IPHONE = process.env.NAVIGATEUR === 'iphone';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';

export const ouvrir = () => IPHONE ? webkit.launch()
  : chromium.launch({executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']});

/* un écran plus simple à dessiner que le vrai (1 pixel au lieu de 3) : les tests ne regardent pas la finesse */
export const ecran = () => IPHONE ? {...devices['iPhone 13'], deviceScaleFactor: 1} : {viewport: {width: 1280, height: 720}};
