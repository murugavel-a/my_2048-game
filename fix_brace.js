const fs = require('fs');

function fixSyntax() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    const corruptedBlock = `          break;
        }
        }
      }
    }
  }

  // ===================== GAME CLASS =====================`;

    const fixedBlock = `          break;
        }
      }
    }
  }

  // ===================== GAME CLASS =====================`;

    if (content.includes(corruptedBlock)) {
        content = content.replace(corruptedBlock, fixedBlock);
        fs.writeFileSync('f:/2048 gaming/game.js', content);
        console.log('Fixed extra brace!');
    } else {
        console.log('Could not find corrupted block.');
    }
}

fixSyntax();
