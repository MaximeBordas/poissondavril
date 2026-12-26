# Poisson d’Avril

Application de transmissions pour une crèche : repas, siestes, changes, santé, menus, départs et taux d’encadrement. Version Windows, sans connexion à Internet.

- `docs/` : la maquette publiée sur GitHub Pages. Enfants inventés, rien n’est enregistré.
- `web/` : l’application. `web/local.js` la relie aux données gardées sur l’ordinateur de la crèche.
- Fichiers `.go` : le programme Windows (serveur local, comptes, sauvegardes).
- `maquette/` : les données inventées et le script qui fabrique `docs/`.

## Fabriquer le programme Windows

```sh
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o PoissonDAvril.exe .
```

## Mettre à jour la maquette

```sh
python3 maquette/generer.py
```

Le site demande un nom et un mot de passe. Pour les changer : `python3 maquette/generer.py --mot-de-passe`.
Cette connexion écarte les visiteurs, mais GitHub Pages ne vérifie rien et ce code est public : n’y mettre que des données inventées.

## Ne jamais mettre ici

Aucune donnée réelle : ni liste d’enfants, ni export, ni sauvegarde, ni ordonnance, ni mot de passe.
