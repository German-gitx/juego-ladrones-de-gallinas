import './styles/main.css';
import { GameApp } from './GameApp.js';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('No se encontró el elemento #game-canvas.');
}

const app = new GameApp(canvas);
app.start();
