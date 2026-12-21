# Sora Bureau 5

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
- Commandes lance toutes les commandes écrites, une par ligne ou séparées par « puis ». Arrêter annule les étapes restantes sans annuler une action déjà commencée.
- Plan seul traduit une phrase libre en commandes. Relis-les avant de les lancer. Question ne pilote pas Chrome. En mode pilotage, Ollama local reçoit aussi le domaine, la présence d’un champ de recherche et les libellés de dix liens visibles au maximum. Les sites visités et Google reçoivent les requêtes de navigation.
- Les commandes agissent sur la page visible. Les validations publicitaires et CAPTCHA restent manuels. Les sites peuvent afficher des fenêtres de consentement, changer leurs libellés ou refuser les navigateurs automatisés.

## Diagnostic

```bash
sudo journalctl -u sora-bureau -n 30 --no-pager
sudo journalctl -u sora-modele -n 15 --no-pager
sudo systemctl restart sora-bureau
```

Pour arrêter les deux services et leur démarrage automatique, utilise `sudo systemctl disable --now sora-bureau sora-modele`. Les données des services restent dans /var/lib/sora-bureau et /var/lib/sora-modele.

## Depuis la version 4

La même commande met à jour le service. Le bureau redémarre et les onglets temporaires sont fermés. Le script conserve la clé privée et le modèle installé.

Avec « Piloter avec l’IA », écris par exemple « Cherche Roblox sur Google et ouvre son site officiel ». Le modèle local reçoit un aperçu textuel de la page de départ et propose des actions. Sora exécute les étapes acceptées en vérifiant les éléments du navigateur à chaque interaction. Les résultats dépendent du modèle et du site. Les commandes visent Chrome uniquement. Tu gardes le contrôle manuel du bureau virtuel. Interviens toi-même pour les demandes de consentement, les CAPTCHA ou les connexions. Pour une tâche sensible, utilise le contrôle manuel. Si une action te surprend, arrête la séquence.

Le bureau est rendu en 1920 × 1080 avec agrandissement de Chrome. Le flux vise jusqu’à 12 images par seconde. Touche HD pour passer en mode Éco sur une connexion lente, ou Zoom 1:1 pour inspecter le texte à taille réelle. Si le curseur tarde à suivre, vérifie la charge CPU du VPS et la connexion SSH.

## Correctif 5.1

Utilise `bash sora.sh --nouvelle-cle` pour remplacer la clé si elle a été communiquée. Cette option invalide l’ancien lien. L’installation redémarre le navigateur et teste la saisie, le mouvement et le clic sur une page locale temporaire. Le test vérifie aussi la présence de Qwen dans la liste des modèles. Il ne garantit pas que le modèle interprète chaque phrase correctement.

Le bouton « Tester le bureau » permet de relancer ce test. Les commandes explicites reconnues et l’exemple Roblox suivent un parcours prédéfini. Les autres formulations utilisent le modèle. Le journal système indique les types d’actions et leur progression sans y inscrire la demande.
