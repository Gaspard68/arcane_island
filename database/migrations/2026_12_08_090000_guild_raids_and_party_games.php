<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module groupe : le raid de guilde (un boss géant par guilde et par semaine, vie commune en %)
 * et les jeux de groupe d'une session multijoueur (chat perché, cache-cache, roi de la colline).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guild_raids', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guild_id')->constrained('guilds')->cascadeOnDelete();
            $table->unsignedInteger('week'); // semaine ISO (ex. 202649)
            $table->unsignedTinyInteger('boss')->default(0); // lequel des 4 géants
            $table->float('hp')->default(100); // vie restante en %
            $table->string('status', 10)->default('on'); // on, won (vaincu)
            $table->timestamps();
            $table->unique(['guild_id', 'week']);
        });
        Schema::create('guild_raid_hits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('raid_id')->constrained('guild_raids')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->float('pct')->default(0); // part de la vie du boss enlevée par ce membre
            $table->unsignedBigInteger('hit_ms')->default(0); // dernier coup envoyé (ms)
            $table->boolean('claimed')->default(false); // récompense déjà récupérée
            $table->timestamps();
            $table->unique(['raid_id', 'user_id']);
        });
        Schema::create('party_games', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->string('world', 60);
            $table->string('type', 10); // chat (chat perché), cache (cache-cache), roi (roi de la colline)
            $table->string('status', 10)->default('lobby'); // lobby, on, done
            $table->foreignId('host_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('it_id')->nullable(); // le chat ou le chercheur
            $table->unsignedBigInteger('it_ms')->default(0); // depuis quand il l'est (ms)
            $table->float('zone_x')->default(0); // roi de la colline : centre du cercle
            $table->float('zone_z')->default(0);
            $table->json('winners')->nullable(); // pseudos des gagnants
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
        });
        Schema::create('party_players', function (Blueprint $table) {
            $table->id();
            $table->foreignId('game_id')->constrained('party_games')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->string('role', 10)->default('joueur'); // joueur, chat, chercheur, cache, trouve
            $table->float('score')->default(0); // chat : secondes en chat · cache : secondes caché · roi : secondes dans le cercle
            $table->unsignedBigInteger('last_ms')->default(0); // dernier envoi (roi de la colline)
            $table->timestamps();
            $table->unique(['game_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('party_players');
        Schema::dropIfExists('party_games');
        Schema::dropIfExists('guild_raid_hits');
        Schema::dropIfExists('guild_raids');
    }
};
