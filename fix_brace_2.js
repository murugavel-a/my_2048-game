const fs = require('fs');

function fixSyntax() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    const regex = /          break;\n        \}\n        \}\n      \}\n    \}\n  \}\n\n  \/\/ ===================== GAME CLASS =====================/g;
    const replace = `          break;\n        }\n      }\n    }\n  }\n\n  // ===================== GAME CLASS =====================`;

    if (regex.test(content)) {
        content = content.replace(regex, replace);
        fs.writeFileSync('f:/2048 gaming/game.js', content);
        console.log('Fixed extra brace!');
    } else {
        console.log('Could not find corrupted block via regex.');
    }
}

fixSyntax();
