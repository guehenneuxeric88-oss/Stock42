# Sauvegarde Drive de Stock 42 Santé

Le serveur Santé utilise sa connexion existante et le fichier privé fixé par SC_FILE. Aucun réglage de sauvegarde alimentaire n’est repris.

## Installation

1. Dans le projet Santé, installer `Stock42SanteBackup.gs` et les deux appels de `Stock42SanteClone.gs` (`scSnapshotWithBackup_`, `scMutationWithBackup_`), ainsi que les actions authentifiées `backupStatus` et `backupNow`.
2. Appliquer `sante-clone-appsscript.json` : scopes spreadsheets existant et drive.file, service avancé Drive v3. L’accès du déploiement reste identique, toutes les données nécessitent la clé Santé.
3. Le propriétaire autorise le nouvel accès Google puis exécute `activerSauvegardeSante`. Cette fonction crée une première copie et active l’automatisme uniquement après réception de l’identifiant Drive.
4. Mettre à jour le déploiement Santé existant. Publier l’interface et son cache Santé. Aucun changement du chemin alimentaire.

## Fonctionnement

Après une opération Santé confirmée, le serveur crée une copie complète. Le résultat de stock reste confirmé si Drive échoue : une copie en attente et une erreur visible sont enregistrées. Une synchronisation suivante reprend une copie en attente. Le bouton manuel utilise le même transport authentifié, sans nouvelle clé sur l’iPhone. Les requêtes de sauvegarde répétées avec le même identifiant sont dédupliquées pendant une heure ; une mutation déjà enregistrée n’est pas rejouée.

Le dossier créé est `Stock42_Sante_Sauvegardes_Automatiques`. Aucun fichier n’est supprimé automatiquement. Le statut et le lien du dossier sont renvoyés uniquement après authentification Santé. L’application doit être connectée pour enregistrer une modification ; après son enregistrement, le serveur termine la sauvegarde même si le navigateur est fermé.

## Contenu et restauration

Chaque JSON `stock42-sante-server-backup`, schéma 1, contient la vue serveur (lots uniques, péremptions, lot fabricant, commandes, mouvements, contenants et allocations 38/42) ainsi que les valeurs, formules et formats numériques de tous les onglets du classeur Santé, sauf Configuration. La clé est explicitement exclue et sa présence éventuelle bloque l’export. Les identifiants de connexion devront être reconfigurés lors d’une restauration.

Le fichier serveur n’est pas un export local de l’application : ne pas le charger dans le bouton de restauration locale. Une restauration doit d’abord valider le format, SC_FILE, les onglets attendus, les sommes des allocations et les quantités, puis être préparée dans un classeur de test distinct. Les quantités et formules peuvent être reconstituées depuis `sheets`; aucune restauration réelle n’a été effectuée pour tester une sauvegarde. Les anciennes restaurations locales restent verrouillées.

Les points locaux sont maintenant actualisés après synchronisation et incluent les contenants et allocations. Ils restent complémentaires des copies serveur.

## Validation

`node tests/sante-backup.cjs` — accès authentifié, fichier et dossier Santé isolés, secret exclu, valeurs/formules/allocations, déduplication, absence de modification de stock en cas d’échec Drive, reprise sur synchronisation.

`node tests/sante-backup-ui.cjs` — statut confirmé, bouton manuel, erreurs, mode invité, copie locale complète et absence de nouvelle clé.

Régressions : `sante-stock42-backend.cjs`, `sante-health-writes.cjs`, `sante-receipts.cjs`, `sante-containers-ui.cjs`, `sante-health-ui.cjs`, `sante-stock42-clone.cjs`.
