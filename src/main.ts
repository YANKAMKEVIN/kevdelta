import './ui/fonts/fonts.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/figtree/800.css';
import './ui/styles.css';
import './ui/plan.css';
import './ui/screens.css';
import './ui/hud.css';
import { App, readLaunchOptions } from './app';
import { initNatif } from './native/natif';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const app = new App(canvas, ui, readLaunchOptions(location.search));
void app.start();
// Appli Android : bouton retour et mise en arrière-plan (sans effet dans le navigateur).
initNatif(app);
