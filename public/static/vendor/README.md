# Bibliothèques vendorisées (hors CDN)

Ces fichiers sont servis depuis `/static/vendor/` afin que la CSP n'autorise aucun script, style ou police externe.
Sources épinglées et empreintes SHA-256 relevées lors du téléchargement (2026-12-22).

| Fichier | Version | Source | SHA-256 |
|---|---|---|---|
| `chart.umd.min.js` | Chart.js 4.4.7 | https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js | `206b6e8bb00fc7bba2c7ee80ca41db3e9e05ba7be0aa35abeba9cfd5357f5d0e` |
| `html2pdf.bundle.min.js` | html2pdf.js 0.10.1 | https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js | `85e6ee9ce246e3ae4424313f7e46a5ed860a28d757811de8dc9c43f306049d65` |
| `fontawesome/css/all.min.css` | Font Awesome Free 6.4.0 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css | `1edb1725a9ea8ca4dcf2f5508cee183218aa1685e47c1b23056717f754f58ebf` |
| `fontawesome/webfonts/fa-solid-900.woff2` | Font Awesome Free 6.4.0 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-solid-900.woff2 | `7152a6933ee3d690ec2af3d09da9d701723d16aa3410a6d80f28ff8866f3b880` |
| `fontawesome/webfonts/fa-regular-400.woff2` | Font Awesome Free 6.4.0 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-regular-400.woff2 | `8e7e5ea1b15f62ab14dbd41768e8fbcd21cc859a4ea5da812457ee714299fb35` |
| `fontawesome/webfonts/fa-brands-400.woff2` | Font Awesome Free 6.4.0 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-brands-400.woff2 | `748332090c4b8e20f95d0ff59f0be20fa9c889359d3b36d4b886d73376054207` |
| `fontawesome/webfonts/fa-v4compatibility.woff2` | Font Awesome Free 6.4.0 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-v4compatibility.woff2 | `694a17c3d9d6c05f8aac63c544615552a4b220e9a4de863d87341a6bcfc1bc8d` |
| `fontawesome/webfonts/*.ttf` (4 fichiers) | Font Awesome Free 6.4.0 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/ | voir `git log` / commande de vérification ci-dessous |

Les polices TTF sont conservées comme repli pour les navigateurs sans WOFF2 ; les empreintes sont vérifiables par :
`Get-FileHash -Algorithm SHA256 public/static/vendor/fontawesome/webfonts/*.ttf`

Licences : Chart.js MIT ; html2pdf.js MIT ; Font Awesome Free 6.4.0 (code MIT, icônes CC BY 4.0, polices SIL OFL 1.1).
Le CDN Tailwind n'est plus chargé : le CSS compilé local `/static/tailwind-output.css` est utilisé à la place.
