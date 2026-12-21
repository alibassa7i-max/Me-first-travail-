# Sora Bureau 4

Bureau virtuel temporaire pour Ubuntu 24.04+ x86_64 avec systemd. Prévoir de la place pour Chrome, les dépendances, Ollama et Qwen. Le modèle de 1,5 milliard de paramètres utilise le processeur si le GPU est indisponible.

## Installation
Depuis le VPS, télécharge et lance le script. Tu peux le lire avant son exécution.

```bash
curl -fsSL https://raw.githubusercontent.com/alibassa7i-max/Me-first-travail-/sora-ubuntu/install.sh -o sora.sh && bash sora.sh
```

Le script demande les droits administrateur et installe les paquets Ubuntu, Google Chrome stable s’il manque, puis les services sora-bureau et sora-modele avec des utilisateurs séparés. Les sources sous /opt/sora-bureau sont embarquées dans le script. Qwen et Ollama sont téléchargés en arrière-plan. Les services redémarrent avec le VPS. Fermer Chrome relance le bureau et efface la session temporaire.

## Accès privé

Ne publie pas les ports. Dans Termius sur Android, crée une redirection locale via ton hôte SSH Ubuntu. Utilise 127.0.0.1 et le port 8765 aux deux extrémités. Laisse la redirection active, puis colle le lien privé du terminal dans Chrome sur ton téléphone. Si tu as perdu ce lien, ouvre http://127.0.0.1:8765/ et colle la clé obtenue sur ton VPS avec `sudo cat /etc/sora-bureau.key`. Garde cette clé privée. Sur PC, tu peux aussi laisser cette commande ouverte dans un terminal local en remplaçant utilisateur et serveur.

```bash
ssh -N -L 127.0.0.1:8765:127.0.0.1:8765 utilisateur@serveur
```

## Utilisation
- Touche l’image pour cliquer. Le champ Saisir envoie le texte dans le champ actif. Ne saisis aucun secret.
- Exécuter lance toutes les commandes écrites, une par ligne ou séparées par « puis ». Arrêter annule les étapes restantes sans annuler une action déjà commencée.
- Préparer avec l’IA traduit une phrase libre en commandes. Relis-les avant de les lancer. Question ne pilote pas Chrome. Seul ton texte est transmis à Ollama local. Les sites visités et Google reçoivent les requêtes de navigation.
- Les commandes agissent sur la page visible. Les validations publicitaires et CAPTCHA restent manuels. Les sites peuvent afficher des fenêtres de consentement, changer leurs libellés ou refuser les navigateurs automatisés.

## Diagnostic

```bash
sudo journalctl -u sora-bureau -n 30 --no-pager
sudo journalctl -u sora-modele -n 15 --no-pager
sudo systemctl restart sora-bureau
```

Pour arrêter les deux services et leur démarrage automatique, utilise `sudo systemctl disable --now sora-bureau sora-modele`. Les données des services restent dans /var/lib/sora-bureau et /var/lib/sora-modele.
