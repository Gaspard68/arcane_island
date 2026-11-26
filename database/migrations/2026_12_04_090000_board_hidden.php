<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Joueurs cachés des panneaux de classement de l'Île de départ, jusqu'à ce que leur partie soit
// réinitialisée (par eux ou par un admin) ou que leur compte soit supprimé. Maelys est caché dès maintenant.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('board_hidden_at')->nullable(); // ms : depuis quand le joueur est caché
        });
        DB::table('users')->whereIn(DB::raw('LOWER(pseudo)'), ['maelys', 'maëlys'])->update(['board_hidden_at' => (int) floor(microtime(true) * 1000)]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('board_hidden_at');
        });
    }
};
