const fs = require('fs');

function fixSyntax() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    const str1 = "el.addEventListener('animationend', () => el.classList.remove('tile-new'), { once: true });";
    const str2 = "if (tile.type === 'bomb') {";

    const idx1 = content.indexOf(str1);
    const idx2 = content.indexOf(str2, idx1);

    if (idx1 !== -1 && idx2 !== -1) {
        // Create the missing middle chunk
        const fixedMiddle = `
        });
      }
    }

    setTileAppearance(el, tile) {
      el.className = 'tile';
      const inner = document.createElement('div');
      inner.className = 'tile-inner';
      let contentHtml = '';

      `;

        const newContent = content.substring(0, idx1 + str1.length) + fixedMiddle + content.substring(idx2);
        fs.writeFileSync('f:/2048 gaming/game.js', newContent);
        console.log('Fixed syntax error via indexOf!');
    } else {
        console.log('Could not find strings. idx1:', idx1, 'idx2:', idx2);
    }
}

fixSyntax();
