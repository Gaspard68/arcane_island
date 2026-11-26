<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Chaque session multijoueur a son monde à elle :
 * - la météo choisie par un admin (et l'heure : jour ou nuit) ne vaut que pour la session où il joue ;
 * - ce qu'un admin fait apparaître ne se voit que dans sa session ;
 * - les trésors cachés sont les mêmes pour toute la session : quand un joueur en déterre un, il disparaît pour les autres.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('world_weather')->delete(); // l'ancienne météo « pour tout le monde » s'arrête
        Schema::table('world_weather', function (Blueprint $table) {
            $table->foreignId('session_id')->nullable()->unique()->constrained('mp_sessions')->cascadeOnDelete();
            $table->string('time', 10)->nullable(); // jour ou nuit forcés (day, night)
        });

        Schema::table('world_spawns', function (Blueprint $table) {
            $table->foreignId('session_id')->nullable()->index()->constrained('mp_sessions')->cascadeOnDelete();
        });

        Schema::create('mp_treasures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->string('world', 60); // le monde (ou le coffre qu'un admin a fait apparaître)
            $table->unsignedInteger('n')->default(0); // combien de fois il a été trouvé : le suivant est caché ailleurs
            $table->unsignedBigInteger('until'); // il revient à cette heure-là (ms)
            $table->string('pseudo', 32)->nullable(); // qui l'a trouvé
            $table->timestamps();
            $table->unique(['session_id', 'world']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mp_treasures');
        Schema::table('world_spawns', function (Blueprint $table) {
            $table->dropConstrainedForeignId('session_id');
        });
        Schema::table('world_weather', function (Blueprint $table) {
            $table->dropConstrainedForeignId('session_id');
            $table->dropColumn('time');
        });
    }
};
