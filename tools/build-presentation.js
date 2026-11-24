'use strict';

/* =========================================================================
   Régénère la démo embarquée de presentation.html.

   presentation.html montre l'application dans trois cadres (mobile, tablette,
   ordinateur). Chaque cadre reçoit, par `srcdoc`, une copie COMPLÈTE de l'app
   tenant dans une seule chaîne : la constante APP_SRC. Ce script la
   reconstruit à partir des vrais fichiers, pour que la démo ne prenne jamais
   de retard sur l'application.

   À lancer après toute modification de l'app, avant de publier :
       node tools/build-presentation.js

   Node seul, aucune dépendance.
   ========================================================================= */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n?/g, '\n');

// Une balise fermante dans du JavaScript embarqué fermerait le <script> qui
// le contient : on l'écrit <\/script (même texte une fois interprété).
const safeJs = (js) => js.replace(/<\/(script)/gi, '<\\/$1');

function buildApp() {
  let html = read('index.html');

  // Dans un cadre, pas d'installation : le manifeste et les icônes sont inutiles.
  html = html.replace(/^<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n/gm, '');
  html = html.replace(/^<meta name="(?:mobile-web-app-capable|apple-mobile-web-app-[a-z-]+)"[^>]*>\n/gm, '');

  // Le recueil de démarrage est fourni directement (un cadre srcdoc n'a pas
  // de dossier où aller le chercher) : une fois dans le stockage, avant que
  // l'app ne démarre, puis en mémoire si le stockage est refusé.
  const songs = JSON.parse(read('recueil-demarrage.json')).songs;
  const seedBefore = 'try{if(!localStorage.getItem(\'cantiques.songs\'))localStorage.setItem(\'cantiques.songs\','
    + JSON.stringify(JSON.stringify(songs)) + ');}catch(e){}';
  const seedAfter = 'try{if(songs.length===0){songs=' + JSON.stringify(songs) + ';renderAccueil();}}catch(e){}';

  let scripts = 0;
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
    scripts++;
    const js = '<script>\n' + safeJs(read(src)) + '\n</script>';
    if (src !== 'app.js') return js;
    return '<script>' + safeJs(seedBefore) + '</script>\n' + js + '\n<script>' + safeJs(seedAfter) + '</script>';
  });
  if (scripts === 0) throw new Error('aucun script trouvé dans index.html');
  if (/<script src=/.test(html)) throw new Error('un script externe n\'a pas été embarqué');
  return { html, scripts, songs: songs.length };
}

function main() {
  const file = path.join(ROOT, 'presentation.html');
  const page = fs.readFileSync(file, 'utf8');
  const lines = page.split('\n');
  const at = lines.findIndex(l => /^\s*const APP_SRC = "/.test(l));
  if (at === -1) throw new Error('ligne « const APP_SRC = » introuvable dans presentation.html');
  const indent = lines[at].match(/^\s*/)[0];
  const app = buildApp();
  lines[at] = indent + 'const APP_SRC = ' + safeJs(JSON.stringify(app.html)) + ';';
  fs.writeFileSync(file, lines.join('\n'));
  console.log(`presentation.html régénérée : ${app.scripts} scripts embarqués, `
    + `${app.songs} chants, ${Math.round(app.html.length / 1024)} Ko.`);
}

main();
