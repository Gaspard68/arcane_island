Arcane Island

Bonjour {{ $pseudo }},

@if ($purpose === 'reset')
Voici ton code pour choisir un nouveau mot de passe : {{ $code }}

Dans le jeu :
1. Sur l'écran de connexion, clique sur « Mot de passe oublié ? ».
2. Tape le code dans « Code reçu », choisis ton nouveau mot de passe, puis appuie sur « Changer le mot de passe et jouer ».
@else
@if ($email !== '')
Tu veux attacher l'adresse {{ $email }} à ton compte.
@endif
Voici ton code pour confirmer ton adresse email : {{ $code }}

Dans le jeu :
1. Ouvre « Compte » (en haut à droite).
2. Tape le code dans « Code reçu », puis appuie sur « Valider le code ».

Avec ton email, tu pourras retrouver ton compte si tu oublies ton mot de passe.
@endif

Le code est valable 15 minutes.
Ne donne ce code à personne, même pas à un admin.
Si tu n'as rien demandé, ignore cet email : ton compte ne change pas.

https://arcaneisland.tfs.im
