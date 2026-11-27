<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Index pour le planificateur (App\Support\GameEvents) : ses requêtes passent toutes les quelques secondes,
 * elles doivent trouver tout de suite les lignes à changer (ou voir qu'il n'y en a pas) sans parcourir les tables.
 */
return new class extends Migration
{
    /** table => colonnes de chaque index */
    private const INDEXES = [
        'duels' => [['status', 'created_at']],
        'party_games' => [['status', 'ends_at']],
        'session_bosses' => [['status', 'slot'], ['slot']],
        'guilds' => [['week']],
        'mp_messages' => [['created_at']],
        'mp_events' => [['created_at']],
        'world_spawns' => [['at']],
        'invasions' => [['ends_ms']],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as $table => $indexes) {
            Schema::table($table, function (Blueprint $t) use ($indexes) {
                foreach ($indexes as $cols) {
                    $t->index($cols);
                }
            });
        }
    }

    public function down(): void
    {
        foreach (self::INDEXES as $table => $indexes) {
            Schema::table($table, function (Blueprint $t) use ($indexes) {
                foreach ($indexes as $cols) {
                    $t->dropIndex($cols);
                }
            });
        }
    }
};
