@php
    $reset = $purpose === 'reset';
    $font = "'Fredoka',Arial,Helvetica,sans-serif";
    $dark = '#1d1f33';
    $muted = '#4a4f6a';
    $steps = $reset
        ? ['Sur l’écran de connexion, clique sur <b>Mot de passe oublié ?</b>', 'Tape le code dans <b>Code reçu</b>, choisis ton nouveau mot de passe, puis appuie sur <b>Changer le mot de passe et jouer</b>.']
        : ['Ouvre <b>Compte</b> (en haut à droite).', 'Tape le code dans la case <b>Code reçu</b>, puis appuie sur <b>Valider le code</b>.'];
@endphp
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>{{ $reset ? 'Ton code pour changer de mot de passe' : 'Confirme ton adresse email' }}</title>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&display=swap" rel="stylesheet">
<style>
@media (max-width: 480px) {
    .wrap { padding: 16px 8px !important; }
    .body { padding: 22px 18px 26px !important; }
    .title { font-size: 24px !important; }
    .digit { width: 38px !important; height: 50px !important; font-size: 26px !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background:#efeaff;font-family:{!! $font !!};color:{{ $dark }}">
{{-- texte d’aperçu (visible dans la liste des emails, caché dans l’email) --}}
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#efeaff">Ton code Arcane Island : {{ $code }} · valable 15 minutes</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#efeaff">
<tr><td class="wrap" align="center" style="padding:32px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border:3px solid {{ $dark }};border-radius:20px;border-collapse:separate;box-shadow:0 6px 0 {{ $dark }}">
        {{-- bandeau --}}
        <tr><td align="center" style="background:#c9bfff;border-bottom:3px solid {{ $dark }};border-radius:17px 17px 0 0;padding:26px 20px">
            <div style="font-family:{!! $font !!};font-size:28px;font-weight:700;letter-spacing:.5px;color:{{ $dark }}"><span style="color:#b8860b">&#9733;</span> Arcane Island</div>
        </td></tr>
        <tr><td class="body" style="padding:30px 40px 34px;font-family:{!! $font !!}">
            <h1 class="title" style="margin:0 0 14px;font-size:30px;line-height:1.15;font-weight:700;color:{{ $dark }}">{{ $reset ? 'Choisis un nouveau mot de passe' : 'Confirme ton adresse email' }}</h1>
            <p style="margin:0 0 20px;font-size:17px;line-height:1.5;color:{{ $dark }}">
                Bonjour <b>{{ $pseudo }}</b>,<br>
                @if ($reset)
                    tu as oublié ton mot de passe ? Voici ton code pour choisir un nouveau mot de passe :
                @elseif ($email !== '')
                    tu veux attacher l’adresse <b>{{ $email }}</b> à ton compte. Voici ton code pour confirmer ton adresse email :
                @else
                    voici ton code pour confirmer ton adresse email :
                @endif
            </p>

            {{-- le code, en grosses cases --}}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f4ff;border:3px solid {{ $dark }};border-radius:16px;border-collapse:separate">
                <tr><td align="center" style="padding:20px 8px 8px">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                        @foreach ($digits as $i => $d)
                            <td style="padding:0 {{ $i === 2 ? '10px' : '3px' }} 0 3px">
                                <div class="digit" style="width:48px;height:60px;line-height:60px;background:#ffffff;border:3px solid {{ $dark }};border-radius:12px;box-shadow:0 4px 0 {{ $dark }};text-align:center;font-family:{!! $font !!};font-size:32px;font-weight:700;color:{{ $dark }}">{{ $d }}</div>
                            </td>
                        @endforeach
                    </tr></table>
                </td></tr>
                <tr><td align="center" style="padding:10px 8px 18px;font-size:15px;font-weight:600;color:#4a2fb8">&#9201; Valable 15 minutes</td></tr>
            </table>

            {{-- où le taper --}}
            <p style="margin:24px 0 10px;font-size:16px;font-weight:700;color:{{ $dark }}">Dans le jeu</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                @foreach ($steps as $i => $step)
                    <tr>
                        <td width="38" valign="top" style="padding:0 0 10px">
                            <div style="width:28px;height:28px;line-height:28px;border-radius:50%;background:#ffd24a;border:2px solid {{ $dark }};text-align:center;font-weight:700;font-size:15px;color:{{ $dark }}">{{ $i + 1 }}</div>
                        </td>
                        <td valign="top" style="padding:4px 0 10px;font-size:16px;line-height:1.4;color:{{ $dark }}">{!! $step !!}</td>
                    </tr>
                @endforeach
            </table>

            @unless ($reset)
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;background:#e6f7ec;border:2px solid {{ $dark }};border-radius:14px;border-collapse:separate">
                    <tr><td style="padding:14px 16px;font-size:15px;line-height:1.45;color:#1d3b29">&#128737;&#65039; Avec ton email, tu pourras <b>retrouver ton compte</b> si tu oublies ton mot de passe.</td></tr>
                </table>
            @endunless

            <div style="margin-top:20px;border-top:2px dashed #c9c3e6;padding-top:16px;font-size:14px;line-height:1.45;color:{{ $muted }}">
                <p style="margin:0 0 8px"><b style="color:{{ $dark }}">Ne donne ce code à personne</b>, même pas à un admin. Personne de l’équipe ne te le demandera.</p>
                <p style="margin:0">Tu n’as rien demandé ? Ignore cet email : ton compte ne change pas.</p>
            </div>
        </td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:{{ $muted }};text-align:center;font-family:{!! $font !!}">
        <a href="https://arcaneisland.tfs.im" style="color:#5b3fd6;font-weight:600">arcaneisland.tfs.im</a><br>
        {{ $reset ? 'Tu reçois cet email parce qu’un nouveau mot de passe a été demandé pour le compte '.$pseudo.'.' : 'Tu reçois cet email parce que quelqu’un a ajouté cette adresse au compte '.$pseudo.'.' }}
    </p>
</td></tr>
</table>
</body>
</html>
