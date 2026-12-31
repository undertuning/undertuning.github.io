import './ui/style.css';
import { App } from './ui/app';
import { Bot } from './modes/bot';
import { Damage } from './car/damage';

const app = new App(document.getElementById('c') as HTMLCanvasElement, document.getElementById('ui')!);
void app.arranca();
// Gancho de pruebas automáticas (tools/verificar.mjs): solo existe con ?prueba=1.
if (new URLSearchParams(location.search).has('prueba')) (window as never as { __ut: unknown }).__ut = Object.assign(app, { claseBot: Bot, claseDano: Damage });
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
