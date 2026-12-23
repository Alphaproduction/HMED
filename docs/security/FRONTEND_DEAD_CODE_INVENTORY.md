# Inventaire du code mort frontend (C3)

Généré par analyse statique croisée : références dans `src/index.tsx` (template) et dans les autres fichiers `.ts/.tsx/.js/.html` de `src/` et `public/` (hors `vendor/` et hors le fichier lui-même).
Aucun fichier n'a été supprimé : cet inventaire est soumis à décision humaine.

- Fichiers JS analysés dans `public/static/` (hors vendor) : **89**
- Non référencés directement par le template : **50** fichiers, **2094.3 Ko**
- Jamais mentionnés nulle part ailleurs (hors eux-mêmes) : **23** fichiers, **1154.7 Ko**

## Fichiers non référencés par le template

| Fichier | Taille (Ko) | Lignes | Réfs template | Autres fichiers qui le mentionnent | Occurrences | Statut |
|---|---:|---:|---:|---:|---:|---|
| `app-v10.2.18.js` | 856.4 | 19719 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `app/core/dashboard.js` | 721.5 | 16956 | 0 | 2 | 3 | mention indirecte/dynamique à vérifier |
| `multi-downtime-justification-v273.js` | 71.2 | 1607 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `features/team-summary-editor.js` | 26.4 | 724 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `core/transition-manager.js` | 20.2 | 554 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `manual-tools-connector.js` | 15.6 | 442 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/bootstrap/module-loaders.js` | 14.5 | 415 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `features/ai-report.js` | 14.1 | 553 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `core/bootstrap-v267.js` | 14.0 | 378 | 0 | 2 | 2 | mention indirecte/dynamique à vérifier |
| `modules/ai-solutions.js` | 13.9 | 408 | 0 | 2 | 2 | mention indirecte/dynamique à vérifier |
| `modules/auto-copy.js` | 13.7 | 422 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `features/production-tracking.js` | 12.9 | 453 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/shared-chart-manager.js` | 12.5 | 415 | 0 | 2 | 6 | mention indirecte/dynamique à vérifier |
| `features/ai-diagnostic.js` | 12.4 | 438 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `ui/notification-service.js` | 12.4 | 449 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/html-generators.js` | 12.3 | 293 | 0 | 2 | 2 | mention indirecte/dynamique à vérifier |
| `features/team-management.js` | 11.7 | 460 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `features/downtime-management.js` | 11.3 | 399 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `examples/justification-atomic-integration.js` | 11.3 | 303 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/dashboard/dashboard-wrapper.js` | 11.2 | 331 | 0 | 4 | 5 | mention indirecte/dynamique à vérifier |
| `ui/modal-manager.js` | 11.1 | 415 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `core/event-registry.js` | 10.9 | 265 | 0 | 10 | 10 | mention indirecte/dynamique à vérifier |
| `utils/api-client.js` | 10.5 | 369 | 0 | 4 | 4 | mention indirecte/dynamique à vérifier |
| `data/cache-service.js` | 10.2 | 381 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `ui/chart-manager.js` | 10.0 | 384 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/validators.js` | 9.7 | 408 | 0 | 2 | 2 | mention indirecte/dynamique à vérifier |
| `ui/time-indicator.js` | 9.6 | 375 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `data/data-service.js` | 9.0 | 294 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `core/event-bus.js` | 8.7 | 313 | 0 | 11 | 11 | mention indirecte/dynamique à vérifier |
| `core/app-context.js` | 8.7 | 290 | 0 | 5 | 5 | mention indirecte/dynamique à vérifier |
| `modules/bootstrap/bootstrap-orchestrator.js` | 8.7 | 268 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `data/sync-service.js` | 8.5 | 310 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/system-diagnostic.js` | 8.4 | 303 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `ui/kpi-display.js` | 8.3 | 316 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `ui/table-renderer.js` | 8.3 | 308 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/detached-chart.js` | 7.6 | 302 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/dashboard/dashboard-events.js` | 7.5 | 202 | 0 | 1 | 2 | mention indirecte/dynamique à vérifier |
| `modules/aic-report/aic-report-wrapper.js` | 7.3 | 227 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `modules/aic-report/aic-report-events.js` | 6.3 | 189 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `app-v10.3.0.js` | 5.9 | 137 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `modules/realtime-sync.js` | 5.9 | 170 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `modules/aic-report/index.js` | 4.6 | 119 | 0 | 6 | 8 | mention indirecte/dynamique à vérifier |
| `modules/time-utils.js` | 4.0 | 136 | 0 | 3 | 3 | mention indirecte/dynamique à vérifier |
| `modules/utils.js` | 3.0 | 137 | 0 | 2 | 2 | mention indirecte/dynamique à vérifier |
| `app/utils/date-helpers.js` | 2.2 | 90 | 0 | 1 | 1 | mention indirecte/dynamique à vérifier |
| `modules/dashboard/index.js` | 2.2 | 69 | 0 | 6 | 8 | mention indirecte/dynamique à vérifier |
| `modules/auth-manager.js` | 2.1 | 80 | 0 | 0 | 0 | jamais mentionné (candidat suppression) |
| `app/index.js` | 2.0 | 66 | 0 | 7 | 9 | mention indirecte/dynamique à vérifier |
| `modules/performance-monitor-button.js` | 1.9 | 72 | 0 | 2 | 2 | mention indirecte/dynamique à vérifier |
| `modules/bootstrap/index.js` | 1.9 | 70 | 0 | 6 | 8 | mention indirecte/dynamique à vérifier |

