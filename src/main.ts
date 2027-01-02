import './ui/style.css';
import { App } from './ui/app';
import { cargaCoche } from './car/carga';
import { Bot } from './modes/bot';
import { Damage } from './car/damage';
import { entrada } from './ui/entrada';
import { sinZoom } from './ui/sinZoom';

sinZoom();
const ui = document.getElementById('ui')!;
void entrada(ui).then((como) => {
  if (como === 'marco') return; let app: App;
  try { app = new App(document.getElementById('c') as HTMLCanvasElement, ui); } catch (e) {
    ui.innerHTML = '<div class="carga"><div class="marca"><b>UNDER</b><b>TUNING</b></div><p>Este navegador no tiene gráficos 3D (WebGL 2) activos. Ábrelo en Chrome o Safari actualizado, o activa la aceleración por hardware.</p></div>'; throw e;
  }
  void app.arranca(como === 'tocado');
  // Gancho de pruebas automáticas (tools/verificar.mjs): solo existe con ?prueba=1.
  if (new URLSearchParams(location.search).has('prueba')) (window as never as { __ut: unknown }).__ut = Object.assign(app, { claseBot: Bot, claseDano: Damage, cargaCoche });
});
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
