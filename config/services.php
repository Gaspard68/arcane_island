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
    ],

    'realtime' => [
        'host' => env('REVERB_CLIENT_HOST', env('REVERB_HOST')),
        'port' => (int) env('REVERB_CLIENT_PORT', env('REVERB_PORT', 443)),
        'scheme' => env('REVERB_CLIENT_SCHEME', env('REVERB_SCHEME', 'https')),
    ],

];
