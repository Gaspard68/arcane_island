Arcane Island

Bonjour {{ $pseudo }},

@if ($purpose === 'reset')
Voici ton code pour choisir un nouveau mot de passe : {{ $code }}
@else
Voici ton code pour confirmer ton adresse email : {{ $code }}
@endif

Tape-le dans le jeu. Il marche pendant 15 minutes.
Si tu n'as rien demandé, ignore cet email : ton compte ne change pas.
