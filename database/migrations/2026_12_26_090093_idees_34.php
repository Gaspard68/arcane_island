<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Idées de la liste 4 : bingo, monstres à venger, radio, journal et épreuves des villages, boîte à idées, îles des admins. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bingos', function (Blueprint $t) {
            $t->id();
            $t->unsignedInteger('week')->unique(); // 202652
            $t->timestamp('draw_at')->index();
            $t->json('balls'); // l'ordre du tirage, gardé secret jusqu'à chaque numéro
            $t->json('winners')->nullable();
            $t->unsignedInteger('pot')->default(0);
            $t->boolean('done')->default(false)->index();
            $t->timestamps();
        });
        Schema::create('bingo_tickets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('bingo_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->json('cells');
            $t->timestamps();
            $t->unique(['bingo_id', 'user_id']);
        });
        Schema::create('nemeses', function (Blueprint $t) { // un monstre qui a battu un joueur
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('monster', 60);
            $t->string('world', 60);
            $t->string('name', 24);
            $t->unsignedSmallInteger('level')->default(1);
            $t->foreignId('slain_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('slain_at')->nullable()->index();
            $t->timestamps();
        });
        Schema::create('radio_plays', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->string('style', 20);
            $t->string('to_pseudo', 32)->nullable();
            $t->string('message', 80)->default('');
            $t->unsignedBigInteger('starts_ms');
            $t->unsignedBigInteger('ends_ms')->index();
            $t->timestamps();
        });
        Schema::create('village_journals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->unsignedInteger('week'); // 202652
            $t->json('data');
            $t->timestamps();
            $t->unique(['village_id', 'week']);
        });
        Schema::create('village_wars', function (Blueprint $t) { // village contre village, une fois par mois
            $t->id();
            $t->unsignedInteger('month')->index(); // 202701
            $t->foreignId('a_id')->constrained('villages')->cascadeOnDelete();
            $t->foreignId('b_id')->constrained('villages')->cascadeOnDelete();
            $t->dateTime('starts_at');
            $t->dateTime('ends_at')->index();
            $t->foreignId('winner_id')->nullable()->constrained('villages')->nullOnDelete();
            $t->boolean('done')->default(false)->index();
            $t->timestamps();
        });
        Schema::create('village_war_points', function (Blueprint $t) {
            $t->id();
            $t->foreignId('war_id')->constrained('village_wars')->cascadeOnDelete();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('day');
            $t->unsignedInteger('points')->default(0);
            $t->timestamps();
            $t->unique(['war_id', 'user_id', 'day']);
        });
        Schema::create('suggestions', function (Blueprint $t) { // la boîte à idées
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->string('text', 200);
            $t->string('status', 8)->default('nouvelle'); // nouvelle, retenue, faite, refusee
            $t->timestamps();
        });
        Schema::create('suggestion_votes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('suggestion_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['suggestion_id', 'user_id']);
        });
        Schema::create('admin_islands', function (Blueprint $t) { // îles préparées en secret par les admins
            $t->id();
            $t->string('name', 40);
            $t->string('universe', 40);
            $t->json('data'); // couleurs, taille, niveau…
            $t->boolean('public')->default(false)->index();
            $t->string('by_pseudo', 32);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['admin_islands', 'suggestion_votes', 'suggestions', 'village_war_points', 'village_wars', 'village_journals', 'radio_plays', 'nemeses', 'bingo_tickets', 'bingos'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
