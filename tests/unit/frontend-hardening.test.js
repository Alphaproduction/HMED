/**
 * @jest-environment node
 *
 * Durcissement frontend - Lot C (2026-12-23)
 * - public/static/app.js : plus aucun eval(...) ni new Function(...) ; les cinq
 *   actions legacy (generateAISuggestion, showSuggestionModal,
 *   openChatDiagnostic, saveRow, editRow) sont appelees directement via
 *   window.dashboard apres verification de type, sans interpreter de code.
 * - public/static/modules/cosmetic-ai-chat.js : plus aucun appel reseau externe
 *   (ex-DuckDuckGo) ; searchWebSolution() reste asynchrone et renvoie un etat
 *   hors ligne lisible.
 * - public/static/utils/html-escape.js : helper d'echappement HTML robuste.
 * - Aucun stockage d'identifiants dans les deux scripts modifies.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..', '..');
const APP_JS = path.join(ROOT, 'public', 'static', 'app.js');
const CHAT_JS = path.join(ROOT, 'public', 'static', 'modules', 'cosmetic-ai-chat.js');
const HTML_ESCAPE_JS = path.join(ROOT, 'public', 'static', 'utils', 'html-escape.js');

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

// Charge un module ESM du frontend dans le contexte CommonJS de Jest sans
// ecrire sur disque (meme principe que tests/helpers/ts-loader.cjs avec esbuild).
function loadFrontendEsm(file) {
  const transformed = esbuild.transformSync(read(file), {
    format: 'cjs',
    loader: 'js',
    target: 'node18',
  });
  const moduleRecord = { exports: {} };
  vm.runInNewContext(transformed.code, {
    module: moduleRecord,
    exports: moduleRecord.exports,
    require,
    console,
  }, { filename: file });
  return moduleRecord.exports;
}

describe('Durcissement app.js - suppression des interpreteurs de code', () => {
  const appSource = read(APP_JS);

  test('ne contient plus aucun appel eval(...) ni new Function(...)', () => {
    expect(appSource).not.toMatch(/(?<![\w.$])eval\s*\(/);
    expect(appSource).not.toMatch(/new\s+Function\s*\(/);
  });

  test('conserve les cinq actions legacy par appel direct conditionnel', () => {
    const methodes = [
      'generateAISuggestion',
      'showSuggestionModal',
      'openChatDiagnostic',
      'saveRow',
      'editRow',
    ];
    for (const methode of methodes) {
      expect(appSource).toContain(methode);
    }
    // Appel direct via window.dashboard, uniquement si la methode existe.
    expect(appSource).toMatch(/window\.dashboard/);
    expect(appSource).toMatch(/typeof\s+\w+\[methodName\]\s*(?:===|!==)\s*['"]function['"]/);
    // Aucun code dynamique residuel dans le reattachement des evenements.
    expect(appSource).not.toMatch(/\[methodName\]\s*\(.*params/);
  });

  test('importe le helper d echappement HTML partage', () => {
    expect(appSource).toMatch(/import\s*\{[^}]*\bescapeHtml\b[^}]*\}\s*from\s*['"]\.\/utils\/html-escape\.js['"]/);
  });

  test('echappe le commentaire operateur dans l attribut onclick de generateSuggestion', () => {
    expect(appSource).toMatch(/escapeHtml\(/);
    expect(appSource).toContain('escapeForInlineHandler');
  });
});

describe('Durcissement cosmetic-ai-chat.js - mode hors ligne', () => {
  const chatSource = read(CHAT_JS);

  test('ne contient plus aucune reference DuckDuckGo ni URL externe', () => {
    expect(chatSource.toLowerCase()).not.toContain('duckduckgo');
    expect(chatSource).not.toMatch(/https?:\/\//);
  });

  test('ne contient plus aucun appel fetch(...)', () => {
    expect(chatSource).not.toMatch(/(?<![\w.])fetch\s*\(/);
  });

  test('conserve searchWebSolution asynchrone et renvoie un etat hors ligne', () => {
    expect(chatSource).toMatch(/async\s+searchWebSolution\s*\(\s*equipment\s*,\s*cause\s*,\s*downtimeDuration\s*\)/);
    expect(chatSource.toLowerCase()).toMatch(/hors ligne/);
    expect(chatSource).toMatch(/return\s+`/);
  });
});

describe('Helper public/static/utils/html-escape.js', () => {
  let mod;

  beforeAll(() => {
    expect(fs.existsSync(HTML_ESCAPE_JS)).toBe(true);
    mod = loadFrontendEsm(HTML_ESCAPE_JS);
  });

  test('exporte escapeHtml, escapeHtmlAttribute et un export par defaut', () => {
    expect(typeof mod.escapeHtml).toBe('function');
    expect(typeof mod.escapeHtmlAttribute).toBe('function');
    expect(mod.default).toBe(mod.escapeHtml);
  });

  test('echappe les cinq caracteres HTML dangereux', () => {
    expect(mod.escapeHtml('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#39;');
  });

  test('neutralise une balise script injectee', () => {
    expect(mod.escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  test('neutralise une rupture d attribut / gestionnaire d evenement', () => {
    expect(mod.escapeHtml('" onmouseover="alert(1)')).toBe(
      '&quot; onmouseover=&quot;alert(1)'
    );
    expect(mod.escapeHtml('<img src=x onerror=alert(1)>')).toBe(
      '&lt;img src=x onerror=alert(1)&gt;'
    );
    expect(mod.escapeHtml('" autofocus onfocus=alert(1) x="')).toBe(
      '&quot; autofocus onfocus=alert(1) x=&quot;'
    );
  });

  test('echappe aussi les apostrophes utilisees dans un onclick inline', () => {
    expect(mod.escapeHtml("'); alert('xss")).toBe('&#39;); alert(&#39;xss');
  });

  test('retourne une chaine vide pour null, undefined et chaine vide', () => {
    expect(mod.escapeHtml(null)).toBe('');
    expect(mod.escapeHtml(undefined)).toBe('');
    expect(mod.escapeHtml('')).toBe('');
  });

  test('convertit les valeurs non textuelles sans lever d erreur', () => {
    expect(mod.escapeHtml(0)).toBe('0');
    expect(mod.escapeHtml(42)).toBe('42');
    expect(mod.escapeHtml(false)).toBe('false');
    expect(mod.escapeHtml({ toString: () => '<x>' })).toBe('&lt;x&gt;');
  });

  test('echappe aussi les esperluettes des entites deja presentes', () => {
    expect(mod.escapeHtml('&amp;')).toBe('&amp;amp;');
  });

  test('preserve les accents, emojis et caracteres non HTML', () => {
    expect(mod.escapeHtml('Arrêt — équipe 1 ✅ 100 %')).toBe('Arrêt — équipe 1 ✅ 100 %');
  });

  test('escapeHtmlAttribute produit le meme resultat que escapeHtml', () => {
    const valeur = '"\'&<>';
    expect(mod.escapeHtmlAttribute(valeur)).toBe(mod.escapeHtml(valeur));
  });
});

describe('Absence de stockage d identifiants dans le frontend durci', () => {
  const cibles = [
    ['app.js', APP_JS],
    ['cosmetic-ai-chat.js', CHAT_JS],
  ];

  const motifsInterdits = [
    /(?:localStorage|sessionStorage)\.(?:setItem|getItem)\(\s*['"`](?:token|access_token|refresh_token|auth|authenticated|session|sessionToken|password|admin_password|credentials?|jwt)['"`]/i,
    /(?:localStorage|sessionStorage)\.setItem\(\s*[^,)]*(?:password|admin_password|token|credential)/i,
    /document\.cookie\s*=\s*[^;\n]*(?:token|password|credential|hmed_session)/i,
  ];

  test.each(cibles)('%s ne stocke ni ne lit d identifiants dans le stockage navigateur', (nom, fichier) => {
    const source = read(fichier);
    for (const motif of motifsInterdits) {
      expect(source).not.toMatch(motif);
    }
  });

  test('app.js ne conditionne plus l authentification a un drapeau sessionStorage', () => {
    const source = read(APP_JS);
    expect(source).not.toMatch(/sessionStorage\.getItem\(\s*['"`]authenticated['"`]\s*\)/);
  });
});
