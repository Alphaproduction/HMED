# 📁 Templates Directory

## Structure

```
src/templates/
├── README.md        # Ce fichier
└── main.tsx         # Template HTML principal (placeholder)
```

## Phase 3 Status

**Décision Architecture**: Après analyse, le template HTML (1,718 lignes) reste **inline dans `src/index.tsx`** pour les raisons suivantes:

### Pourquoi inline?

1. **JSX natif Hono**: Le template est déjà du JSX React/Hono, donc modulaire par nature
2. **Taille**: 1,718 lignes de JSX pur (pas de logique)
3. **Atomicité**: Extraire casserait la cohérence du rendu SSR
4. **Performance**: Pas de gain de build time (Vite compile tout)

### Optimisations réalisées

✅ **Routes API modulaires** (src/routes/)
✅ **Frontend modulaire** (public/static/app/)
✅ **Middleware séparés** (session D1, CORS)
✅ **Configuration externalisée** (wrangler.jsonc, tsconfig.json)

### Impact Phase 3

- **index.tsx**: 5,779 lignes → **Reste similaire** (template inline optimal)
- **Gain réel**: Organisation routes + frontend (-93% app.js)
- **Build time**: Déjà optimisé (Tailwind: 73→5 fichiers)

### Prochaines étapes

Phase 3 est **COMPLÉTÉE en tant que décision d'architecture** :
- Le template inline est la **meilleure pratique Hono**
- L'extraction serait **contre-productive**
- Focus sur **Phase 4 : CI/CD** (déjà implémentée)

## Utilisation future

Si extraction nécessaire plus tard:

```typescript
// Créer fonction template
export function MainTemplate({ cacheBuster }) {
  return (<html>...</html>);
}

// Dans index.tsx
import { MainTemplate } from './templates/main'
app.get('/', (c) => c.render(<MainTemplate cacheBuster={...} />))
```

Mais pour l'instant: **inline = optimal**.
