<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module événements : l'invasion de l'Île du Commerce (toutes les 2 h, aux heures impaires de Paris),
 * l'île de chaque guilde (décorations posées par les membres) et le tournoi de la semaine.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invasions', function (Blueprint $table) {
            $table->id();
            $table->string('key', 40)->unique(); // n{créneau} (heure fixe) ou a{ms} (lancée par un admin)
            $table->unsignedBigInteger('starts_ms');
            $table->unsignedBigInteger('ends_ms');
            $table->unsignedInteger('kills')->default(0); // monstres battus par tous les joueurs
            $table->string('status', 10)->default('on'); // on, won (repoussée)
            $table->timestamps();
        });
        Schema::create('invasion_fighters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invasion_id')->constrained('invasions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->unsignedInteger('kills')->default(0);
            $table->unsignedBigInteger('last_ms')->default(0); // dernier envoi (ms)
            $table->boolean('claimed')->default(false);
            $table->timestamps();
            $table->unique(['invasion_id', 'user_id']);
        });
        Schema::create('guild_islands', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guild_id')->unique()->constrained('guilds')->cascadeOnDelete();
            $table->json('layout'); // {"emplacement": {"d": décoration, "by": pseudo}}
            $table->timestamps();
        });
        Schema::create('tournaments', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('week')->unique(); // semaine ISO (heure de Paris)
            $table->json('bracket')->nullable(); // tableau tiré le samedi : tours et matchs déjà joués
            $table->boolean('forced')->default(false); // lancé tout de suite par un admin (tous les tours visibles)
            $table->timestamps();
        });
        Schema::create('tournament_players', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tournament_id')->constrained('tournaments')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->unsignedSmallInteger('level')->default(1); // niveau connu du serveur (sa sauvegarde)
            $table->boolean('claimed')->default(false);
            $table->timestamps();
            $table->unique(['tournament_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tournament_players');
        Schema::dropIfExists('tournaments');
        Schema::dropIfExists('guild_islands');
        Schema::dropIfExists('invasion_fighters');
        Schema::dropIfExists('invasions');
    }
};
