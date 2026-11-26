<!doctype html>
<html lang="fr">
<body style="margin:0;background:#efeaff;font-family:Arial,Helvetica,sans-serif;color:#1d1f33">
<div style="max-width:480px;margin:24px auto;background:#fff;border:3px solid #1d1f33;border-radius:16px;padding:24px">
    <h1 style="margin:0 0 12px;font-size:22px">Arcane Island</h1>
    <p>Bonjour <b>{{ $pseudo }}</b>,</p>
    @if ($purpose === 'reset')
        <p>Voici ton code pour choisir un nouveau mot de passe :</p>
    @else
        <p>Voici ton code pour confirmer ton adresse email :</p>
    @endif
    <p style="font-size:34px;font-weight:bold;letter-spacing:8px;text-align:center;background:#f7f4ff;border-radius:12px;padding:14px">{{ $code }}</p>
    <p>Tape-le dans le jeu. Il marche pendant 15 minutes.</p>
    <p style="font-size:13px;color:#5a6078">Si tu n’as rien demandé, ignore cet email : ton compte ne change pas.</p>
</div>
</body>
</html>
