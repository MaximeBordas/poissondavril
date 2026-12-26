# Poisson d’Avril

Application de transmissions pour une crèche : repas, siestes, changes, santé, menus, départs et taux d’encadrement. Version Windows, sans connexion à Internet.

- `web/` : l’application. `web/local.js` la relie aux données gardées sur l’ordinateur de la crèche.
- Fichiers `.go` : le programme Windows (serveur local, comptes, sauvegardes).
- `maquette/` : une démonstration avec des enfants inventés, non publiée.
- `docs/` : la page d’attente affichée par GitHub Pages.

## Fabriquer le programme Windows

```sh
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o PoissonDAvril.exe .
```

## Ouvrir la version Windows à Internet

Un relais installé sur le même ordinateur (`tailscale funnel --bg localhost:8080`, par exemple) transmet les visites. L’accès est fermé par défaut : la direction écrit l’adresse publique dans la page des comptes. Le relais doit garder l’en-tête `Host` et envoyer `X-Forwarded-For` et `X-Forwarded-Proto`. Voir `internet.go`.

## Mettre l’application en ligne

GitHub Pages ne peut pas la faire fonctionner : il faut un hébergeur qui lance un programme (`Dockerfile` fourni).

1. Un disque permanent monté sur `/donnees`. Sans lui, tout est perdu à chaque redémarrage.
2. Le secret `POISSON_CODE` : 16 caractères au minimum. Il est demandé pour créer le premier compte, remettre une sauvegarde ou refaire le mot de passe de la direction.
3. Une seule instance, derrière le relais HTTPS de l’hébergeur, qui doit envoyer `X-Forwarded-For` et `X-Forwarded-Proto`. Ne pas exposer le port du programme directement.
4. Contrôle de bon fonctionnement : `/sante`.

Pour de vrais enfants, le gestionnaire doit d’abord valider l’hébergeur : l’application contient des données de santé.

## Ne jamais mettre ici

Aucune donnée réelle : ni liste d’enfants, ni export, ni sauvegarde, ni ordonnance, ni mot de passe.
