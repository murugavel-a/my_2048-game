const fs = require('fs');

function fixSyntax() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    // The corrupted section starts from requestAnimationFrame in createTileEl
    // and bleeds into setTileAppearance.

    const corruptedBlock = `        requestAnimationFrame(() => {
          el.style.transition = '';
          el.classList.add('tile-new');
          el.addEventListener('animationend', () => el.classList.remove('tile-new'), { once: true });
          
          if (tile.type === 'bomb') {
        el.classList.add('tile-bomb');
        el.dataset.value = 'bomb';
        contentHtml = \`<span class="bomb-icon">💣</span><span class="bomb-timer">\${tile.bombTimer}</span>\`;`;

    const fixedBlock = `        requestAnimationFrame(() => {
          el.style.transition = '';
          el.classList.add('tile-new');
          el.addEventListener('animationend', () => el.classList.remove('tile-new'), { once: true });
        });
      }
    }

    setTileAppearance(el, tile) {
      el.className = 'tile';
      const inner = document.createElement('div');
      inner.className = 'tile-inner';
      let contentHtml = '';

      if (tile.type === 'bomb') {
        el.classList.add('tile-bomb');
        el.dataset.value = 'bomb';
        contentHtml = \`<span class="bomb-icon">💣</span><span class="bomb-timer">\${tile.bombTimer}</span>\`;`;

    // Because of weird utf8 encoding with '💣', I will use regex to be safe.
    
    // Find the exact block
    const regex = /        requestAnimationFrame\(\(\) => \{\n          el\.style\.transition = '';\n          el\.classList\.add\('tile-new'\);\n          el\.addEventListener\('animationend', \(\) => el\.classList\.remove\('tile-new'\), \{ once: true \}\);\n\s+if \(tile\.type === 'bomb'\) \{\n        el\.classList\.add\('tile-bomb'\);\n        el\.dataset\.value = 'bomb';\n        contentHtml = `.*?`;/g;

    const replaceWith = `        requestAnimationFrame(() => {
          el.style.transition = '';
          el.classList.add('tile-new');
          el.addEventListener('animationend', () => el.classList.remove('tile-new'), { once: true });
        });
      }
    }

    setTileAppearance(el, tile) {
      el.className = 'tile';
      const inner = document.createElement('div');
      inner.className = 'tile-inner';
      let contentHtml = '';

      if (tile.type === 'bomb') {
        el.classList.add('tile-bomb');
        el.dataset.value = 'bomb';
        contentHtml = \`<span class="bomb-icon">💣</span><span class="bomb-timer">\${tile.bombTimer}</span>\`;`;

    if (regex.test(content)) {
        content = content.replace(regex, replaceWith);
        fs.writeFileSync('f:/2048 gaming/game.js', content);
        console.log('Fixed syntax error!');
    } else {
        console.log('Could not find corrupted block.');
    }
}

fixSyntax();
