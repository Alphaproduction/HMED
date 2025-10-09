#!/usr/bin/env python3
"""
Serveur HTTP simple pour servir le fichier ZIP de déploiement Ch09
Usage: python3 serve-zip.py
"""
import http.server
import socketserver
import os
from urllib.parse import unquote

class ZipHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/ch09-site-deploy.zip' or self.path == '/':
            # Servir le fichier ZIP
            zip_path = '/home/user/webapp/ch09-site-deploy.zip'
            if os.path.exists(zip_path):
                self.send_response(200)
                self.send_header('Content-Type', 'application/zip')
                self.send_header('Content-Disposition', 'attachment; filename="ch09-site-deploy.zip"')
                self.send_header('Content-Length', str(os.path.getsize(zip_path)))
                self.end_headers()
                
                with open(zip_path, 'rb') as f:
                    self.wfile.write(f.read())
            else:
                self.send_error(404, "ZIP file not found")
        else:
            # Page d'information
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            
            html = """<!DOCTYPE html>
<html>
<head>
    <title>Ch09 Site Déploiement</title>
    <style>
        body { font-family: Arial; max-width: 800px; margin: 50px auto; padding: 20px; }
        .download-btn { 
            background: #0066cc; color: white; padding: 15px 30px; 
            text-decoration: none; border-radius: 5px; font-size: 18px;
        }
        .info { background: #f0f8ff; padding: 15px; border-radius: 5px; margin: 20px 0; }
    </style>
</head>
<body>
    <h1>🚀 Ch09 - Tableau Production Cosmétique</h1>
    
    <div class="info">
        <h3>📦 Fichier de Déploiement Prêt</h3>
        <p><strong>Fichier:</strong> ch09-site-deploy.zip</p>
        <p><strong>Taille:</strong> 172KB</p>
        <p><strong>Contenu:</strong> Application Cloudflare Pages optimisée</p>
        <p><strong>Status:</strong> ✅ Solution finale - Indicateurs stables</p>
    </div>
    
    <div style="text-align: center; margin: 40px 0;">
        <a href="/ch09-site-deploy.zip" class="download-btn">
            📥 Télécharger ch09-site-deploy.zip
        </a>
    </div>
    
    <h3>📋 Instructions Déploiement</h3>
    <ol>
        <li>Télécharger le fichier ZIP ci-dessus</li>
        <li>Aller sur <a href="https://dash.cloudflare.com/">Cloudflare Dashboard</a></li>
        <li>Pages → Create application → Upload assets</li>
        <li>Glisser le fichier ZIP téléchargé</li>
        <li>Nom du projet: <code>ch09-stable</code></li>
        <li>Deploy ✅</li>
    </ol>
    
    <div class="info">
        <h4>🎯 Résultat attendu:</h4>
        <p>Application disponible à: <code>https://ch09-stable.pages.dev</code></p>
        <p>Interface stable avec corrections des fluctuations appliquées</p>
    </div>
</body>
</html>"""
            self.wfile.write(html.encode('utf-8'))

if __name__ == "__main__":
    PORT = 8000
    os.chdir('/home/user/webapp')
    
    with socketserver.TCPServer(("", PORT), ZipHandler) as httpd:
        print(f"🌐 Serveur de téléchargement Ch09 démarré sur le port {PORT}")
        print(f"📥 Lien de téléchargement: http://localhost:{PORT}")
        print(f"📦 Fichier ZIP: http://localhost:{PORT}/ch09-site-deploy.zip")
        print("Press Ctrl+C to stop")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n🛑 Serveur arrêté")