## Fichiers référencés par le template (pour mémoire)

| Fichier | Taille (Ko) | Lignes | Réfs template |
|---|---:|---:|---:|
| `app.js` | 867.0 | 19975 | 8 |
| `modules/aic-report.js` | 180.5 | 3924 | 2 |
| `components/SaveStatusIndicator.js` | 140.6 | 3358 | 2 |
| `modules/production-chart.js` | 88.2 | 2226 | 2 |
| `multi-downtime-justification.js` | 79.0 | 1732 | 2 |
| `core/production-sync.js` | 76.1 | 1928 | 5 |
| `modules/cosmetic-ai-chat.js` | 75.0 | 1746 | 1 |
| `utils/date-navigation.js` | 62.6 | 1623 | 2 |
| `modules/palettisation.js` | 53.6 | 1315 | 2 |
| `core/time-travel.js` | 47.7 | 1501 | 2 |
| `core/reactive-priority-alerts.js` | 43.3 | 1020 | 3 |
| `core/protection-manager.js` | 36.5 | 967 | 2 |
| `utils/SaveMonitor.js` | 36.5 | 1168 | 2 |
| `modules/hourly-reminder-settings.js` | 36.2 | 1107 | 2 |
| `amelioration-continue.js` | 35.5 | 1062 | 2 |
| `utils/DatabaseManager.js` | 27.4 | 897 | 2 |
| `core/4-layer-save-system.js` | 24.4 | 660 | 2 |
| `core/audit-viewer.js` | 24.4 | 815 | 2 |
| `modules/hourly-reminder.js` | 23.4 | 803 | 2 |
| `modules/performance-monitor.js` | 22.8 | 779 | 2 |
| `modules/production-calculations.js` | 21.1 | 477 | 1 |
| `core/production-state-manager.js` | 19.0 | 529 | 2 |
| `modules/kpi-patches.js` | 18.7 | 496 | 1 |
| `logger.js` | 14.8 | 470 | 2 |
| `config/downtime-categories.js` | 13.2 | 400 | 2 |
| `modules/empty-fields-patch.js` | 12.6 | 344 | 1 |
| `core/comment-handler.js` | 12.4 | 315 | 2 |
| `modules/custom-downtime-causes.js` | 11.9 | 352 | 2 |
| `core/production-state.js` | 11.8 | 436 | 2 |
| `core/mode-manager.js` | 11.2 | 370 | 2 |
| `modules/smart-improvements.js` | 11.0 | 416 | 2 |
| `modules/performance-indicator.js` | 9.0 | 290 | 2 |
| `main.js` | 8.1 | 200 | 2 |
| `utils/fetch-with-retry.js` | 7.4 | 204 | 2 |
| `modules/double-zero-persistence.js` | 7.1 | 228 | 1 |
| `config/equipment-categories-classified.js` | 6.1 | 238 | 2 |
| `utils/d1-session.js` | 4.4 | 138 | 2 |
| `auth-check.js` | 3.3 | 105 | 2 |
| `app/utils/logger.js` | 1.8 | 90 | 1 |

---

## Décision de traitement — 2026-12-23 (Lot C)

- **Supprimé** : `src/routes/production.ts.backup-before-d3-redirect` (fichier backup mort, 2 024 lignes, 85 696 octets) — supprimé du dépôt ; les compteurs `.prepare()`/`.bind()`/`.batch()` ne sont plus faussés.
- **Corrigé dans le code chargé** : `public/static/app.js` ne contient plus de `eval()` ni de `new Function` ; `public/static/modules/cosmetic-ai-chat.js` n'appelle plus DuckDuckGo.
- **Conservés et non supprimés dans ce lot** (preuve d'absence de référence dynamique non établie ou contenant encore des `eval()` legacy) : `app-v10.2.18.js`, `app/core/dashboard.js` (importé par `app/index.js`), `app-v10.3.0.js`, `modules/multi-downtime.js.BACKUP`, `modules/screensaver.js.DISABLED`, `multi-downtime-justification-v273.js`, dossiers `features/`, `ui/`, `data/`, `examples/`, pages `test-*.html`/diagnostic. La suppression des 50 fichiers morts est **différée** après graphe d'imports complet et tests E2E ; les fichiers non chargés contenant encore `eval()` doivent être supprimés ou nettoyés avant toute réintroduction.
- **LocalStorage** : inventaire et stratégie dans `docs/security/FRONTEND_LOCALSTORAGE_INVENTORY.md` ; aucune clé d'identifiant/mot de passe n'est stockée. La migration de l'état métier vers SQLite/API reste un lot séparé (R2, 10–15 j).
- **innerHTML** : 22 groupes de rendus échappés dans `app.js` ; 77 occurrences `.innerHTML` restent à auditer/migrer (lot R3 séparé).