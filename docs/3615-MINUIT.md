# 3615 MINUIT — La dernière ligne

Fiction interactive en français et anglais. Ouvrir `?mode=minuit&lang=fr` ou choisir **3615 MINUIT** dans la barre du musée 3D+. Le lien de retour ouvre le couloir.

L’annexe est chargée à la demande dans SiteModes. Elle ne modifie ni le catalogue, ni les rails, ni les portes. Office utilise le modèle Minitel 1 du catalogue et un écran canvas indépendant. Les accessoires, la ville et la pluie sont générés en local. Il n’y a aucun appel téléphonique réel.

Les boutons sous la scène donnent accès aux mêmes postes au clavier. Le son est facultatif. La préférence de mouvement réduit coupe la pluie animée et les transitions de caméra. La clé locale `musee:minuit:1` conserve les indices et la fin. Recommencer demande confirmation.

Pour tester les deux branches, démarrer Vite sur le port 5174 et exécuter `npm run test:browser -- minuit`. Vérifier aussi les touches du téléphone en vue rapprochée et l’éclairage du bureau après le dénouement.

## Fenêtre sur Paris

La vitre, le garde-corps et le panorama sont à des profondeurs distinctes. Les commandes Gauche, Centre et Droite déplacent la caméra. Le texte de la buée figure aussi dans le panneau accessible. Les panoramas nocturne et matinal de `src/minuit` sont des illustrations photoréalistes générées pour cette fiction, sans valeur documentaire. La texture du matin est chargée uniquement pour la fin correspondante.
