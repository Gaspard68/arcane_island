<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Connexion WebSocket donnée au jeu (navigateur). Sur Forge, c'est l'adresse publique de Reverb.
    // Administrateurs du jeu, toujours admins même sans /admin_user : Gaspard, plus ceux de ADMIN_PSEUDOS (séparés par des virgules).
    'game' => [
        // le propriétaire du jeu : seul lui peut retirer les droits admin (/unadmin_user)
        'owner' => 'Gaspard',
        'admins' => array_values(array_unique(array_filter(array_map('trim', explode(',', 'Gaspard,'.env('ADMIN_PSEUDOS', '')))))),

        // Garde-fou des sauvegardes (App\Support\SaveGuard) : ce qu'une partie peut gagner d'elle-même avec le temps.
        // Au-delà, le gain en trop est retiré et noté dans la table save_flags. Ce que donne le serveur (marché, cadeaux,
        // récompenses, courrier…) est toujours accepté en plus. Réglages à ajuster selon l'équilibrage du jeu.
        'guard' => [
            'enabled' => (bool) env('SAVE_GUARD', true),
            'burst_min' => (float) env('SAVE_GUARD_BURST_MIN', 30), // le budget se remplit jusqu'à 30 minutes de gains
            // par minute : une partie fixe + un pourcentage de ce que le joueur a déjà
            'gold' => ['per_min' => (float) env('SAVE_GUARD_GOLD_PER_MIN', 20000), 'pct_per_min' => (float) env('SAVE_GUARD_GOLD_PCT', 2)],
            'power' => ['per_min' => (float) env('SAVE_GUARD_POWER_PER_MIN', 5000), 'pct_per_min' => (float) env('SAVE_GUARD_POWER_PCT', 2)],
            'level' => ['per_min' => (float) env('SAVE_GUARD_LEVEL_PER_MIN', 2), 'pct_per_min' => 0],
            // partie importée à la création du compte (invité qui s'inscrit, ancien compte de l'appareil)
            'new_account' => [
                'gold' => (float) env('SAVE_GUARD_NEW_GOLD', 5000000),
                'power' => (float) env('SAVE_GUARD_NEW_POWER', 1000000),
                'level' => (float) env('SAVE_GUARD_NEW_LEVEL', 100),
            ],
        ],
    ],

    'realtime' => [
        'host' => env('REVERB_CLIENT_HOST', env('REVERB_HOST')),
        'port' => (int) env('REVERB_CLIENT_PORT', env('REVERB_PORT', 443)),
        'scheme' => env('REVERB_CLIENT_SCHEME', env('REVERB_SCHEME', 'https')),
    ],

];
